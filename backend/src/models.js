import mongoose from 'mongoose';

const { Schema } = mongoose;

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  phone: { type: String, default: '', trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer', required: true },
  active: { type: Boolean, default: true },
  tokenVersion: { type: Number, default: 0 },
  address: {
    province: String,
    district: String,
    municipality: String,
    ward: String,
    street: String,
  },
  cart: [{
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1 },
    size: { type: String, required: true },
    color: { type: String, required: true },
  }],
  wishlist: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
}, { timestamps: true });

const categorySchema = new Schema({
  code: { type: String, unique: true, sparse: true, index: true },
  name: { type: String, required: true, trim: true, unique: true },
  description: { type: String, default: '' },
  image: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

const productSchema = new Schema({
  code: { type: String, unique: true, sparse: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, default: '' },
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  price: { type: Number, required: true, min: 0 },
  discountPrice: { type: Number, required: true, min: 0 },
  images: [{ type: String }],
  sizes: [{ type: String }],
  colors: [{ type: String }],
  gender: { type: String, enum: ['men', 'women', 'unisex'], default: 'unisex', required: true },
  stock: { type: Number, default: 0, min: 0 },
  featured: { type: Boolean, default: false },
  isNewArrival: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

const orderSchema = new Schema({
  orderNumber: { type: String, unique: true, required: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  items: [{
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    size: String,
    color: String,
  }],
  shippingAddress: {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    province: String,
    district: { type: String, required: true },
    municipality: { type: String, required: true },
    ward: String,
    street: { type: String, required: true },
  },
  subtotal: { type: Number, required: true, min: 0 },
  deliveryCharge: { type: Number, required: true, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  paymentMethod: { type: String, enum: ['COD', 'Khalti', 'eSewa'], required: true },
  paymentStatus: { type: String, enum: ['Pending', 'Initiated', 'Paid', 'Failed'], default: 'Pending' },
  orderStatus: { type: String, enum: ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'], default: 'Pending' },
  idempotencyKey: { type: String },
}, { timestamps: true });
orderSchema.index({ user: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

const paymentSchema = new Schema({
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  provider: { type: String, enum: ['Khalti', 'eSewa'], required: true },
  transactionId: { type: String, required: true, unique: true },
  amount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['Pending', 'Success', 'Failed'], default: 'Pending' },
}, { timestamps: true });

const newsletterSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
}, { timestamps: true });

export const User = mongoose.model('User', userSchema);
export const Category = mongoose.model('Category', categorySchema);
export const Product = mongoose.model('Product', productSchema);
export const Order = mongoose.model('Order', orderSchema);
export const Payment = mongoose.model('Payment', paymentSchema);
export const NewsletterSubscriber = mongoose.model('NewsletterSubscriber', newsletterSchema);
