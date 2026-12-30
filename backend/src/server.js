import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  Category,
  NewsletterSubscriber,
  Order,
  Payment,
  Product,
  User,
} from './models.js';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const app = express();
const PORT = Number(process.env.PORT || 5000);
const JWT_SECRET = process.env.JWT_SECRET;
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) throw new Error('MONGODB_URI must be set in the environment');
if (!JWT_SECRET || JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be set and at least 32 characters long');

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '5mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

const publicUser = user => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  active: user.active,
});

const publicCategory = category => ({
  id: category.code || String(category._id),
  code: category.code,
  name: category.name,
  description: category.description,
  image: category.image,
  isActive: category.isActive,
});

const publicProduct = product => ({
  id: product.code || String(product._id),
  apiId: product.code || String(product._id),
  name: product.name,
  description: product.description,
  category: product.category?.name || product.category,
  categoryId: product.category?.code || String(product.category?._id || product.category),
  price: product.price,
  discountPrice: product.discountPrice,
  sizes: product.sizes,
  colors: product.colors,
  gender: product.gender,
  stock: product.stock,
  featured: product.featured,
  isNewArrival: product.isNewArrival,
  isActive: product.isActive,
  images: product.images,
  createdAt: product.createdAt,
});

const publicOrder = order => ({
  id: order.orderNumber,
  user: String(order.user?._id || order.user),
  customerName: order.user?.name,
  items: (order.items || []).map(item => ({
    product: String(item.product),
    name: item.name,
    price: item.price,
    quantity: item.quantity,
    size: item.size,
    color: item.color,
  })),
  shippingAddress: order.shippingAddress,
  subtotal: order.subtotal,
  deliveryCharge: order.deliveryCharge,
  totalAmount: order.totalAmount,
  paymentMethod: order.paymentMethod,
  paymentStatus: order.paymentStatus,
  orderStatus: order.orderStatus,
  createdAt: order.createdAt,
});

const isValidImageSource = value => typeof value === 'string'
  && value.length <= 4_000_000
  && (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
    || /^https?:\/\//i.test(value)
    || value.startsWith('/'));

const hasValidImages = images => Array.isArray(images)
  && images.length <= 4
  && images.every(isValidImageSource);

const userFromToken = async (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/, '');
  if (!token) return res.status(401).json({ message: 'Authentication required' });
  try {
    const payload = jwt.verify(token, JWT_SECRET, { issuer: 'gwears-api', audience: 'gwears-web' });
    const user = await User.findById(payload.sub).select('+tokenVersion');
    if (!user || !user.active || user.tokenVersion !== payload.ver) {
      return res.status(401).json({ message: 'Session is invalid or expired' });
    }
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    next(error);
  }
};

const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Admin access required' });
  next();
};

const createToken = user => jwt.sign(
  { sub: String(user._id), ver: user.tokenVersion },
  JWT_SECRET,
  { expiresIn: '2h', issuer: 'gwears-api', audience: 'gwears-web' },
);

async function findProduct(id) {
  if (mongoose.isValidObjectId(id)) {
    const byId = await Product.findById(id).populate('category');
    if (byId) return byId;
  }
  return Product.findOne({ code: id }).populate('category');
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'G-WEARS API', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));

app.post('/api/newsletter', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address' });
  try {
    await NewsletterSubscriber.create({ email });
    res.status(201).json({ message: 'Subscribed successfully' });
  } catch (error) {
    if (error.code === 11000) return res.status(200).json({ message: 'Already subscribed' });
    throw error;
  }
});

app.post('/api/auth/register', authLimiter, async (req, res) => {
  const { name, email, phone, password } = req.body;
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!name || !phone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ message: 'Provide a name, valid email, phone number, and password with at least 8 characters' });
  }
  try {
    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      password: await bcrypt.hash(password, 12),
      role: 'customer',
      active: true,
    });
    res.status(201).json({ token: createToken(user), user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Email already registered' });
    throw error;
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const user = await User.findOne({ email }).select('+password +tokenVersion');
  if (!user || !user.active || !(await bcrypt.compare(String(req.body.password || ''), user.password))) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }
  res.json({ token: createToken(user), user: publicUser(user) });
});

app.get('/api/auth/me', userFromToken, (req, res) => res.json(publicUser(req.user)));
app.post('/api/auth/logout', userFromToken, async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  res.json({ message: 'Logged out successfully' });
});

app.get('/api/account/cart', userFromToken, async (req, res) => {
  const user = await User.findById(req.user._id).populate({ path: 'cart.product', populate: { path: 'category' } });
  res.json((user?.cart || []).filter(item => item.product?.isActive).map(item => ({
    product: publicProduct(item.product),
    size: item.size,
    color: item.color,
    qty: item.quantity,
  })));
});

app.put('/api/account/cart', userFromToken, async (req, res) => {
  if (!Array.isArray(req.body.items) || req.body.items.length > 50) return res.status(400).json({ message: 'Cart must contain no more than 50 items' });
  const cart = [];
  for (const item of req.body.items) {
    const product = await findProduct(item.productId);
    const quantity = Number(item.quantity);
    if (!product || !product.isActive) return res.status(400).json({ message: 'One or more cart products are unavailable' });
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > product.stock) return res.status(409).json({ message: `Invalid quantity for ${product.name}` });
    if (!product.sizes.includes(item.size) || !product.colors.includes(item.color)) return res.status(400).json({ message: `Choose a valid size and color for ${product.name}` });
    cart.push({ product: product._id, quantity, size: item.size, color: item.color });
  }
  await User.updateOne({ _id: req.user._id }, { $set: { cart } });
  res.json({ saved: true, itemCount: cart.reduce((total, item) => total + item.quantity, 0) });
});

app.get('/api/account/wishlist', userFromToken, async (req, res) => {
  const user = await User.findById(req.user._id).populate({ path: 'wishlist', populate: { path: 'category' } });
  res.json((user?.wishlist || []).filter(product => product?.isActive).map(publicProduct));
});

app.put('/api/account/wishlist', userFromToken, async (req, res) => {
  const productIds = req.body.productIds;
  if (!Array.isArray(productIds) || productIds.length > 100) return res.status(400).json({ message: 'Wishlist must contain no more than 100 products' });
  const productRecords = [];
  for (const id of [...new Set(productIds.map(String))]) {
    const product = await findProduct(id);
    if (product?.isActive) productRecords.push(product._id);
  }
  await User.updateOne({ _id: req.user._id }, { $set: { wishlist: productRecords } });
  res.json({ saved: true, itemCount: productRecords.length });
});

app.get('/api/categories', async (_req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ name: 1 });
  res.json(categories.map(publicCategory));
});

app.post('/api/categories', userFromToken, adminOnly, async (req, res) => {
  if (!String(req.body.name || '').trim()) return res.status(400).json({ message: 'Category name is required' });
  try {
    const category = await Category.create({ name: String(req.body.name).trim(), description: req.body.description || '', image: req.body.image || '' });
    res.status(201).json(publicCategory(category));
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Category already exists' });
    throw error;
  }
});

app.put('/api/categories/:id', userFromToken, adminOnly, async (req, res) => {
  const filter = mongoose.isValidObjectId(req.params.id) ? { _id: req.params.id } : { code: req.params.id };
  const category = await Category.findOneAndUpdate(filter, req.body, { new: true, runValidators: true });
  if (!category) return res.status(404).json({ message: 'Category not found' });
  res.json(publicCategory(category));
});

app.delete('/api/categories/:id', userFromToken, adminOnly, async (req, res) => {
  const filter = mongoose.isValidObjectId(req.params.id) ? { _id: req.params.id } : { code: req.params.id };
  const category = await Category.findOne(filter);
  if (!category) return res.status(404).json({ message: 'Category not found' });
  if (await Product.exists({ category: category._id })) return res.status(409).json({ message: 'Move or remove products in this category before deleting it' });
  await category.deleteOne();
  res.status(204).send();
});

app.get('/api/products/featured', async (_req, res) => {
  const products = await Product.find({ isActive: true, featured: true }).populate('category').sort({ createdAt: -1 });
  res.json(products.map(publicProduct));
});

app.get('/api/products', async (req, res) => {
  const filter = { isActive: true };
  if (req.query.category) {
    const category = await Category.findOne({ $or: [{ code: req.query.category }, { name: req.query.category }] });
    if (!category) return res.json([]);
    filter.category = category._id;
  }
  if (req.query.gender) {
    const gender = String(req.query.gender);
    if (!['men', 'women', 'unisex'].includes(gender)) return res.status(400).json({ message: 'Invalid product gender filter' });
    filter.gender = gender;
  }
  if (req.query.newArrival === 'true') filter.isNewArrival = true;
  if (req.query.search) filter.name = { $regex: String(req.query.search).slice(0, 80), $options: 'i' };
  if (req.query.inStock === 'true') filter.stock = { $gt: 0 };
  let query = Product.find(filter).populate('category');
  if (req.query.sort === 'price-asc') query = query.sort({ discountPrice: 1 });
  else if (req.query.sort === 'price-desc') query = query.sort({ discountPrice: -1 });
  else query = query.sort({ createdAt: -1 });
  res.json((await query).map(publicProduct));
});

app.get('/api/products/:id', async (req, res) => {
  const product = await findProduct(req.params.id);
  if (!product || !product.isActive) return res.status(404).json({ message: 'Product not found' });
  res.json(publicProduct(product));
});

app.post('/api/products', userFromToken, adminOnly, async (req, res) => {
  const { name, category, price, discountPrice, stock } = req.body;
  if (!String(name || '').trim() || !category || !Number.isFinite(Number(price)) || Number(price) < 0
    || !Number.isFinite(Number(discountPrice ?? price)) || Number(discountPrice ?? price) < 0
    || !Number.isInteger(Number(stock)) || Number(stock) < 0) {
    return res.status(400).json({ message: 'Provide a name, category, non-negative price, and whole-number stock' });
  }
  if (req.body.images !== undefined && !hasValidImages(req.body.images)) {
    return res.status(400).json({ message: 'Product images must be valid image URLs or supported image data, with no more than four images' });
  }
  const categoryRecord = await Category.findOne({ $or: [{ code: category }, { name: category }] });
  if (!categoryRecord) return res.status(400).json({ message: 'Choose an existing category' });
  const product = await Product.create({
    name: String(name).trim(),
    description: req.body.description || '',
    category: categoryRecord._id,
    price: Number(price),
    discountPrice: Number(discountPrice ?? price),
    stock: Number(stock),
    sizes: Array.isArray(req.body.sizes) ? req.body.sizes : [],
    colors: Array.isArray(req.body.colors) ? req.body.colors : [],
    gender: req.body.gender || 'unisex',
    images: Array.isArray(req.body.images) ? req.body.images : [],
    featured: Boolean(req.body.featured),
    isNewArrival: req.body.isNewArrival === true,
    isActive: true,
  });
  await product.populate('category');
  res.status(201).json(publicProduct(product));
});

app.put('/api/products/:id', userFromToken, adminOnly, async (req, res) => {
  const filter = mongoose.isValidObjectId(req.params.id) ? { _id: req.params.id } : { code: req.params.id };
  const updates = { ...req.body };
  if (updates.images !== undefined && !hasValidImages(updates.images)) {
    return res.status(400).json({ message: 'Product images must be valid image URLs or supported image data, with no more than four images' });
  }
  if (updates.category) {
    const category = await Category.findOne({ $or: [{ code: updates.category }, { name: updates.category }] });
    if (!category) return res.status(400).json({ message: 'Choose an existing category' });
    updates.category = category._id;
  }
  delete updates._id;
  delete updates.code;
  const product = await Product.findOneAndUpdate(filter, updates, { new: true, runValidators: true }).populate('category');
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json(publicProduct(product));
});

app.delete('/api/products/:id', userFromToken, adminOnly, async (req, res) => {
  const filter = mongoose.isValidObjectId(req.params.id) ? { _id: req.params.id } : { code: req.params.id };
  const product = await Product.findOneAndDelete(filter);
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.status(204).send();
});

app.post('/api/orders', userFromToken, async (req, res) => {
  const { items, shippingAddress, paymentMethod = 'COD' } = req.body;
  const idempotencyKey = String(req.headers['x-idempotency-key'] || '').slice(0, 120);
  if (idempotencyKey) {
    const existing = await Order.findOne({ user: req.user._id, idempotencyKey });
    if (existing) return res.status(200).json(publicOrder(existing));
  }
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) return res.status(400).json({ message: 'Cart must contain between 1 and 50 items' });
  if (!['COD', 'Khalti', 'eSewa'].includes(paymentMethod)) return res.status(400).json({ message: 'Unsupported payment method' });
  if (paymentMethod !== 'COD') return res.status(503).json({ message: `${paymentMethod} verification is not configured; choose Cash on Delivery` });
  if (!shippingAddress?.name || !shippingAddress?.phone || !shippingAddress?.district || !shippingAddress?.municipality || !shippingAddress?.street) {
    return res.status(400).json({ message: 'Complete all required delivery address fields' });
  }

  const session = await mongoose.startSession();
  let createdOrder;
  try {
    await session.withTransaction(async () => {
      const verifiedItems = [];
      for (const item of items) {
        const product = await findProduct(item.productId);
        const quantity = Number(item.quantity);
        if (!product || !product.isActive) throw Object.assign(new Error('One or more products are unavailable'), { status: 400 });
        if (!Number.isInteger(quantity) || quantity < 1) throw Object.assign(new Error('Product quantities must be positive whole numbers'), { status: 400 });
        if (!product.sizes.includes(item.size) || !product.colors.includes(item.color)) throw Object.assign(new Error(`Choose a valid size and color for ${product.name}`), { status: 400 });
        const inventoryUpdate = await Product.updateOne({ _id: product._id, stock: { $gte: quantity } }, { $inc: { stock: -quantity } }, { session });
        if (inventoryUpdate.modifiedCount !== 1) throw Object.assign(new Error(`Insufficient stock for ${product.name}`), { status: 409 });
        verifiedItems.push({
          product: product._id,
          name: product.name,
          price: product.discountPrice,
          quantity,
          size: item.size,
          color: item.color,
        });
      }

      const subtotal = verifiedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
      const deliveryCharge = subtotal >= 5000 ? 0 : 100;
      const [order] = await Order.create([{
        orderNumber: `GW-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`,
        user: req.user._id,
        items: verifiedItems,
        shippingAddress,
        subtotal,
        deliveryCharge,
        totalAmount: subtotal + deliveryCharge,
        paymentMethod,
        paymentStatus: paymentMethod === 'COD' ? 'Pending' : 'Initiated',
        orderStatus: 'Pending',
        idempotencyKey: idempotencyKey || undefined,
      }], { session });
      createdOrder = order;
    });
  } finally {
    await session.endSession();
  }
  res.status(201).json(publicOrder(createdOrder));
});

app.get('/api/orders/my-orders', userFromToken, async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json(orders.map(publicOrder));
});

app.get('/api/orders/:id', userFromToken, async (req, res) => {
  const order = await Order.findOne({ orderNumber: req.params.id });
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (req.user.role !== 'admin' && !order.user.equals(req.user._id)) return res.status(403).json({ message: 'Access denied' });
  res.json(publicOrder(order));
});

app.get('/api/orders', userFromToken, adminOnly, async (_req, res) => {
  const orders = await Order.find().populate('user', 'name').sort({ createdAt: -1 }).limit(100);
  res.json(orders.map(publicOrder));
});

app.put('/api/orders/:id/status', userFromToken, adminOnly, async (req, res) => {
  const validStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  if (!validStatuses.includes(req.body.orderStatus)) return res.status(400).json({ message: 'Invalid order status' });
  const order = await Order.findOneAndUpdate({ orderNumber: req.params.id }, { orderStatus: req.body.orderStatus }, { new: true, runValidators: true });
  if (!order) return res.status(404).json({ message: 'Order not found' });
  res.json(publicOrder(order));
});

app.post('/api/payments/initiate', userFromToken, async (req, res) => {
  const order = await Order.findOne({ orderNumber: req.body.orderId, user: req.user._id });
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (!['Khalti', 'eSewa'].includes(req.body.provider) || order.paymentMethod !== req.body.provider) {
    return res.status(400).json({ message: 'Payment provider does not match the order' });
  }
  return res.status(503).json({ message: `${req.body.provider} merchant verification is not configured; order remains unpaid` });
});

app.post('/api/payments/verify', userFromToken, (_req, res) => {
  res.status(503).json({ message: 'Payment verification requires the configured provider callback; client-reported success is not accepted' });
});

app.get('/api/payments/:orderId', userFromToken, async (req, res) => {
  const order = await Order.findOne({ orderNumber: req.params.orderId });
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (req.user.role !== 'admin' && !order.user.equals(req.user._id)) return res.status(403).json({ message: 'Access denied' });
  const payments = await Payment.find({ order: order._id });
  res.json(payments);
});

app.get('/api/admin/dashboard', userFromToken, adminOnly, async (_req, res) => {
  const [revenue, totalOrders, totalProducts, totalCustomers, pendingOrders] = await Promise.all([
    Order.aggregate([{ $match: { paymentMethod: 'COD', orderStatus: { $ne: 'Cancelled' } } }, { $group: { _id: null, total: { $sum: '$totalAmount' } } }]),
    Order.countDocuments(),
    Product.countDocuments({ isActive: true }),
    User.countDocuments({ role: 'customer', active: true }),
    Order.countDocuments({ orderStatus: 'Pending' }),
  ]);
  res.json({ totalRevenue: revenue[0]?.total || 0, totalOrders, totalProducts, totalCustomers, pendingOrders });
});

app.get('/api/admin/customers', userFromToken, adminOnly, async (_req, res) => {
  const users = await User.find({ role: 'customer' }).sort({ createdAt: -1 });
  res.json(users.map(publicUser));
});

app.put('/api/admin/customers/:id/status', userFromToken, adminOnly, async (req, res) => {
  const user = await User.findOneAndUpdate(
    { _id: req.params.id, role: 'customer' },
    { active: Boolean(req.body.active), $inc: { tokenVersion: 1 } },
    { new: true },
  );
  if (!user) return res.status(404).json({ message: 'Customer not found' });
  res.json(publicUser(user));
});

app.get('/api/admin/reports', userFromToken, adminOnly, async (_req, res) => {
  const [monthlyRevenue, paymentMethods, bestSellingProducts] = await Promise.all([
    Order.aggregate([
      { $match: { orderStatus: { $ne: 'Cancelled' } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, total: { $sum: '$totalAmount' } } },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([{ $group: { _id: '$paymentMethod', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $first: '$items.name' }, sold: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
      { $sort: { sold: -1 } },
      { $limit: 10 },
    ]),
  ]);
  res.json({
    monthlyRevenue: Object.fromEntries(monthlyRevenue.map(row => [row._id, row.total])),
    paymentMethods: Object.fromEntries(paymentMethods.map(row => [row._id, row.count])),
    bestSellingProducts: bestSellingProducts.map(row => ({ id: String(row._id), name: row.name, sold: row.sold, revenue: row.revenue })),
  });
});

app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.name === 'ValidationError') return res.status(400).json({ message: 'Invalid data', details: Object.values(error.errors).map(item => item.message) });
  if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid identifier' });
  res.status(error.status || 500).json({ message: error.status ? error.message : 'Internal server error' });
});

await mongoose.connect(MONGODB_URI);
app.listen(PORT, () => console.log(`G-WEARS API listening on http://localhost:${PORT}`));
