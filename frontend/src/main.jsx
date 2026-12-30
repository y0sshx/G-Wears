import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Search, User, ShoppingBag, Menu, X, ArrowRight, LayoutDashboard,
  Package, Tags, ClipboardList, Users, BarChart3, LogOut, Plus,
  ChevronDown, Heart, Minus, Trash2, Check
} from 'lucide-react';
import './style.css';
import { api, authApi } from './services/api.js';

const image = (id) => {
  const local = {
    'photo-1441986300917-64674bd600d8': '/images/hero.jpg',
    'photo-1490481651871-ab68de25d43d': '/images/campaign.jpg',
    'photo-1556821840-3a63f95609a7': '/images/hoodie.jpg',
    'photo-1551028719-00167b16eac5': '/images/jacket.jpg',
    'photo-1506629082955-511b1aa562c8': '/images/trouser.jpg',
    'photo-1539109136881-3be0616acf4b': '/images/utility.jpg',
    'photo-1523381210434-271e8be1f52b': '/images/category1.jpg',
    'photo-1544022613-e87ca75a784a': '/images/category3.jpg',
  };
  return local[id] || '/images/category1.jpg';
};

const ProductContext = createContext({ products: [], setProducts: () => {} });
const useProducts = () => useContext(ProductContext).products;
const normalizeProduct = product => ({
  ...product,
  displayId: Number(String(product.id).replace(/^p/, '')) || product.id,
  id: Number(String(product.id).replace(/^p/, '')) || product.id,
  apiId: product.apiId || product.id,
  category: product.category,
  categoryId: product.categoryId,
  gender: product.gender || 'unisex',
  isNewArrival: Boolean(product.isNewArrival),
  badge: product.isNewArrival ? 'NEW' : product.badge,
  color: product.colors?.[0] || product.color || 'Black',
  sizes: product.sizes || [],
  old: product.discountPrice < product.price ? product.price : undefined,
  price: product.discountPrice ?? product.price,
  image: product.images?.[0] || product.image || '/images/category1.jpg',
});
const formatNpr = n => Number.isFinite(n) ? `NPR ${n.toLocaleString('en-US')}` : 'NPR —';

const resizeProductImage = file => new Promise((resolve, reject) => {
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    reject(new Error('Choose a JPG, PNG, or WebP product photo.'));
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    reject(new Error('Choose an image smaller than 10 MB.'));
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('Could not read the selected product photo.'));
  reader.onload = () => {
    const source = new Image();
    source.onerror = () => reject(new Error('The selected file is not a valid image.'));
    source.onload = () => {
      try {
        const scale = Math.min(1, 1200 / Math.max(source.width, source.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(source.width * scale));
        canvas.height = Math.max(1, Math.round(source.height * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Image processing is unavailable in this browser.');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
        const imageData = canvas.toDataURL('image/jpeg', 0.78);
        if (imageData.length > 4_000_000) throw new Error('The optimized image is still too large. Choose a smaller photo.');
        resolve(imageData);
      } catch (error) {
        reject(error);
      }
    };
    source.src = String(reader.result);
  };
  reader.readAsDataURL(file);
});

function Header({ page, setPage, cartCount, wishlistCount = 0, setPageWishlist, user, setUser, admin = false }) {
  const products = useProducts();
  const [menu, setMenu] = useState(false);
  const [accountMenu,setAccountMenu]=useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const go = p => { setPage(p); setMenu(false); window.scrollTo(0,0); };
  if (admin) return null;
  return (
    <>
      <div className="delivery-bar">FREE DELIVERY ACROSS KATHMANDU VALLEY ON ORDERS OVER NPR 5,000</div>
      <header className="store-header">
        <button type="button" className="brand" aria-label="G-WEARS home" onClick={() => go('home')}>G-WEARS</button>
        <nav className={menu ? 'nav open' : 'nav'}>
          <button className={page === 'home' ? 'active' : ''} onClick={() => go('home')}>HOME</button>
          <button className={page === 'shop' ? 'active' : ''} onClick={() => go('shop')}>SHOP</button>
          <button className={page === 'men' ? 'active' : ''} onClick={() => go('men')}>MEN</button>
          <button className={page === 'women' ? 'active' : ''} onClick={() => go('women')}>WOMEN</button>
          <button className={page === 'new-arrivals' ? 'active' : ''} onClick={() => go('new-arrivals')}>NEW ARRIVALS</button>
        </nav>
        <div className="header-icons">
          <button aria-label="Search" onClick={() => setSearchOpen(true)}><Search size={18}/></button>
          {wishlistCount > 0 && <button aria-label="Wishlist" className="bag" onClick={() => setPageWishlist && setPageWishlist('wishlist')}><Heart size={18}/><span>{wishlistCount}</span></button>}
          <div className="account-wrap"><button aria-label="Account" onClick={() => user?setAccountMenu(v=>!v):go('login')}><User size={18}/></button>{accountMenu&&user&&<div className="account-menu"><b>{user.name}</b><button onClick={()=>{setAccountMenu(false);go('orders')}}>MY ORDERS</button><button onClick={()=>{setAccountMenu(false);go('wishlist')}}>WISHLIST</button><button onClick={async()=>{try{await api('/api/auth/logout',{method:'POST'})}catch{}localStorage.removeItem('gwears-token');localStorage.removeItem('gwears-user');setUser(null);setAccountMenu(false);go('home')}}>LOG OUT</button></div>}</div>
          <button aria-label="Cart" className="bag" onClick={() => go('cart')}><ShoppingBag size={18}/>{cartCount > 0 && <span>{cartCount}</span>}</button>
          <button className="menu-btn" onClick={() => setMenu(!menu)}>{menu ? <X/> : <Menu/>}</button>
        </div>
      </header>
      {searchOpen && <div className="search-overlay" onClick={() => setSearchOpen(false)}>
        <div className="search-panel" onClick={e => e.stopPropagation()}>
          <div className="search-panel-head"><b>SEARCH G-WEARS</b><button onClick={() => setSearchOpen(false)}><X size={18}/></button></div>
          <div className="search-panel-input"><Search size={18}/><input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products, categories..."/></div>
          <div className="search-results">
            {products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.category.toLowerCase().includes(search.toLowerCase())).slice(0,4).map(p =>
              <button key={p.id} onClick={() => { setSearchOpen(false); go('shop'); }}>{p.name}<span>{formatNpr(p.price)}</span></button>
            )}
          </div>
        </div>
      </div>}
    </>
  );
}

function Footer({ setPage }) {
  return (
    <footer>
      <div className="footer-grid">
        <div><h3>G-WEARS</h3><p>STYLE THAT SPEAKS.</p><p>Jhamsikhel, Lalitpur 44700, Nepal<br/>+977 980-1234567</p></div>
        <div><h4>SHOP</h4><button onClick={() => setPage('men')}>Men's Clothing</button><button onClick={() => setPage('women')}>Women's Clothing</button><button onClick={() => setPage('new-arrivals')}>New Arrivals</button><button onClick={() => setPage('shop')}>All Clothing</button></div>
        <div><h4>CUSTOMER CARE</h4><button onClick={() => setPage('orders')}>My Orders</button><button onClick={() => setPage('contact')}>Contact Us</button><button>Local Delivery Policy</button><button onClick={() => setPage('login')}>Admin Portal</button></div>
        <div><h4>PAYMENTS</h4><p>Khalti Digital Wallet</p><p>eSewa Mobile Payment</p><p>Cash on Delivery (COD)</p></div>
      </div>
      <div className="footer-bottom"><span>© 2026 G-WEARS Nepal. All rights reserved.</span><span>PRICES IN NPR</span></div>
    </footer>
  );
}

function ProductCard({ product, onOpen, onAdd, wished = false, onWish }) {
  return (
    <article className="product-card">
      <div className="product-image">
        <button className="product-open" onClick={() => onOpen(product)} aria-label={`View ${product.name}`}>
        {product.badge && <span className={`badge ${product.badge === '-22%' ? 'dark' : ''}`}>{product.badge}</span>}
        <img src={product.image} alt={product.name}/>
        </button>
        {onWish && <button type="button" className={wished?'wish active':'wish'} onClick={e=>{e.stopPropagation();onWish(product)}} aria-label="Add to wishlist"><Heart size={15} fill={wished?'currentColor':'none'}/></button>}
      </div>
      <div className="product-info">
        <button className="product-name" onClick={() => onOpen(product)}>{product.name}</button>
        <div className="price"><b>{formatNpr(product.price)}</b>{product.old && <del>{formatNpr(product.old)}</del>}</div>
        <div className="swatches"><i style={{background:'#111'}}/><i style={{background:'#a68b65'}}/></div>
        <button className="add-btn" disabled={Number.isFinite(product.stock)&&product.stock<1} onClick={() => onAdd(product)}>{Number.isFinite(product.stock)&&product.stock<1?'SOLD OUT':'ADD TO CART'}</button>
      </div>
    </article>
  );
}

function Home({ setPage, onOpen, onAdd, wishlist, onWish }) {
  const products = useProducts();
  const newArrivals = products.filter(product => product.isNewArrival);
  const featuredProducts = products.filter(product => product.featured).slice(0, 4);
  const [newsletterEmail,setNewsletterEmail]=useState('');
  const [newsletterMessage,setNewsletterMessage]=useState('');
  const subscribe=async e=>{
    e.preventDefault();
    setNewsletterMessage('');
    try{
      const result=await api('/api/newsletter',{method:'POST',body:JSON.stringify({email:newsletterEmail})});
      setNewsletterMessage(result.message);
      setNewsletterEmail('');
    }catch(error){setNewsletterMessage(error.message)}
  };
  return (
    <main>
      <section className="hero">
        <img src={image('photo-1441986300917-64674bd600d8', 1600, 750)} alt="G-Wears collection"/>
        <div className="hero-shade"/>
        <div className="hero-copy"><small>G-WEARS / KATHMANDU</small><h1>DEFINE YOUR STYLE.</h1><p>Discover everyday essentials and statement pieces designed for your lifestyle.</p><button onClick={() => setPage('shop')}>SHOP NOW</button></div>
      </section>
      <section className="section">
        <div className="section-head"><h2>Featured Categories</h2><button onClick={() => setPage('shop')}>VIEW ALL</button></div>
        <div className="category-grid">
          {[['Oversized Tees','photo-1523381210434-271e8be1f52b'],['Hoodies','photo-1556821840-3a63f95609a7'],['Jackets','photo-1544022613-e87ca75a784a'],['Trousers','photo-1506629082955-511b1aa562c8']].map(([name,id]) =>
            <button className="category-card" key={name} onClick={() => setPage('shop')}><img src={image(id,600,760)} alt={name}/><span>{name.toUpperCase()} <ArrowRight size={16}/></span></button>
          )}
        </div>
      </section>
      <section className="section">
        <div className="section-head"><h2>New Arrivals</h2><button onClick={() => setPage('new-arrivals')}>SHOP DROP</button></div>
        <div className="product-grid">{newArrivals.length?newArrivals.map(p => <ProductCard key={p.id} product={p} onOpen={onOpen} onAdd={onAdd} wished={wishlist.includes(p.id)} onWish={onWish}/>):<p className="empty-note">No new arrivals right now.</p>}</div>
      </section>
      <section className="campaign">
        <img src={image('photo-1490481651871-ab68de25d43d',1600,600)} alt="Winter capsule"/>
        <div className="campaign-copy"><small>LIMITED SEASONAL EDIT</small><h2>WINTER CAPSULE '26</h2><p>Heavyweight, 420 GSM French Terry, brushed wool outerwear and tailored silhouettes for cool Himalayan evenings.</p><button onClick={() => setPage('shop')}>EXPLORE CAPSULE</button></div>
      </section>
      <section className="section">
        <div className="section-head"><h2>Best Sellers</h2><button onClick={() => setPage('shop')}>VIEW ALL</button></div>
        <div className="product-grid">{featuredProducts.map(p => <ProductCard key={p.id} product={p} onOpen={onOpen} onAdd={onAdd} wished={wishlist.includes(p.id)} onWish={onWish}/>)}</div>
      </section>
      <section className="newsletter">
        <div><small>ABOUT G-WEARS</small><h2>STYLE THAT SPEAKS.</h2><p>Born in Kathmandu, G-WEAR crafts minimalist streetwear for Nepal's next generation. Every garment carries a sense of place, function and enduring form.</p></div>
        <form className="subscribe" onSubmit={subscribe}><h3>Join the G-WEARS List</h3><p>Early access to limited drops, restocks and Kathmandu pickup events.</p><div><input name="email" type="email" required value={newsletterEmail} onChange={e=>setNewsletterEmail(e.target.value)} placeholder="you@example.com"/><button type="submit">SUBSCRIBE</button></div>{newsletterMessage&&<small className="newsletter-message">{newsletterMessage}</small>}</form>
      </section>
    </main>
  );
}

function Shop({ collection = 'shop', onOpen, onAdd, wishlist, onWish }) {
  const products = useProducts();
  const [query,setQuery] = useState('');
  const [category,setCategory] = useState('All Pieces');
  const gender = collection === 'men' || collection === 'women' ? collection : null;
  const filtered = products.filter(p =>
    (!gender || p.gender === gender) &&
    (collection !== 'new-arrivals' || p.isNewArrival) &&
    (category === 'All Pieces' || p.category === category) &&
    p.name.toLowerCase().includes(query.toLowerCase())
  );
  const title = collection === 'men' ? "Men's Clothing"
    : collection === 'women' ? "Women's Clothing"
      : collection === 'new-arrivals' ? 'New Arrivals' : 'Shop Catalog';
  return (
    <main className="catalog-page">
      <div className="catalog-top"><div><small>{collection === 'shop' ? 'ALL COLLECTIONS' : 'G-WEARS COLLECTION'}</small><h1>{title}</h1><p>Showing {filtered.length} pieces</p></div></div>
      <div className="catalog-tools"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search hoodies, tees, trouser"/></div><button>Sort: Featured <ChevronDown size={14}/></button></div>
      <div className="catalog-layout">
        <aside className="filters">
          <div className="filter-title"><b>FILTERS</b><button onClick={()=>setCategory('All Pieces')}>RESET</button></div>
          <b>CATEGORY</b>
          {['All Pieces','T-Shirts','Hoodies','Jackets','Trousers'].map(c => <label key={c}><input type="radio" checked={category===c} onChange={()=>setCategory(c)}/> {c}</label>)}
          <b>SIZE</b><div className="size-grid">{['XS','S','M','L','XL','XXL'].map(s=><button key={s}>{s}</button>)}</div>
          <b>COLOR</b><div className="swatches large"><i style={{background:'#111'}}/><i style={{background:'#aaa'}}/><i style={{background:'#a68b65'}}/><i style={{background:'#ddd'}}/></div>
          <b>MAX PRICE</b><input className="range" type="range" min="1000" max="8000" defaultValue="8000"/><span>NPR 8,000</span>
        </aside>
        <div className="catalog-grid">{filtered.length?filtered.map(p => <ProductCard key={p.id} product={p} onOpen={onOpen} onAdd={onAdd} wished={wishlist.includes(p.id)} onWish={onWish}/>):<p className="empty-note">No products found in this collection.</p>}</div>
      </div>
    </main>
  );
}

function ProductDetails({ product, onAdd, onBuy, setPage }) {
  const products = useProducts();
  const [size,setSize]=useState('M');
  const [qty,setQty]=useState(1);
  const maxQty=Number.isFinite(product.stock)?Math.max(1,product.stock):Number.MAX_SAFE_INTEGER;
  return (
    <main className="detail-page">
      <div className="breadcrumbs">HOME / SHOP / {product.name.toUpperCase()}</div>
      <div className="detail-layout">
        <div className="detail-gallery"><div className="main-image"><img src={product.image} alt={product.name}/></div><div className="thumbs"><img src={product.image}/><img src={image('photo-1529139574466-a303027c1d8b',600,700)}/><img src={image('photo-1483985988355-763728e1935b',600,700)}/></div></div>
        <div className="detail-info"><small>WINTER CAPSULE '26</small><h1>{product.name}</h1><div className="detail-price"><b>{formatNpr(product.price)}</b>{product.old && <del>{formatNpr(product.old)}</del>} {product.old && <em>SAVE 14%</em>}</div><p>Cut in a relaxed boxy silhouette from 420 GSM brushed French Terry. Features double-lined hood construction and tonal ribbing.</p>
          <b>COLOR: {product.color.toUpperCase()}</b><div className="swatches large"><i style={{background:'#a68b65'}}/><i style={{background:'#111'}}/><i style={{background:'#ddd'}}/></div>
          <div className="size-head"><b>SELECT SIZE</b><button>SIZE GUIDE</button></div><div className="size-grid detail-sizes">{product.sizes.map(s=><button className={size===s?'selected':''} onClick={()=>setSize(s)} key={s}>{s}</button>)}</div>
          <div className="quantity-row"><div className="qty"><button onClick={()=>setQty(Math.max(1,qty-1))}><Minus size={14}/></button><span>{qty}</span><button disabled={qty>=maxQty} onClick={()=>setQty(current=>Math.min(maxQty,current+1))}>+</button></div><button className="add-btn" disabled={!product.stock} onClick={()=>onAdd(product,size,qty)}>{product.stock?'ADD TO CART':'SOLD OUT'}</button></div>
          <button className="buy-btn" disabled={!product.stock} onClick={()=>onBuy(product,size,qty)}>BUY NOW</button>
          <div className="details-meta"><b>MATERIAL & CARE</b><p>420 GSM combed cotton. 420 GSM. Cold machine wash inside out.</p><b>DELIVERY & PAYMENTS (NEPAL)</b><p>24-hour dispatch inside Kathmandu Valley.</p></div>
        </div>
      </div>
      <section className="detail-related"><h2>Related Pieces</h2><div className="product-grid">{products.filter(item=>item.id!==product.id).slice(0,4).map(item=><ProductCard key={item.id} product={item} onOpen={()=>{}} onAdd={onAdd}/>)}</div></section>
    </main>
  );
}

function Cart({ cart, setCart, setPage }) {
  const subtotal = cart.reduce((s,i)=>s+i.product.price*i.qty,0);
  const delivery = subtotal >= 5000 || subtotal === 0 ? 0 : 100;
  const update = (idx,qty) => setCart(cart.map((item,index)=>{
    if(index!==idx)return item;
    const maxQty=Number.isFinite(item.product.stock)?Math.max(1,item.product.stock):Number.MAX_SAFE_INTEGER;
    return {...item,qty:Math.min(maxQty,Math.max(1,qty))};
  }));
  return (
    <main className="cart-page">
      <h1>Shopping Cart</h1>
      {cart.length === 0 ? <div className="empty"><ShoppingBag size={48}/><h2>Your cart is empty</h2><button onClick={()=>setPage('shop')}>CONTINUE SHOPPING</button></div> :
      <div className="cart-layout"><div className="cart-items">{cart.map((item,idx)=><div className="cart-item" key={idx}><img src={item.product.image}/><div><h3>{item.product.name}</h3><p>Size: {item.size} · Color: {item.product.color}</p><b>{formatNpr(item.product.price)}</b></div><div className="qty"><button onClick={()=>update(idx,item.qty-1)}><Minus size={14}/></button><span>{item.qty}</span><button onClick={()=>update(idx,item.qty+1)}>+</button></div><button className="remove" onClick={()=>setCart(cart.filter((_,n)=>n!==idx))}><Trash2 size={18}/></button></div>)}</div>
      <aside className="order-summary"><h3>Order Summary</h3><div><span>Subtotal</span><b>{formatNpr(subtotal)}</b></div><div><span>Delivery</span><b>{delivery ? formatNpr(delivery) : 'FREE'}</b></div><div className="total"><span>Total</span><b>{formatNpr(subtotal+delivery)}</b></div><button onClick={()=>setPage('checkout')}>PROCEED TO CHECKOUT</button></aside></div>}
    </main>
  );
}

function Checkout({ cart, setCart, setPage, user }) {
  const [payment,setPayment]=useState('COD');
  const [placed,setPlaced]=useState(false);
  const [orderNumber,setOrderNumber]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const checkoutKey=useRef(crypto.randomUUID());
  const [address,setAddress]=useState({name:user?.name||'',phone:user?.phone||'',email:user?.email||'',province:'Bagmati',district:'',municipality:'',ward:'',street:''});
  const subtotal=cart.reduce((s,i)=>s+i.product.price*i.qty,0);
  const delivery=subtotal>=5000?0:100;
  const place=async()=>{
    setError('');
    if(payment!=='COD'){
      setError(`${payment} checkout is unavailable until secure merchant verification is configured. Choose Cash on Delivery.`);
      return;
    }
    if(!address.name||!address.phone||!address.district||!address.municipality||!address.street){
      setError('Complete the required delivery address fields.');
      return;
    }
    if(!localStorage.getItem('gwears-token')){
      setPage('login');
      return;
    }
    setBusy(true);
    try{
      const items=cart.map(i=>({productId:i.product.apiId||'p1',quantity:i.qty,size:i.size,color:i.product.color}));
      const order=await api('/api/orders',{
        method:'POST',
        headers:{'X-Idempotency-Key':checkoutKey.current},
        body:JSON.stringify({items,paymentMethod:payment,shippingAddress:address})
      });
      setOrderNumber(order.id);
      setPlaced(true);
      setCart([]);
    }catch(err){setError(err.message)}finally{setBusy(false)}
  };
  if(placed) return <main className="confirmation"><div className="confirm-icon"><Check/></div><small>ORDER #{orderNumber}</small><h1>Thank you for your order.</h1><p>Your order has been confirmed and will be delivered to the provided address.</p><button onClick={()=>setPage('orders')}>VIEW MY ORDERS</button></main>;
  return (
    <main className="checkout-page"><h1>Checkout</h1><div className="checkout-layout"><section><h2>Delivery Information</h2><div className="form-grid"><label>Full name<input value={address.name} onChange={e=>setAddress({...address,name:e.target.value})} required/></label><label>Phone number<input value={address.phone} onChange={e=>setAddress({...address,phone:e.target.value})} required/></label><label>Email address<input type="email" value={address.email} onChange={e=>setAddress({...address,email:e.target.value})}/></label><label>Province<select value={address.province} onChange={e=>setAddress({...address,province:e.target.value})}><option>Bagmati</option><option>Koshi</option><option>Madhesh</option><option>Gandaki</option><option>Lumbini</option><option>Karnali</option><option>Sudurpashchim</option></select></label><label>District<input value={address.district} onChange={e=>setAddress({...address,district:e.target.value})} required/></label><label>Municipality<input value={address.municipality} onChange={e=>setAddress({...address,municipality:e.target.value})} required/></label><label>Ward number<input value={address.ward} onChange={e=>setAddress({...address,ward:e.target.value})}/></label><label>Street address<input value={address.street} onChange={e=>setAddress({...address,street:e.target.value})} required/></label></div><h2>Payment Method</h2><div className="payment-options">{['COD','Khalti','eSewa'].map(p=><label key={p} className={payment===p?'selected':''}><input type="radio" name="payment" checked={payment===p} onChange={()=>setPayment(p)}/>    <b>{p==='COD'?'Cash on Delivery':p}</b><span>{p==='COD'?'Pay when delivered':'Not configured'}</span></label>)}</div></section>
      <aside className="order-summary"><h3>Order Summary</h3>{cart.map((i,n)=><div className="summary-item" key={n}><span>{i.product.name} × {i.qty}</span><b>{formatNpr(i.product.price*i.qty)}</b></div>)}<div><span>Subtotal</span><b>{formatNpr(subtotal)}</b></div><div><span>Delivery</span><b>{delivery?formatNpr(delivery):'FREE'}</b></div><div className="total"><span>Total</span><b>{formatNpr(subtotal+delivery)}</b></div>{error&&<p className="checkout-error">{error}</p>}<button onClick={place} disabled={busy}>{busy?'PROCESSING...':'PLACE ORDER'}</button></aside></div></main>
  );
}

function Login({ setPage, setAdmin, onLogin, hasPendingAction }) {
  const [mode,setMode]=useState('login');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const submit=async e=>{
    e.preventDefault();
    setError('');
    setBusy(true);
    const form = new FormData(e.currentTarget);
    try {
      if(mode==='register'&&form.get('password')!==form.get('confirm')) throw new Error('Passwords do not match');
      const payload = mode === 'register'
        ? await authApi.register({ name: form.get('name'), email: form.get('email'), phone: form.get('phone'), password: form.get('password') })
        : await authApi.login(form.get('email'), form.get('password'));
      localStorage.setItem('gwears-token', payload.token);
      localStorage.setItem('gwears-user', JSON.stringify(payload.user));
      onLogin(payload.user);
      if (payload.user.role === 'admin') setAdmin(true);
      else if (!hasPendingAction) setPage('home');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return <main className="auth-page"><form onSubmit={submit}>
    <div className="auth-tabs"><button type="button" className={mode==='login'?'active':''} onClick={()=>setMode('login')}>LOGIN</button><button type="button" className={mode==='register'?'active':''} onClick={()=>setMode('register')}>REGISTER</button></div>
    <h1>{mode==='login'?'Welcome Back':'Create Account'}</h1><p>{mode==='login'?'Sign in to manage your account and orders.':'Create an account to save addresses and track orders.'}</p>
    {mode==='register'&&<label>Full name<input name="name" required placeholder="Your full name"/></label>}
    <label>Email address<input name="email" type="email" required placeholder="you@example.com"/></label>
    {mode==='register'&&<label>Phone number<input name="phone" type="tel" required placeholder="+977 9800000000"/></label>}
    <label>Password<input name="password" type="password" required minLength="6" placeholder="••••••••"/></label>
    {mode==='register'&&<label>Confirm password<input name="confirm" type="password" required minLength="6" placeholder="••••••••"/></label>}
    {error&&<p className="auth-error">{error}</p>}
    <button type="submit" disabled={busy}>{busy?'PLEASE WAIT':mode==='login'?'LOGIN':'CREATE ACCOUNT'}</button>
  </form></main>;
}

function Contact() {
  const [sent,setSent]=useState(false);
  if(sent) return <main className="contact-page"><div className="contact-confirm"><Check/><h1>Message received</h1><p>Our Jhamsikhel team will contact you shortly.</p></div></main>;
  return <main className="contact-page"><div className="contact-info"><small>CUSTOMER CARE</small><h1>How can we help?</h1><p>Visit our store or send a message. We typically respond within one business day.</p><div><b>G-WEARS, Jhamsikhel</b><span>Lalitpur 44700, Nepal</span><span>+977 980-1234567</span><span>care@gwears.com</span></div></div><form onSubmit={e=>{e.preventDefault();setSent(true)}}><label>Name<input required/></label><label>Email<input type="email" required/></label><label>Message<textarea required/></label><button>SEND MESSAGE</button></form></main>;
}

function Orders({ setPage }) {
  const [rows,setRows]=useState([]);
  const [error,setError]=useState('');
  useEffect(()=>{
    if(!localStorage.getItem('gwears-token')) return;
    api('/api/orders/my-orders').then(apiOrders=>{
      setRows(apiOrders.map(order=>[order.id,new Date(order.createdAt).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}),order.items.map(item=>item.name).join(', '),formatNpr(order.totalAmount),order.orderStatus]));
    }).catch(err=>setError(err.message));
  },[]);
  return <main className="orders-page"><div className="section-head"><h1>My Orders</h1><button onClick={()=>setPage('shop')}>CONTINUE SHOPPING</button></div>{error&&<p className="auth-error">{error}</p>}{rows.length===0&&!error?<div className="empty-note">No orders yet.</div>:<div className="orders-table"><div className="tr th"><span>Order ID</span><span>Date</span><span>Items</span><span>Total</span><span>Status</span></div>{rows.map(r=><div className="tr" key={r[0]}>{r.map((v,i)=><span key={i} className={i===4?'status '+v.toLowerCase():''}>{v}</span>)}</div>)}</div>}</main>
}

function Admin({ setAdmin, setPage, user, setUser, setCatalog }) {
  const [tab,setTab]=useState('dashboard');
  const [modal,setModal]=useState(false);
  const [adminError,setAdminError]=useState('');
  const [editingProduct,setEditingProduct]=useState(null);
  const [imageData,setImageData]=useState('');
  const [saving,setSaving]=useState(false);
  const [processingImage,setProcessingImage]=useState(false);
  const returnToHome=()=>{
    setAdmin(false);
    setPage('home');
  };
  const openEditor=product=>{
    setEditingProduct(product);
    setImageData('');
    setProcessingImage(false);
    setAdminError('');
    setModal(true);
  };
  const exportReports=async()=>{
    setAdminError('');
    try{
      const [dashboard,reports]=await Promise.all([api('/api/admin/dashboard'),api('/api/admin/reports')]);
      const rows=[
        ['Metric','Value'],
        ['Total Revenue',dashboard.totalRevenue],
        ['Total Orders',dashboard.totalOrders],
        ['Total Products',dashboard.totalProducts],
        ['Total Customers',dashboard.totalCustomers],
        ['Pending Orders',dashboard.pendingOrders],
        ...Object.entries(reports.paymentMethods).map(([method,count])=>[`Orders paid with ${method}`,count]),
        ...Object.entries(reports.monthlyRevenue).map(([month,total])=>[`Revenue ${month}`,total]),
      ];
      const csv=rows.map(row=>row.map(value=>`"${String(value).replaceAll('"','""')}"`).join(',')).join('\r\n');
      const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
      const link=document.createElement('a');
      link.href=url;
      link.download='gwears-sales-report.csv';
      link.click();
      URL.revokeObjectURL(url);
    }catch(error){setAdminError(error.message)}
  };
  const saveAdminItem=async e=>{
    e.preventDefault();
    setAdminError('');
    const form=new FormData(e.currentTarget);
    setSaving(true);
    try{
      if(tab==='dashboard'||tab==='products'){
        if(!editingProduct&&!imageData)throw new Error('Choose a product photo before saving.');
        const payload={
          name:String(form.get('name')||'').trim(),
          description:String(form.get('description')||'').trim(),
          category:form.get('category'),
          gender:form.get('gender'),
          isNewArrival:form.get('isNewArrival')==='on',
          price:Number(form.get('price')),
          discountPrice:Number(form.get('discountPrice')),
          stock:Number(form.get('stock')),
          sizes:['S','M','L','XL','XXL'],
          colors:editingProduct?.colors?.length?editingProduct.colors:['Black'],
          featured:editingProduct?.featured||false,
          isActive:true,
        };
        if(imageData)payload.images=[imageData];
        const saved=await api(editingProduct?`/api/products/${encodeURIComponent(editingProduct.apiId||editingProduct.id)}`:'/api/products',{
          method:editingProduct?'PUT':'POST',
          body:JSON.stringify(payload),
        });
        const product=normalizeProduct(saved);
        setCatalog(current=>editingProduct
          ? current.map(item=>String(item.apiId||item.id)===String(product.apiId||product.id)?product:item)
          : [product,...current.filter(item=>String(item.apiId||item.id)!==String(product.apiId||product.id))]);
      }else if(tab==='categories'){
        await api('/api/categories',{method:'POST',body:JSON.stringify({name:String(form.get('name')||'').trim(),description:String(form.get('description')||'').trim()})});
      }
      setModal(false);
      setEditingProduct(null);
      setImageData('');
    }catch(err){setAdminError(err.message)}
    finally{setSaving(false)}
  };
  const nav=[['dashboard','Dashboard',LayoutDashboard],['products','Products',Package],['categories','Categories',Tags],['orders','Orders',ClipboardList],['customers','Customers',Users],['reports','Reports',BarChart3]];
  const itemLabel=tab==='dashboard'||tab==='products'?'PRODUCT':'CATEGORY';
  const previewImage=imageData||editingProduct?.images?.[0]||editingProduct?.image;
  return <>
    <div className="admin">
      <aside className="admin-sidebar">
        <div className="admin-brand"><button type="button" className="admin-brand-link" aria-label="G-WEARS storefront home" onClick={returnToHome}><b>G-WEARS</b></button><button type="button" aria-label="G-WEARS storefront home" onClick={returnToHome}><ArrowRight size={14}/></button></div>
        <small>ADMIN PORTAL</small>
        <nav>{nav.map(([id,label,Icon])=><button className={tab===id?'active':''} onClick={()=>setTab(id)} key={id}><Icon size={17}/>{label}</button>)}</nav>
        <div className="admin-user"><div>{user?.name?.split(' ').map(part=>part[0]).join('')}</div><p><b>{user?.name || 'Store Admin'}</b><span>Store Manager</span></p></div>
        <button className="logout" onClick={async()=>{try{await api('/api/auth/logout',{method:'POST'})}finally{localStorage.removeItem('gwears-token');localStorage.removeItem('gwears-user');setUser(null);setAdmin(false)}}}><LogOut size={15}/>LOGOUT</button>
      </aside>
      <main className="admin-main">
        <div className="admin-head">
          <div><small>STORE OPERATIONS</small><h1>{tab==='dashboard'?'Dashboard Overview':tab[0].toUpperCase()+tab.slice(1)}</h1></div>
          {tab==='dashboard'&&<span>{new Date().toLocaleDateString('en-US',{month:'short',year:'numeric'})}</span>}
          {(tab==='dashboard'||tab==='products'||tab==='categories')&&<button className="primary" onClick={()=>openEditor(null)}><Plus size={16}/>ADD {tab==='categories'?'CATEGORY':'PRODUCT'}</button>}
          {tab==='reports'&&<button className="primary" onClick={exportReports}>EXPORT CSV</button>}
        </div>
        {adminError&&<p className="auth-error">{adminError}</p>}
        {tab==='dashboard'?<Dashboard/>:<AdminTable tab={tab} onEdit={openEditor} setCatalog={setCatalog}/>}
      </main>
    </div>
    {modal&&<div className="admin-modal-backdrop" onClick={()=>setModal(false)}>
      <form className="admin-modal" onSubmit={saveAdminItem} onClick={e=>e.stopPropagation()}>
        <div className="modal-head"><h2>{editingProduct?'Edit':'Add'} {tab==='categories'?'Category':'Product'}</h2><button type="button" onClick={()=>setModal(false)}><X size={18}/></button></div>
        {tab==='categories'?<>
          <label>Name<input name="name" required placeholder="New collection"/></label>
          <label>Description<input name="description" placeholder="Collection description"/></label>
        </>:<>
          <label>Name<input name="name" required defaultValue={editingProduct?.name||''} placeholder="New G-WEARS piece"/></label>
          <label>Description<input name="description" defaultValue={editingProduct?.description||''} placeholder="Product description"/></label>
          <label>Category<select name="category" defaultValue={editingProduct?.category||'T-Shirts'}><option>T-Shirts</option><option>Hoodies</option><option>Jackets</option><option>Trousers</option></select></label>
          <label>Collection<select name="gender" defaultValue={editingProduct?.gender||'men'}><option value="men">Men</option><option value="women">Women</option><option value="unisex">Unisex</option></select></label>
          <label className="admin-checkbox"><input name="isNewArrival" type="checkbox" defaultChecked={editingProduct?.isNewArrival||false}/> New arrival</label>
          <div className="modal-grid">
            <label>Price<input name="price" type="number" min="0" step="1" required defaultValue={editingProduct?.price??2999}/></label>
            <label>Sale price<input name="discountPrice" type="number" min="0" step="1" required defaultValue={editingProduct?.discountPrice??editingProduct?.price??2999}/></label>
          </div>
          <label>Stock<input name="stock" type="number" min="0" step="1" required defaultValue={editingProduct?.stock??25}/></label>
          <label>Product photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required={!editingProduct} onChange={async event=>{
            const file=event.target.files?.[0];
            if(!file){setImageData('');return}
            setProcessingImage(true);
            try{setAdminError('');setImageData(await resizeProductImage(file))}
            catch(error){setImageData('');setAdminError(error.message)}
            finally{setProcessingImage(false)}
          }}/></label>
          {previewImage&&<img className="admin-product-preview" src={previewImage} alt="Product preview"/>}
        </>}
        {adminError&&<p className="auth-error">{adminError}</p>}
        <button className="primary" type="submit" disabled={saving||processingImage}>{saving?'SAVING...':processingImage?'PROCESSING PHOTO...':`${editingProduct?'SAVE':'ADD'} ${itemLabel}`}</button>
      </form>
    </div>}
  </>;
}

function Dashboard() {
  const products = useProducts();
  const [stats,setStats]=useState(null);
  const [orders,setOrders]=useState([]);
  const [reports,setReports]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    Promise.all([api('/api/admin/dashboard'),api('/api/orders'),api('/api/admin/reports')])
      .then(([dashboard,latestOrders,salesReports])=>{
        setStats(dashboard);
        setOrders(latestOrders.slice(0,4));
        setReports(salesReports);
      })
      .catch(err=>setError(err.message));
  },[]);
  const values=stats?[
    ['TOTAL REVENUE',formatNpr(stats.totalRevenue),'',ShoppingBag],
    ['TOTAL ORDERS',stats.totalOrders,'',ClipboardList],
    ['TOTAL PRODUCTS',stats.totalProducts,'',Package],
    ['TOTAL CUSTOMERS',stats.totalCustomers,'',Users],
    ['PENDING ORDERS',stats.pendingOrders,'',ClipboardList],
  ]:[];
  const monthEntries=Object.entries(reports?.monthlyRevenue||{}).slice(-6);
  const maxRevenue=Math.max(1,...monthEntries.map(([,value])=>value));
  const bestProducts=reports?.bestSellingProducts||[];
  return <>{error&&<p className="auth-error">{error}</p>}<div className="stat-grid">{values.map(([title,value,meta,Icon])=><div className="stat" key={title}><span>{title}<Icon size={14}/></span><b>{typeof value==='number'&&title==='TOTAL REVENUE'?formatNpr(value):value}</b><small>{meta}</small></div>)}</div><section className="chart"><div className="chart-head"><div><h2>Monthly Sales Revenue (NPR)</h2><p>Recorded revenue from completed orders</p></div><div><i/>MONTHLY TOTAL</div></div><div className="bars">{monthEntries.map(([month,value])=><div key={month}><b>{Math.round(value/1000)}k</b><span style={{height:`${Math.max(4,value/maxRevenue*190)}px`}}/><small>{month.slice(5)}</small></div>)}</div>{monthEntries.length===0&&<p className="empty-note">Sales totals will appear after orders are recorded.</p>}</section><div className="admin-bottom"><section><div className="table-head"><h2>Recent Orders</h2></div><div className="admin-table"><div className="atr ah"><span>ORDER ID</span><span>CUSTOMER</span><span>PAYMENT</span><span>AMOUNT</span><span>STATUS</span></div>{orders.filter(Boolean).map(order=>{const status=order.orderStatus||'Unknown';return <div className="atr" key={order.id||order.orderNumber}><span>{order.id||order.orderNumber||'—'}</span><span>{order.customerName||'Customer'}</span><span>{order.paymentMethod||'—'}</span><span>{formatNpr(order.totalAmount)}</span><span className={'pill '+String(status).toLowerCase()}>{String(status).toUpperCase()}</span></div>})}</div>{orders.length===0&&!error&&<p className="empty-note">No orders have been placed yet.</p>}</section><section className="bestsellers"><h2>Best-Selling Products</h2>{bestProducts.map(p=><div key={p.id}><p><b>{p.name}</b><span>{p.sold} sold · {formatNpr(p.revenue)}</span></p></div>)}{bestProducts.length===0&&<p className="empty-note">No product sales recorded yet.</p>}</section></div></>;
}

function AdminTable({tab,onEdit,setCatalog}) {
  const products = useProducts();
  const title=tab[0].toUpperCase()+tab.slice(1);
  const [rows,setRows]=useState([]);
  const [loadError,setLoadError]=useState('');
  const [reportData,setReportData]=useState(null);
  const [deletingProductId,setDeletingProductId]=useState('');
  useEffect(()=>{
    const endpoints={products:'/api/products',categories:'/api/categories',orders:'/api/orders',customers:'/api/admin/customers',reports:'/api/admin/reports'};
    if(!endpoints[tab]) return;
    let active=true;
    setLoadError('');
    setRows([]);
    api(endpoints[tab]).then(data=>{
      if(!active)return;
      if(tab==='reports') setReportData(data);
      else setRows(Array.isArray(data)?data.filter(Boolean):[]);
    }).catch(error=>{if(active)setLoadError(error.message)});
    return ()=>{active=false};
  },[tab,products]);
  const updateOrder=async(order,status)=>{
    try{
      const updated=await api(`/api/orders/${order.id}/status`,{method:'PUT',body:JSON.stringify({orderStatus:status})});
      setRows(current=>current.map(item=>item.id===updated.id?updated:item));
    }catch(error){setLoadError(error.message)}
  };
  const toggleCustomer=async customer=>{
    try{
      const updated=await api(`/api/admin/customers/${customer.id}/status`,{method:'PUT',body:JSON.stringify({active:!customer.active})});
      setRows(current=>current.map(item=>item.id===updated.id?updated:item));
    }catch(error){setLoadError(error.message)}
  };
  const deleteProduct=async product=>{
    const productId=String(product.apiId||product.id);
    if(!window.confirm(`Permanently delete "${product.name}" from the catalog?`))return;
    setLoadError('');
    setDeletingProductId(productId);
    try{
      await api(`/api/products/${encodeURIComponent(productId)}`,{method:'DELETE'});
      setRows(current=>current.filter(item=>String(item.apiId||item.id)!==productId));
      setCatalog(current=>current.filter(item=>String(item.apiId||item.id)!==productId));
    }catch(error){setLoadError(error.message)}
    finally{setDeletingProductId('')}
  };
  const displayRows=rows.filter(Boolean);
  return <section className="management"><div className="table-head"><h2>{title}</h2></div>
    {loadError&&<p className="auth-error">{loadError}</p>}
    {tab==='reports'?<div className="report-grid"><div><span>Monthly Revenue</span><b>{Object.keys(reportData?.monthlyRevenue||{}).length} months</b></div><div><span>Payment Methods</span><b>{Object.entries(reportData?.paymentMethods||{}).map(([method,count])=>`${method} ${count}`).join(' · ')||'No orders yet'}</b></div><div><span>Best Sellers</span><b>{reportData?.bestSellingProducts?.[0]?.name||'No sales yet'}</b></div></div>:<>
      <div className="admin-table"><div className="atr ah"><span>NAME / ID</span><span>DETAIL</span><span>STATUS</span><span>ACTION</span></div>
      {displayRows.map(row=>{
        const name=tab==='customers'?row.name:tab==='orders'?row.id:row.name;
        const detail=tab==='products'?`${row.category||'Uncategorized'} · ${formatNpr(row.discountPrice??row.price)} · Stock ${row.stock??0}`:tab==='orders'?formatNpr(row.totalAmount):tab==='customers'?row.email||row.phone:row.category||row.description||row.name;
        const status=tab==='orders'?(row.orderStatus||'Unknown'):row.active===false||row.isActive===false?'INACTIVE':'ACTIVE';
        const productImage=tab==='products'?(row.images?.[0]||row.image):'';
        return <div className="atr" key={row.id||name}><span className={tab==='products'?'admin-product-name':''}>{productImage&&<img src={productImage} alt=""/>}{name}</span><span>{detail}</span><span className={'pill '+String(status).toLowerCase()}>{status}</span><span>{tab==='orders'?<select className="status-select" value={row.orderStatus||'Pending'} onChange={e=>updateOrder(row,e.target.value)}><option>Pending</option><option>Confirmed</option><option>Processing</option><option>Shipped</option><option>Delivered</option><option>Cancelled</option></select>:tab==='customers'?<button onClick={()=>toggleCustomer(row)}>{row.active===false?'Activate':'Deactivate'}</button>:tab==='products'?<span className="product-actions"><button onClick={()=>onEdit(row)}>Edit</button><button className="delete-product" disabled={deletingProductId===String(row.apiId||row.id)} onClick={()=>deleteProduct(row)}>{deletingProductId===String(row.apiId||row.id)?'Deleting...':'Delete'}</button></span>:<span>—</span>}</span></div>;
      })}
      </div>
    </>}
  </section>
}

function Wishlist({ wishlist, onOpen, onAdd, onWish, setPage }) {
  const products = useProducts();
  const items=products.filter(product=>wishlist.includes(product.id));
  return <main className="catalog-page"><div className="catalog-top"><small>SAVED PIECES</small><h1>My Wishlist</h1><p>{items.length} {items.length===1?'item':'items'} saved</p></div>{items.length?<div className="catalog-grid">{items.map(product=><ProductCard key={product.id} product={product} onOpen={onOpen} onAdd={onAdd} wished onWish={onWish}/>)}</div>:<div className="empty"><Heart size={48}/><h2>No saved pieces yet</h2><button onClick={()=>setPage('shop')}>EXPLORE THE COLLECTION</button></div>}</main>;
}

function App() {
  const [page,setPage]=useState('home');
  const [catalog,setCatalog]=useState([]);
  const [catalogError,setCatalogError]=useState('');
  const [selected,setSelected]=useState(null);
  const [user,setUser]=useState(null);
  const [authReady,setAuthReady]=useState(()=>!localStorage.getItem('gwears-token'));
  const [accountReady,setAccountReady]=useState(false);
  const [accountError,setAccountError]=useState('');
  const [admin,setAdmin]=useState(false);
  const [wishlist,setWishlist]=useState([]);
  const [cart,setCart]=useState([]);
  const [pendingAction,setPendingAction]=useState(null);
  const clearSession=()=>{
    localStorage.removeItem('gwears-token');
    localStorage.removeItem('gwears-user');
    setUser(null);
    setAdmin(false);
    if(['cart','checkout','wishlist','orders'].includes(page)){
      setAccountError('Please log in to continue.');
      setPage('login');
    }
  };
  useEffect(()=>{
    api('/api/products').then(data=>setCatalog(data.map(normalizeProduct))).catch(error=>setCatalogError(error.message));
  },[]);
  useEffect(()=>{
    let active=true;
    if(!localStorage.getItem('gwears-token')) return ()=>{active=false};
    api('/api/auth/me').then(currentUser=>{
      if(!active)return;
      setUser(currentUser);
      setAdmin(currentUser.role==='admin');
      localStorage.setItem('gwears-user',JSON.stringify(currentUser));
    }).catch(error=>{
      if(!active)return;
      if(error.status===401) clearSession();
      else setAccountError(error.message);
    }).finally(()=>{
      if(active)setAuthReady(true);
    });
    return ()=>{active=false};
  },[]);
  useEffect(()=>{
    let active=true;
    if(!authReady)return ()=>{active=false};
    if(!user){setAccountReady(false);setCart([]);setWishlist([]);return ()=>{active=false}};
    setAccountReady(false);
    setAccountError('');
    Promise.all([api('/api/account/cart'),api('/api/account/wishlist')])
      .then(([savedCart,savedWishlist])=>{
        if(!active)return;
        if(savedCart.length)setCart(savedCart.map(item=>({...item,product:normalizeProduct(item.product)})));
        if(savedWishlist.length)setWishlist(savedWishlist.map(item=>normalizeProduct(item).id));
        setAccountReady(true);
      })
      .catch(error=>{
        if(!active)return;
        if(error.status===401){clearSession();return}
        setAccountError(error.message);
        setAccountReady(true);
      });
    return ()=>{active=false};
  },[user?.id,authReady]);
  useEffect(()=>{
    if(!user||!accountReady||!pendingAction)return;
    if(pendingAction.type==='add'||pendingAction.type==='buy'){
      setCart(current=>[...current,{product:pendingAction.product,size:pendingAction.size,qty:pendingAction.qty}]);
      if(pendingAction.type==='buy')setPage('checkout');
      else setPage(pendingAction.returnPage);
    }else if(pendingAction.type==='wishlist'){
      setWishlist(current=>current.includes(pendingAction.product.id)?current:[...current,pendingAction.product.id]);
      setPage(pendingAction.returnPage);
    }else if(pendingAction.type==='navigate'){
      setPage(pendingAction.target);
    }
    setAccountError('');
    setPendingAction(null);
    window.scrollTo(0,0);
  },[user?.id,accountReady,pendingAction]);
  useEffect(() => localStorage.setItem('gwears-cart', JSON.stringify(cart)), [cart]);
  useEffect(() => localStorage.setItem('gwears-wishlist', JSON.stringify(wishlist)), [wishlist]);
  useEffect(()=>{
    if(!user||!accountReady||!localStorage.getItem('gwears-token'))return;
    const timer=setTimeout(()=>{
      const items=cart.map(item=>({productId:item.product.apiId||item.product.id,quantity:item.qty,size:item.size,color:item.color||item.product.color}));
      const productIds=wishlist.map(id=>catalog.find(product=>product.id===id)?.apiId||(typeof id==='number'?`p${id}`:id));
      Promise.all([
        api('/api/account/cart',{method:'PUT',body:JSON.stringify({items})}),
        api('/api/account/wishlist',{method:'PUT',body:JSON.stringify({productIds})}),
      ]).then(()=>setAccountError('')).catch(error=>{
        if(error.status===401) clearSession();
        else setAccountError(error.message);
      });
    },350);
    return ()=>clearTimeout(timer);
  },[cart,wishlist,user?.id,accountReady,catalog]);
  const requestLogin=action=>{
    setPendingAction({...action,returnPage:page});
    setAccountError('Please log in or create an account to continue.');
    setPage('login');
    window.scrollTo(0,0);
  };
  const toggleWish=product=>{
    if(!user){
      requestLogin({type:'wishlist',product});
      return;
    }
    if(!accountReady){
      setPendingAction({type:'wishlist',product,returnPage:page});
      return;
    }
    setWishlist(current=>current.includes(product.id)?current.filter(id=>id!==product.id):[...current,product.id]);
  };
  const add=(product,size='M',qty=1)=>{
    if(!user){
      requestLogin({type:'add',product,size,qty});
      return false;
    }
    if(Number.isFinite(product.stock)&&qty>product.stock){
      setAccountError(`Only ${product.stock} of this product are available.`);
      return false;
    }
    const productId=String(product.apiId||product.id);
    const alreadyInCart=cart.filter(item=>String(item.product.apiId||item.product.id)===productId&&item.size===size).reduce((total,item)=>total+item.qty,0);
    if(Number.isFinite(product.stock)&&alreadyInCart+qty>product.stock){
      setAccountError(`Only ${product.stock} of this product are available.`);
      return false;
    }
    if(!accountReady){
      setPendingAction({type:'add',product,size,qty,returnPage:page});
      return false;
    }
    setAccountError('');
    setCart(prev=>{
      const index=prev.findIndex(item=>String(item.product.apiId||item.product.id)===productId&&item.size===size);
      if(index<0)return [...prev,{product,size,qty}];
      return prev.map((item,itemIndex)=>itemIndex===index?{...item,qty:item.qty+qty}:item);
    });
    return true;
  };
  const buyNow=(product,size,qty)=>{
    if(!user){
      requestLogin({type:'buy',product,size,qty});
      return;
    }
    if(!accountReady){
      setPendingAction({type:'buy',product,size,qty,returnPage:page});
      return;
    }
    setCart(prev=>[...prev,{product,size,qty}]);
    setPage('checkout');
    window.scrollTo(0,0);
  };
  const open=p=>{setSelected(p);setPage('detail');window.scrollTo(0,0)};
  const go=p=>{
    if(['cart','checkout','wishlist','orders'].includes(p)&&!user){
      requestLogin({type:'navigate',target:p});
      return;
    }
    if(!user&&pendingAction&&p!=='login')setPendingAction(null);
    setAccountError('');
    setPage(p);
    window.scrollTo(0,0);
  };
  return <ProductContext.Provider value={{products:catalog,setProducts:setCatalog}}>
  {admin?<Admin setAdmin={setAdmin} setPage={go} user={user} setUser={setUser} setCatalog={setCatalog}/>:<>
  <Header page={page} setPage={go} setPageWishlist={go} cartCount={user?cart.reduce((n,i)=>n+i.qty,0):0} wishlistCount={user?wishlist.length:0} user={user} setUser={setUser}/>
  {catalogError&&<p className="catalog-error">Could not load products from the store database: {catalogError}</p>}
  {accountError&&<p className="catalog-error">{accountError}</p>}
  {page==='home'&&<Home setPage={go} onOpen={open} onAdd={add} wishlist={wishlist} onWish={toggleWish}/>}
  {page==='shop'&&<Shop onOpen={open} onAdd={add} wishlist={wishlist} onWish={toggleWish}/>}
  {page==='men'&&<Shop collection="men" onOpen={open} onAdd={add} wishlist={wishlist} onWish={toggleWish}/>}
  {page==='women'&&<Shop collection="women" onOpen={open} onAdd={add} wishlist={wishlist} onWish={toggleWish}/>}
  {page==='new-arrivals'&&<Shop collection="new-arrivals" onOpen={open} onAdd={add} wishlist={wishlist} onWish={toggleWish}/>}
  {page==='detail'&&selected&&<ProductDetails product={selected} onAdd={add} onBuy={buyNow}/>}
  {page==='cart'&&<Cart cart={cart} setCart={setCart} setPage={go}/>}
  {page==='checkout'&&<Checkout cart={cart} setCart={setCart} setPage={go} user={user}/>}
  {page==='login'&&<Login setPage={go} setAdmin={setAdmin} onLogin={setUser} hasPendingAction={Boolean(pendingAction)}/>}
  {page==='contact'&&<Contact/>}
  {page==='orders'&&<Orders setPage={go}/>}
  {page==='wishlist'&&<Wishlist wishlist={wishlist} onOpen={open} onAdd={add} onWish={toggleWish} setPage={go}/>}
  <Footer setPage={go}/></>}
  </ProductContext.Provider>;
}

const rootElement=document.getElementById('root');
if(!rootElement)throw new Error('The application root element was not found.');
const root=import.meta.hot?.data.root||createRoot(rootElement);
if(import.meta.hot)import.meta.hot.dispose(data=>{data.root=root});
root.render(<App/>);
