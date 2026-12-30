import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import catalog from '../data/catalog.json' with { type: 'json' };
import { Category, Product, User } from '../src/models.js';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const adminEmail = 'sthayogesh2062@gmail.com';
const adminName = 'Yogesh Shrestha';

async function seedCatalog() {
  for (const category of catalog.categories) {
    await Category.updateOne(
      { code: category.code },
      { $setOnInsert: category },
      { upsert: true },
    );
  }

  const categories = await Category.find({
    code: { $in: catalog.categories.map(category => category.code) },
  });
  const categoriesByCode = new Map(categories.map(category => [category.code, category]));

  for (const product of catalog.products) {
    const category = categoriesByCode.get(product.category);
    if (!category) throw new Error(`Unknown category "${product.category}" in catalog data`);
    await Product.updateOne(
      { code: product.code },
      {
        $setOnInsert: {
          ...product,
          category: category._id,
          isActive: true,
        },
      },
      { upsert: true },
    );
    await Product.updateOne(
      { code: product.code, gender: { $exists: false } },
      { $set: { gender: product.gender } },
    );
    await Product.updateOne(
      { code: product.code, isNewArrival: { $exists: false } },
      { $set: { isNewArrival: product.isNewArrival } },
    );
  }
}

async function seedAdmin() {
  const existingUser = await User.findOne({ email: adminEmail });
  if (existingUser) {
    if (existingUser.role !== 'admin') {
      throw new Error(`The configured admin email already belongs to a non-admin account: ${adminEmail}`);
    }
    return false;
  }

  const password = process.env.ADMIN_INITIAL_PASSWORD;
  if (!password || password.length < 14) {
    throw new Error('Set ADMIN_INITIAL_PASSWORD to a unique password of at least 14 characters before seeding');
  }

  await User.create({
    name: adminName,
    email: adminEmail,
    phone: process.env.ADMIN_PHONE || '',
    password: await bcrypt.hash(password, 12),
    role: 'admin',
    active: true,
  });
  return true;
}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI must be set in the root .env file');
  await mongoose.connect(process.env.MONGODB_URI);
  const adminCreated = await seedAdmin();
  await seedCatalog();
  console.log(`Seed complete: ${catalog.categories.length} categories, ${catalog.products.length} starter products; admin ${adminCreated ? 'created' : 'already exists'}.`);
}

main()
  .catch(error => {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
