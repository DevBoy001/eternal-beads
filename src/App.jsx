import { useEffect, useState, useCallback } from 'react';
import { Link, NavLink, Route, Routes, useParams, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import './App.css';

/* ─── Currency helpers ──────────────────────────────────── */
const CURRENCIES = {
  NGN: { label: 'Nigerian Naira (₦)', locale: 'en-NG', symbol: '₦' },
  USD: { label: 'US Dollar ($)',       locale: 'en-US', symbol: '$' },
  GBP: { label: 'British Pound (£)',   locale: 'en-GB', symbol: '£' },
  EUR: { label: 'Euro (€)',            locale: 'de-DE', symbol: '€' },
  CAD: { label: 'Canadian Dollar (C$)',locale: 'en-CA', symbol: 'C$' },
  GHS: { label: 'Ghanaian Cedi (GH₵)', locale: 'en-GH', symbol: 'GH₵' },
};

const formatMoney = (amount, currency, rates) => {
  const converted = amount * (rates[currency] || 1);
  return new Intl.NumberFormat(CURRENCIES[currency].locale, {
    style: 'currency', currency, maximumFractionDigits: currency === 'NGN' ? 0 : 2,
  }).format(converted);
};

/* ─── API helper ────────────────────────────────────────── */
const API = import.meta.env.VITE_API_URL || '/api';
const isProductInStock = product => (product.in_stock ?? product.inStock) !== false;

async function optimizeProductImage(file) {
  if (!file || file.size < 700 * 1024 || !file.type.startsWith('image/')) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const compressed = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    return compressed && compressed.size < file.size
      ? new File([compressed], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' })
      : file;
  } catch {
    return file;
  }
}

function uploadAdminProduct(url, formData, headers, onProgress) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', url);
    Object.entries(headers).forEach(([name, value]) => request.setRequestHeader(name, value));
    request.upload.onprogress = event => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onerror = () => reject(new Error('Network error while uploading the image.'));
    request.onload = () => {
      let data = {};
      try { data = JSON.parse(request.responseText); } catch {}
      if (request.status === 401) return reject(new Error('Your admin session expired. Please sign in again.'));
      if (request.status < 200 || request.status >= 300 || !data.success) {
        return reject(new Error(data.message || 'Product upload failed.'));
      }
      resolve(data);
    };
    request.send(formData);
  });
}

/* ─── Header ────────────────────────────────────────────── */
function Header({ count, currency, setCurrency }) {
  const [open, setOpen] = useState(false);
  return <>
    <div className="announcement">Little details. Lasting memories. <span>✦</span></div>
    <header className="site-header">
      <Link to="/" className="brand-logo">
        <img src="/images/eternal-beads-logo.jpg" alt="Eternal Beads" className="brand-logo-image" />
      </Link>
      <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label="Toggle navigation">{open ? '✕' : '☰'}</button>
      <nav className={open ? 'nav open' : 'nav'}>
        <NavLink onClick={() => setOpen(false)} to="/">Home</NavLink>
        <NavLink onClick={() => setOpen(false)} to="/shop">Shop</NavLink>
        <NavLink onClick={() => setOpen(false)} to="/story">Our Story</NavLink>
        <NavLink onClick={() => setOpen(false)} to="/contact">Contact</NavLink>
      </nav>
      <div className="header-actions">
        <label className="currency-picker" aria-label="Choose display currency">
          <span>Currency</span>
          <select value={currency} onChange={e => setCurrency(e.target.value)}>
            {Object.entries(CURRENCIES).map(([code, item]) => (
              <option key={code} value={code}>{code} — {item.label}</option>
            ))}
          </select>
        </label>
        <Link to="/bag" className="bag-link">Bag <span>{count}</span></Link>
      </div>
    </header>
  </>;
}

/* ─── Footer ────────────────────────────────────────────── */
function Footer() {
  return (
    <footer className="footer">
      <div className="footer-main">
        <div>
          <Link to="/" className="footer-name">Eternal Beads<span>✦</span></Link>
          <p>Little details. Lasting memories.</p>
        </div>
        <div>
          <h4>Explore</h4>
          <Link to="/shop">Shop all</Link>
          <Link to="/story">Our story</Link>
          <Link to="/contact">Contact us</Link>
        </div>
        <div>
          <h4>Need a hand?</h4>
          <p>Questions about an order or a custom piece?</p>
          <Link to="/contact">We'd love to help →</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Eternal Beads</span>
        <span>Made with care, worn with love.</span>
      </div>
    </footer>
  );
}

/* ─── Product Card ──────────────────────────────────────── */
function ProductCard({ product, onAdd, currency, rates }) {
  const id = product._id || product.id;
  return (
    <article className="product-card">
      <Link to={`/product/${id}`} className="product-image">
        <img src={product.image} alt={product.name} loading="lazy" />
        {product.tag && <span className="product-tag">{product.tag}</span>}
        {!isProductInStock(product) && <span className="product-tag out-of-stock">Out of Stock</span>}
      </Link>
      <div className="product-info">
        <div>
          <p className="product-category">{product.category}</p>
          <Link to={`/product/${id}`} className="product-name">{product.name}</Link>
          <p className="product-price">{formatMoney(product.price, currency, rates)}</p>
        </div>
        <button
          className="quick-add"
          onClick={() => onAdd(product)}
          disabled={!isProductInStock(product)}
          aria-label={`Add ${product.name} to bag`}
        >+</button>
      </div>
    </article>
  );
}

/* ─── Home ──────────────────────────────────────────────── */
function Home({ onAdd, currency, rates }) {
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/products`)
      .then(r => r.json())
      .then(data => {
        if (data.success) setFeatured(data.products.slice(0, 4));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <main>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">JEWELLERY WITH A LITTLE MEANING</p>
          <h1>Made to be<br/><em>kept close.</em></h1>
          <p className="hero-text">Thoughtful bead jewellery for everyday moments, meaningful gifts, and the memories you carry with you.</p>
          <div className="hero-actions">
            <Link className="button button-dark" to="/shop">Shop the collection <span>↗</span></Link>
            <Link className="text-link" to="/story">A little about us</Link>
          </div>
          <div className="hero-note">
            <span className="tiny-star">✦</span>
            <span>Small details. Personal meaning.<br/>Pieces to make your own.</span>
          </div>
        </div>
        <div className="hero-visual">
          <img src="https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=1200&q=90" alt="Delicate jewellery styled in warm natural light" />
          <div className="image-caption"><span>THE EVERYDAY EDIT</span><span>01 / 03</span></div>
        </div>
      </section>

      <section className="benefits">
        <div><span>✦</span><p>Made with care</p></div>
        <div><span>◇</span><p>Easy to style</p></div>
        <div><span>♡</span><p>Lovely to gift</p></div>
      </section>

      <section className="section featured">
        <div className="section-heading">
          <div>
            <p className="eyebrow">A FEW FAVOURITES</p>
            <h2>Little things, <em>big feeling.</em></h2>
          </div>
          <Link className="text-link" to="/shop">Shop all pieces ↗</Link>
        </div>
        {loading ? (
          <p style={{ textAlign: 'center', padding: '2rem' }}>Loading…</p>
        ) : (
          <div className="product-grid">
            {featured.map(p => (
              <ProductCard key={p._id || p.id} product={p} onAdd={onAdd} currency={currency} rates={rates} />
            ))}
          </div>
        )}
      </section>

      <section className="story-band">
        <div className="story-image">
          <img src="https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=1000&q=85" alt="Jewellery details" loading="lazy" />
        </div>
        <div className="story-copy">
          <p className="eyebrow">THE HEART OF ETERNAL BEADS</p>
          <h2>Not just an accessory.<br/><em>A little piece of you.</em></h2>
          <p>We believe the things we wear can hold memories, mark moments, and say something about who we are. Eternal Beads is about finding beauty in the little things.</p>
          <Link to="/story" className="button button-outline">Get to know us <span>↗</span></Link>
        </div>
      </section>

      <section className="custom-cta">
        <p className="eyebrow">HAVE SOMETHING IN MIND?</p>
        <h2>Your idea, your colours, <em>your piece.</em></h2>
        <p>Looking for a thoughtful gift or a custom combination? Tell us what you're imagining.</p>
        <Link to="/contact" className="button button-dark">Let's make it personal ↗</Link>
      </section>
    </main>
  );
}

/* ─── Shop ──────────────────────────────────────────────── */
function Shop({ onAdd, currency, rates }) {
  const [category, setCategory] = useState('All pieces');
  const [sort, setSort] = useState('featured');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const categories = ['All pieces', 'Bracelets', 'Necklaces', 'Accessories'];

  useEffect(() => {
    const params = new URLSearchParams();
    if (category !== 'All pieces') params.set('category', category);
    if (sort) params.set('sort', sort);

    fetch(`${API}/products?${params}`)
      .then(r => r.json())
      .then(data => { if (data.success) setProducts(data.products); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [category, sort]);

  return (
    <main className="page-wrap">
      <div className="page-intro">
        <p className="eyebrow">FIND YOUR EVERYDAY FAVOURITE</p>
        <h1>The collection<span>.</span></h1>
        <p>Little pieces to wear on repeat, give with love, and make your own.</p>
      </div>
      <div className="shop-toolbar">
        <div className="filter-list">
          {categories.map(c => (
            <button key={c} className={category === c ? 'filter active' : 'filter'} onClick={() => setCategory(c)}>{c}</button>
          ))}
        </div>
        <label className="sort-label">
          Sort <select value={sort} onChange={e => setSort(e.target.value)}>
            <option value="featured">Featured</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
          </select>
        </label>
      </div>
      {loading ? (
        <p style={{ textAlign: 'center', padding: '2rem' }}>Loading…</p>
      ) : (
        <div className="product-grid shop-grid">
          {products.map(p => (
            <ProductCard key={p._id || p.id} product={p} onAdd={onAdd} currency={currency} rates={rates} />
          ))}
        </div>
      )}
      {!loading && <p className="results-note">Showing {products.length} {products.length === 1 ? 'piece' : 'pieces'}</p>}
    </main>
  );
}

/* ─── Product Page ──────────────────────────────────────── */
function ProductPage({ onAdd, currency, rates }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/products/${id}`)
      .then(r => r.json())
      .then(data => { if (data.success) setProduct(data.product); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <main className="page-wrap"><p style={{ padding: '2rem' }}>Loading…</p></main>;
  if (!product) return (
    <main className="page-wrap empty-state">
      <h1>We couldn't find that piece.</h1>
      <Link className="button button-dark" to="/shop">Back to the shop</Link>
    </main>
  );

  const pid = product._id || product.id;

  return (
    <main className="page-wrap product-detail">
      <div className="breadcrumbs">
        <Link to="/">Home</Link> / <Link to="/shop">Shop</Link> / {product.name}
      </div>
      <div className="detail-layout">
        <div className="detail-image"><img src={product.image} alt={product.name} /></div>
        <div className="detail-copy">
          <p className="eyebrow">{product.category.toUpperCase()}</p>
          <h1>{product.name}</h1>
          <p className="detail-price">{formatMoney(product.price, currency, rates)}</p>
          {!isProductInStock(product) && <p style={{ color: '#c0392b', fontWeight: 600 }}>Currently out of stock</p>}
          <div className="thin-rule" />
          <p>{product.note} Designed to bring a thoughtful finishing touch to your everyday style, or make a lovely gift for someone special.</p>
          <div className="quantity-row">
            <span>Quantity</span>
            <div className="quantity-control">
              <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
              <span>{qty}</span>
              <button onClick={() => setQty(qty + 1)}>+</button>
            </div>
          </div>
          <button
            className="button button-dark add-wide"
            disabled={!isProductInStock(product)}
            onClick={() => { for (let i = 0; i < qty; i++) onAdd(product); navigate('/bag'); }}
          >
            {isProductInStock(product) ? `Add to bag — ${formatMoney(product.price * qty, currency, rates)}` : 'Out of stock'}
          </button>
          <p className="detail-small">Need a different colour or a custom order? <Link to="/contact">Talk to us.</Link></p>
          <div className="detail-promise">
            <p>✦ Thoughtfully selected details</p>
            <p>♡ Lovely for gifting or keeping</p>
            <p>◇ Questions? We're happy to help</p>
          </div>
        </div>
      </div>
    </main>
  );
}

/* ─── Bag / Checkout ────────────────────────────────────── */
function Bag({ cart, setCart, currency, rates }) {
  const navigate = useNavigate();
  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const remove = id => setCart(cart.filter(i => (i._id || i.id) !== id));
  const changeQty = (id, qty) => setCart(cart.map(i => (i._id || i.id) === id ? { ...i, qty } : i).filter(i => i.qty > 0));

  const [form, setForm] = useState({ name: '', email: '', phone: '', note: '' });
  const [paying, setPaying] = useState(false);
  const [method, setMethod] = useState('paystack');
  const updateForm = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handlePaystack = async () => {
    if (!form.name || !form.email) return alert('Please enter your name and email.');
    setPaying(true);
    try {
      const res = await fetch('/api/payment/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: { name: form.name, email: form.email, phone: form.phone },
          items: cart.map(i => ({
            productId: i._id || i.id,
            name: i.name,
            price: i.price,
            qty: i.qty,
            image: i.image,
          })),
          currency: 'NGN',
          deliveryNote: form.note,
        }),
      });
      const data = await res.json();
      if (data.success && data.authorizationUrl) {
        setCart([]);
        window.location.href = data.authorizationUrl;
      } else {
        alert('Could not initialize payment. Please try again.');
      }
    } catch {
      alert('Payment failed. Please check your connection and try again.');
    } finally {
      setPaying(false);
    }
  };

  const handlePayPal = async () => {
    if (!form.name || !form.email) return alert('Please enter your name and email.');
    setPaying(true);
    try {
      const usdRate = rates['USD'] || 0.00065;
      const res = await fetch('/api/payment/paypal/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: { name: form.name, email: form.email, phone: form.phone },
          items: cart.map(i => ({
            productId: i._id || i.id,
            name: i.name,
            price: i.price,
            priceInCurrency: parseFloat((i.price * usdRate).toFixed(2)),
            qty: i.qty,
            image: i.image,
          })),
          currency: 'USD',
          deliveryNote: form.note,
        }),
      });
      const data = await res.json();
      if (data.success && data.approveUrl) {
        setCart([]);
        window.location.href = data.approveUrl;
      } else {
        alert('Could not initialize PayPal payment. Please try again.');
      }
    } catch {
      alert('PayPal payment failed. Please check your connection and try again.');
    } finally {
      setPaying(false);
    }
  };

  if (cart.length === 0) {
    return (
      <main className="page-wrap bag-page">
        <div className="page-intro compact-intro">
          <p className="eyebrow">YOUR LITTLE FINDS</p>
          <h1>Your bag<span>.</span></h1>
        </div>
        <div className="empty-state">
          <div className="empty-icon">♡</div>
          <h2>Your bag is taking a little breather.</h2>
          <p>There's nothing here just yet. Find a piece that feels like you.</p>
          <Link className="button button-dark" to="/shop">Explore the collection</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="page-wrap bag-page">
      <div className="page-intro compact-intro">
        <p className="eyebrow">YOUR LITTLE FINDS</p>
        <h1>Your bag<span>.</span></h1>
      </div>
      <div className="bag-layout">
        <div className="bag-items">
          {cart.map(item => {
            const iid = item._id || item.id;
            return (
              <div className="bag-item" key={iid}>
                <Link to={`/product/${iid}`} className="bag-thumb">
                  <img src={item.image} alt={item.name} />
                </Link>
                <div className="bag-item-copy">
                  <Link to={`/product/${iid}`} className="product-name">{item.name}</Link>
                  <p>{formatMoney(item.price, currency, rates)}</p>
                  <div className="quantity-control">
                    <button onClick={() => changeQty(iid, item.qty - 1)}>−</button>
                    <span>{item.qty}</span>
                    <button onClick={() => changeQty(iid, item.qty + 1)}>+</button>
                  </div>
                </div>
                <div className="bag-item-end">
                  <strong>{formatMoney(item.price * item.qty, currency, rates)}</strong>
                  <button className="remove-link" onClick={() => remove(iid)}>Remove</button>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="order-summary">
          <h2>Order summary</h2>
          <div><span>Subtotal</span><strong>{formatMoney(total, currency, rates)}</strong></div>
          <p>Delivery is confirmed with you after payment.</p>

          {/* Customer details */}
          <div className="checkout-form" style={{ marginTop: '1.2rem' }}>
            <label>Your name *
              <input name="name" value={form.name} onChange={updateForm} placeholder="Full name" required />
            </label>
            <label>Email address *
              <input name="email" type="email" value={form.email} onChange={updateForm} placeholder="you@example.com" required />
            </label>
            <label>Phone (optional)
              <input name="phone" value={form.phone} onChange={updateForm} placeholder="+234..." />
            </label>
            <label>Delivery note (optional)
              <textarea name="note" value={form.note} onChange={updateForm} rows="2" placeholder="Any special instructions…" />
            </label>
          </div>

          {/* Payment method */}
          <div className="payment-methods" style={{ margin: '1rem 0' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input type="radio" name="method" value="paystack" checked={method === 'paystack'} onChange={() => setMethod('paystack')} />
              Pay with Paystack (card, bank transfer, USSD)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginTop: '0.5rem' }}>
              <input type="radio" name="method" value="paypal" checked={method === 'paypal'} onChange={() => setMethod('paypal')} />
              Pay with PayPal
            </label>
          </div>

          <button
            className="button button-dark checkout-button"
            onClick={method === 'paystack' ? handlePaystack : handlePayPal}
            disabled={paying}
          >
            {paying ? 'Redirecting…' : method === 'paystack' ? 'Pay with Paystack ↗' : 'Pay with PayPal ↗'}
          </button>
        </aside>
      </div>
    </main>
  );
}

/* ─── Payment Success ───────────────────────────────────── */
function PaymentSuccess() {
  const [params] = useSearchParams();
  const ref = params.get('reference');
  const method = params.get('method') || 'paystack';
  return (
    <main className="page-wrap empty-state" style={{ textAlign: 'center', paddingTop: '4rem' }}>
      <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>✦</div>
      <h1>Payment confirmed!</h1>
      <p>Thank you for your order. We'll be in touch shortly to confirm delivery details.</p>
      {ref && <p style={{ color: '#888', fontSize: '0.85rem', marginTop: '0.5rem' }}>Reference: {ref}</p>}
      <p style={{ color: '#888', fontSize: '0.85rem' }}>Paid via {method === 'paypal' ? 'PayPal' : 'Paystack'}</p>
      <Link className="button button-dark" to="/shop" style={{ marginTop: '2rem', display: 'inline-block' }}>Continue shopping ↗</Link>
    </main>
  );
}

/* ─── Payment Failed ────────────────────────────────────── */
function PaymentFailed() {
  const [params] = useSearchParams();
  const reason = params.get('reason');
  return (
    <main className="page-wrap empty-state" style={{ textAlign: 'center', paddingTop: '4rem' }}>
      <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>✕</div>
      <h1>Payment was not completed</h1>
      <p>Something went wrong or the payment was cancelled. Your bag items are safe — please try again.</p>
      {reason && <p style={{ color: '#c0392b', fontSize: '0.85rem', marginTop: '0.5rem' }}>Reason: {reason}</p>}
      <Link className="button button-dark" to="/bag" style={{ marginTop: '2rem', display: 'inline-block' }}>Back to bag ↗</Link>
    </main>
  );
}

/* ─── Story ─────────────────────────────────────────────── */
function Story() {
  return (
    <main className="page-wrap story-page">
      <div className="page-intro">
        <p className="eyebrow">A LITTLE ABOUT US</p>
        <h1>Made for the moments<br/><em>that stay with you.</em></h1>
        <p>Jewellery can be more than something you wear. It can be a memory, a reminder, or a gift with a little meaning.</p>
      </div>
      <div className="story-feature">
        <img src="https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=1200&q=85" alt="A close-up of jewellery" />
        <div>
          <p className="eyebrow">OUR POINT OF VIEW</p>
          <h2>Beauty lives in the details.</h2>
          <p>Eternal Beads was imagined for people who love the small things: a colour that feels just right, a thoughtful gift, a piece that becomes part of your everyday routine.</p>
          <p>We're building a collection that feels personal, easy to wear, and special enough to keep close. Every piece is an invitation to express your own style.</p>
          <Link to="/shop" className="button button-dark">Explore the collection ↗</Link>
        </div>
      </div>
      <div className="values-row">
        <div><span>01</span><h3>Personal</h3><p>Your style should feel like you.</p></div>
        <div><span>02</span><h3>Thoughtful</h3><p>Little details can mean a lot.</p></div>
        <div><span>03</span><h3>Everyday</h3><p>Pieces for real life and real moments.</p></div>
      </div>
    </main>
  );
}

/* ─── Contact ───────────────────────────────────────────── */
function Contact() {
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const update = e => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = e => {
    e.preventDefault();
    const subject = `Eternal Beads enquiry from ${form.name}`;
    const body = [`Customer name: ${form.name}`, `Customer email: ${form.email}`, '', 'Message:', form.message].join('\n');
    window.location.href = `mailto:eternalbeads95@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };
  return (
    <main className="page-wrap contact-page">
      <div className="contact-layout">
        <div className="contact-copy">
          <p className="eyebrow">WE'RE HERE FOR YOU</p>
          <h1>Let's have a<br/><em>little chat.</em></h1>
          <p>Have a question about a piece, want to ask about a custom order, or choosing a gift? Send us a note.</p>
          <div className="contact-note"><span>✦</span><div><strong>Custom orders welcome</strong><p>Tell us your colour ideas and what you have in mind.</p></div></div>
          <div className="contact-note"><span>♡</span><div><strong>Need help choosing?</strong><p>We'll help you find something thoughtful.</p></div></div>
          <div className="contact-note"><span>✉</span><div><strong>Email us directly</strong><p><a href="mailto:eternalbeads95@gmail.com">eternalbeads95@gmail.com</a></p></div></div>
        </div>
        <form className="contact-form" onSubmit={submit}>
          <h2>Send us a message</h2>
          {sent ? (
            <div className="form-success">
              <span>✓</span>
              <h3>Your email app should open.</h3>
              <p>Your message has been prepared for eternalbeads95@gmail.com. Check your email app and press Send to deliver it.</p>
              <button type="button" className="text-link" onClick={() => setSent(false)}>Write another message</button>
            </div>
          ) : (
            <>
              <label>Your name<input required name="name" value={form.name} onChange={update} placeholder="What should we call you?" /></label>
              <label>Email address<input required type="email" name="email" value={form.email} onChange={update} placeholder="you@example.com" /></label>
              <label>What's on your mind?<textarea required rows="5" name="message" value={form.message} onChange={update} placeholder="Tell us a little about it…" /></label>
              <button className="button button-dark" type="submit">Send message ↗</button>
              <p className="form-footnote">Your email app will open with your message prepared. You must press Send to deliver it.</p>
            </>
          )}
        </form>
      </div>
    </main>
  );
}

/* ─── Admin ─────────────────────────────────────────────── */
function Admin({ usdRate }) {
  const [key, setKey] = useState(() => { try { return sessionStorage.getItem('eb-admin-key') || ''; } catch { return ''; } });
  const [authed, setAuthed] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [tab, setTab] = useState('products');

  /* Products state */
  const [products, setProducts] = useState([]);
  const [pLoading, setPLoading] = useState(false);
  const [pError, setPError] = useState('');

  /* Orders state */
  const [orders, setOrders] = useState([]);
  const [oLoading, setOLoading] = useState(false);
  const [oError, setOError] = useState('');

  /* Product form */
  const emptyForm = { name: '', category: '', price: '', note: '', tag: '', inStock: 'true', featured: 'false' };
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState(null);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState(0);
  const [saveStage, setSaveStage] = useState('');
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const headers = { 'X-Admin-Key': key };

  const readResponse = async response => {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      try { sessionStorage.removeItem('eb-admin-key'); } catch {}
      setAuthed(false);
      setKey('');
      throw new Error('Your admin session expired. Please sign in again.');
    }
    if (!response.ok) throw new Error(data.message || 'The request could not be completed.');
    return data;
  };

  const login = async e => {
    e.preventDefault();
    setLoginError(''); setLoginLoading(true);
    try {
      const res = await fetch(`${API}/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginForm.email, password: loginForm.password }),
      });
      const responseText = await res.text();
      let data;
      try { data = JSON.parse(responseText); }
      catch { throw new Error(`Login service returned an unexpected response (HTTP ${res.status}). Check the API deployment.`); }
      if (data.success && data.key) {
        try { sessionStorage.setItem('eb-admin-key', data.key); } catch {}
        setKey(data.key);
        setAuthed(true);
      } else {
        setLoginError(data.message || `Sign in failed (HTTP ${res.status}).`);
      }
    } catch (error) {
      const isCorsOrNetwork = error instanceof TypeError;
      setLoginError(isCorsOrNetwork
        ? 'Could not reach the admin API. Check the backend is online and allows this website in its CORS settings.'
        : (error.message || 'Could not complete sign in. Please try again.'));
    }
    setLoginLoading(false);
  };

  /* Load products */
  const loadProducts = useCallback(() => {
    setPLoading(true); setPError('');
    fetch(`${API}/admin/products`, { headers })
      .then(readResponse)
      .then(d => { if (d.success) setProducts(d.products); else setPError(d.message || 'Failed to load'); })
      .catch(error => setPError(error.message || 'Network error'))
      .finally(() => setPLoading(false));
  }, [key]);

  /* Load orders */
  const loadOrders = useCallback(() => {
    setOLoading(true); setOError('');
    fetch(`${API}/admin/orders`, { headers })
      .then(readResponse)
      .then(d => { if (d.success) setOrders(d.orders); else setOError(d.message || 'Failed to load'); })
      .catch(error => setOError(error.message || 'Network error'))
      .finally(() => setOLoading(false));
  }, [key]);

  useEffect(() => {
    if (!authed && key) {
      /* Try auto-auth with stored key */
      fetch(`${API}/admin/products`, { headers })
        .then(r => { if (r.ok) setAuthed(true); else if (r.status === 401) { try { sessionStorage.removeItem('eb-admin-key'); } catch {} setKey(''); } })
        .catch(() => {});
    }
  }, []);

  useEffect(() => { if (authed && tab === 'products') loadProducts(); }, [authed, tab]);
  useEffect(() => { if (authed && tab === 'orders') loadOrders(); }, [authed, tab]);

  const updateForm = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const startEdit = p => {
    setEditId(p.id || p._id);
    setForm({
      name: p.name, category: p.category, price: String((Number(p.price) * usdRate).toFixed(2)),
      note: p.note || '', tag: p.tag || '',
      inStock: p.in_stock ? 'true' : 'false',
      featured: p.featured ? 'true' : 'false',
    });
    setImageFile(null); setFormError(''); setFormSuccess('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => { setEditId(null); setForm(emptyForm); setImageFile(null); setFormError(''); setFormSuccess(''); };

  const submitProduct = async e => {
    e.preventDefault();
    setFormError(''); setFormSuccess(''); setSaving(true); setSaveProgress(0);
    try {
      let res, data;
      if (editId) {
        /* Update text fields */
        res = await fetch(`${API}/admin/products/${editId}`, {
          method: 'PUT',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...form, price: String(Number(form.price) / usdRate), inStock: form.inStock === 'true', featured: form.featured === 'true' }),
        });
        data = await res.json();
        if (!data.success) { setFormError(data.message || 'Update failed'); setSaving(false); return; }

        /* Replace image if a new one was chosen */
        if (imageFile) {
          const fd = new FormData(); fd.append('image', imageFile);
          const ir = await fetch(`${API}/admin/products/${editId}/image`, { method: 'PUT', headers, body: fd });
          const id = await ir.json();
          if (!id.success) { setFormError(id.message || 'Image update failed'); setSaving(false); return; }
        }
        setFormSuccess('Product updated.');
      } else {
        if (!imageFile) { setFormError('Image is required for a new product.'); setSaving(false); return; }
        setSaveStage('Preparing image…');
        const optimizedImage = await optimizeProductImage(imageFile);
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => fd.append(k, v));
        fd.append('image', optimizedImage);
        setSaveStage('Uploading image…');
        data = await uploadAdminProduct(`${API}/admin/products`, fd, headers, progress => {
          setSaveProgress(progress);
          if (progress === 100) setSaveStage('Finishing image upload…');
        });
        setFormSuccess('Product created.');
        cancelEdit();
        setFormSuccess('Product created.');
      }
      loadProducts();
    } catch (error) { setFormError(error.message || 'Network error'); }
    setSaving(false);
    setSaveStage('');
    setSaveProgress(0);
  };

  const deleteProduct = async id => {
    if (!window.confirm('Delete this product? This cannot be undone.')) return;
    const r = await fetch(`${API}/admin/products/${id}`, { method: 'DELETE', headers });
    const d = await r.json();
    if (d.success) loadProducts(); else alert(d.message || 'Delete failed');
  };

  const toggleStock = async (id, current) => {
    const r = await fetch(`${API}/admin/products/${id}/stock`, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ inStock: !current }),
    });
    const d = await r.json();
    if (d.success) loadProducts(); else alert(d.message || 'Stock toggle failed');
  };

  if (!authed) {
    return (
    <main className="admin-login-shell">
      <section className="admin-login-card">
        <p className="eyebrow">ETERNAL BEADS · PRIVATE</p>
        <h1>Admin</h1>
        <p className="admin-login-subtitle">Sign in to manage your collection and orders.</p>
        <form onSubmit={login} className="admin-login-form">
          {loginError && <p className="admin-error" role="alert">{loginError}</p>}
          <label>Email address
            <input type="email" value={loginForm.email} onChange={e => setLoginForm(f => ({ ...f, email: e.target.value }))} placeholder="admin@example.com" required autoFocus />
          </label>
          <label>Password
            <input type="password" value={loginForm.password} onChange={e => setLoginForm(f => ({ ...f, password: e.target.value }))} placeholder="••••••••" required />
          </label>
          <button className="button button-dark" type="submit" disabled={loginLoading}>{loginLoading ? 'Signing in…' : 'Sign in ↗'}</button>
        </form>
      </section>
    </main>
    );
  }

  return (
    <main className="admin-shell">
      <div className="admin-heading">
        <div><p className="eyebrow">ETERNAL BEADS · MANAGEMENT</p><h1>Admin dashboard</h1><p>Manage your products and keep track of customer orders.</p></div>
        <button className="admin-signout" onClick={() => { try { sessionStorage.removeItem('eb-admin-key'); } catch {} setAuthed(false); setKey(''); setLoginForm({ email: '', password: '' }); setLoginError(''); }}>Sign out</button>
      </div>

      {/* Tabs */}
      <div className="admin-tabs" role="tablist" aria-label="Admin sections">
        {['products', 'orders'].map(t => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'admin-tab active' : 'admin-tab'} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      {/* ── Products tab ── */}
      {tab === 'products' && (
        <div>
          {/* Product form */}
          <section className="admin-form-card">
            <h2 style={{ marginTop: 0 }}>{editId ? 'Edit product' : 'Add product'}</h2>
            {formError && <p style={{ color: '#c0392b', marginBottom: '1rem' }}>{formError}</p>}
            {formSuccess && <p style={{ color: '#27ae60', marginBottom: '1rem' }}>{formSuccess}</p>}
            <form onSubmit={submitProduct} className="admin-product-form">
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>Name *
                <input name="name" value={form.name} onChange={updateForm} required />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>Category *
                <select name="category" value={form.category} onChange={updateForm} required>
                  <option value="">— choose —</option>
                  {['Bracelets','Necklaces','Accessories'].map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>Price (USD) *
                <input name="price" type="number" min="0" step="0.01" value={form.price} onChange={updateForm} required />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>Tag
                <input name="tag" value={form.tag} onChange={updateForm} placeholder="e.g. New, Bestseller" />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, gridColumn: '1 / -1' }}>Note / description
                <textarea name="note" value={form.note} onChange={updateForm} rows={2} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>In stock
                <select name="inStock" value={form.inStock} onChange={updateForm}>
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>Featured
                <select name="featured" value={form.featured} onChange={updateForm}>
                  <option value="false">No</option>
                  <option value="true">Yes</option>
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, gridColumn: '1 / -1' }}>
                {editId ? 'Replace image (optional)' : 'Image *'}
                <input type="file" accept="image/*" onChange={e => setImageFile(e.target.files[0] || null)} />
              </label>
              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '0.75rem' }}>
                <button className="button button-dark" type="submit" disabled={saving}>{saving ? (saveStage || 'Saving…') : editId ? 'Save changes' : 'Add product'}</button>
                {editId && <button className="button" type="button" onClick={cancelEdit}>Cancel</button>}
              </div>
              {saving && !editId && <div className="admin-upload-progress" role="status"><span>{saveStage || 'Saving product…'}</span><progress value={saveProgress} max="100" /><small>{saveProgress}% uploaded · large images are optimized before upload</small></div>}
            </form>
          </section>

          {/* Products list */}
          {pLoading ? <p>Loading products…</p> : pError ? <p style={{ color: '#c0392b' }}>{pError}</p> : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr style={{ borderBottom: '2px solid #e0e0e0', textAlign: 'left' }}>
                    {['Image','Name','Category','Price','Stock','Featured','Tag','Actions'].map(h => (
                      <th key={h} style={{ padding: '0.5rem 0.75rem', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {products.map(p => (
                    <tr key={p.id || p._id} style={{ borderBottom: '1px solid #f0f0f0' }}>
                      <td style={{ padding: '0.5rem 0.75rem' }}><img src={p.image} alt={p.name} style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 4 }} /></td>
                      <td style={{ padding: '0.5rem 0.75rem', fontWeight: 600 }}>{p.name}</td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{p.category}</td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{formatMoney(Number(p.price), 'USD', { USD: usdRate })}</td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>
                        <button onClick={() => toggleStock(p.id || p._id, p.in_stock)} style={{ background: p.in_stock ? '#e8f5e9' : '#fce4e4', border: 'none', borderRadius: 4, padding: '0.2rem 0.6rem', cursor: 'pointer', fontWeight: 600, color: p.in_stock ? '#2e7d32' : '#c0392b' }}>
                          {p.in_stock ? 'In stock' : 'Out'}
                        </button>
                      </td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{p.featured ? '★' : '—'}</td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{p.tag || '—'}</td>
                      <td style={{ padding: '0.5rem 0.75rem', display: 'flex', gap: '0.5rem' }}>
                        <button className="button" style={{ fontSize: '0.8rem', padding: '0.3rem 0.7rem' }} onClick={() => startEdit(p)}>Edit</button>
                        <button style={{ background: '#fce4e4', border: 'none', borderRadius: 4, padding: '0.3rem 0.7rem', cursor: 'pointer', color: '#c0392b', fontWeight: 600, fontSize: '0.8rem' }} onClick={() => deleteProduct(p.id || p._id)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!products.length && <p style={{ textAlign: 'center', color: '#888', padding: '2rem' }}>No products yet.</p>}
            </div>
          )}
        </div>
      )}

      {/* ── Orders tab ── */}
      {tab === 'orders' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
            <button className="button" onClick={loadOrders}>Refresh</button>
          </div>
          {oLoading ? <p>Loading orders…</p> : oError ? <p style={{ color: '#c0392b' }}>{oError}</p> : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr style={{ borderBottom: '2px solid #e0e0e0', textAlign: 'left' }}>
                    {['ID','Customer','Email','Amount','Status','Method','Date'].map(h => (
                      <th key={h} style={{ padding: '0.5rem 0.75rem', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {orders.map(o => (
                    <tr key={o.id} style={{ borderBottom: '1px solid #f0f0f0' }}>
                      <td style={{ padding: '0.5rem 0.75rem', fontFamily: 'monospace', fontSize: '0.8rem' }}>{String(o.id).slice(0, 8)}</td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{o.customer_name || '—'}</td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{o.customer_email || '—'}</td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{formatMoney(Number(o.amount ?? o.total_amount ?? 0), 'USD', { USD: usdRate })}</td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>
                        <span style={{ background: o.payment_status === 'paid' ? '#e8f5e9' : '#fff8e1', borderRadius: 4, padding: '0.2rem 0.6rem', fontWeight: 600, color: o.payment_status === 'paid' ? '#2e7d32' : '#f39c12' }}>
                          {o.payment_status || 'pending'}
                        </span>
                      </td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{o.payment_method || '—'}</td>
                      <td style={{ padding: '0.5rem 0.75rem' }}>{o.created_at ? new Date(o.created_at).toLocaleDateString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!orders.length && <p style={{ textAlign: 'center', color: '#888', padding: '2rem' }}>No orders yet.</p>}
            </div>
          )}
        </div>
      )}
    </main>
  );
}

/* ─── App Root ──────────────────────────────────────────── */
export default function App() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');
  const [cart, setCart] = useState([]);
  const [currency, setCurrencyState] = useState(() => {
    try { return localStorage.getItem('eternal-beads-currency') || 'NGN'; } catch { return 'NGN'; }
  });
  const [rates, setRates] = useState({ NGN: 1, USD: 0.00065, GBP: 0.00051, EUR: 0.00059, CAD: 0.00089, GHS: 0.0075 });

  useEffect(() => {
    let active = true;
    fetch('https://open.er-api.com/v6/latest/NGN')
      .then(r => r.json())
      .then(data => { if (active && data.result === 'success') setRates({ NGN: 1, ...data.rates }); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const setCurrency = value => {
    setCurrencyState(value);
    try { localStorage.setItem('eternal-beads-currency', value); } catch {}
  };

  const onAdd = useCallback(product => setCart(current => {
    const id = product._id || product.id;
    const existing = current.find(i => (i._id || i.id) === id);
    return existing
      ? current.map(i => (i._id || i.id) === id ? { ...i, qty: i.qty + 1 } : i)
      : [...current, { ...product, qty: 1 }];
  }), []);

  const count = cart.reduce((s, i) => s + i.qty, 0);

  return <>
    {!isAdmin && <Header count={count} currency={currency} setCurrency={setCurrency} />}
    <Routes>
      <Route path="/" element={<Home onAdd={onAdd} currency={currency} rates={rates} />} />
      <Route path="/shop" element={<Shop onAdd={onAdd} currency={currency} rates={rates} />} />
      <Route path="/product/:id" element={<ProductPage onAdd={onAdd} currency={currency} rates={rates} />} />
      <Route path="/bag" element={<Bag cart={cart} setCart={setCart} currency={currency} rates={rates} />} />
      <Route path="/payment/success" element={<PaymentSuccess />} />
      <Route path="/payment/failed" element={<PaymentFailed />} />
      <Route path="/story" element={<Story />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/admin" element={<Admin usdRate={rates.USD || 0.00065} />} />
      <Route path="*" element={<main className="empty-state page-wrap"><h1>Page not found</h1><Link className="button button-dark" to="/">Back home</Link></main>} />
    </Routes>
    {!isAdmin && <Footer />}
  </>;
}
