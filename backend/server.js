/**
 * VoiceShop Backend - Express REST API
 * Database: MongoDB
 * Port: 3001
 */
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

const app = express();
const PORT = process.env.PORT || 3001;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const MONGODB_DB = process.env.MONGODB_DB || 'voiceshop';
const SEED_DIR = path.join(__dirname, 'db');

let mongoClient;
let db;
let categories;
let products;
let orders;
let counters;

app.use(cors());
app.use(express.json());

function stripMongoId(doc) {
  if (!doc) return doc;
  const { _id, ...rest } = doc;
  return rest;
}

function stripMongoIds(docs) {
  return docs.map(stripMongoId);
}

function readSeedFile(name) {
  const file = path.join(SEED_DIR, name + '.json');
  if (!fs.existsSync(file)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn(`Could not read seed file ${file}: ${err.message}`);
    return [];
  }
}

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function nextId(collectionName) {
  const result = await counters.findOneAndUpdate(
    { _id: collectionName },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' }
  );
  const doc = result && (result.value || result);
  return doc.seq;
}

async function syncCounter(collectionName, collection) {
  const [last] = await collection.find({}, { projection: { id: 1 } }).sort({ id: -1 }).limit(1).toArray();
  await counters.updateOne(
    { _id: collectionName },
    { $max: { seq: last?.id || 0 } },
    { upsert: true }
  );
}

async function seedCollection(collectionName, collection) {
  const existing = await collection.estimatedDocumentCount();
  if (existing > 0) return;

  const seed = readSeedFile(collectionName);
  if (!seed.length) return;

  await collection.insertMany(seed, { ordered: false });
  console.log(`Seeded ${seed.length} ${collectionName}`);
}

async function connectMongo() {
  mongoClient = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await mongoClient.connect();

  db = mongoClient.db(MONGODB_DB);
  categories = db.collection('categories');
  products = db.collection('products');
  orders = db.collection('orders');
  counters = db.collection('counters');

  await Promise.all([
    categories.createIndex({ id: 1 }, { unique: true }),
    categories.createIndex({ slug: 1 }, { unique: true }),
    products.createIndex({ id: 1 }, { unique: true }),
    products.createIndex({ catSlug: 1 }),
    products.createIndex({ name: 'text', desc: 'text', tags: 'text' }),
    orders.createIndex({ id: 1 }, { unique: true }),
    orders.createIndex({ createdAt: -1 }),
  ]);

  await seedCollection('categories', categories);
  await seedCollection('products', products);
  await seedCollection('orders', orders);

  await Promise.all([
    syncCounter('categories', categories),
    syncCounter('products', products),
  ]);
}

function handleError(res, err) {
  console.error(err);
  res.status(500).json({ error: 'Server error' });
}

// CATEGORIES
app.get('/api/categories', async (req, res) => {
  try {
    const [cats, productCounts] = await Promise.all([
      categories.find({}, { projection: { _id: 0 } }).sort({ id: 1 }).toArray(),
      products.aggregate([
        { $group: { _id: '$catSlug', count: { $sum: 1 } } },
      ]).toArray(),
    ]);

    const counts = new Map(productCounts.map(item => [item._id, item.count]));
    res.json(cats.map(cat => ({
      ...cat,
      productCount: counts.get(cat.slug) || 0,
    })));
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/categories', async (req, res) => {
  try {
    const id = await nextId('categories');
    const cat = {
      id,
      ...req.body,
      slug: slugify(req.body.slug || req.body.name),
    };

    await categories.insertOne(cat);
    res.status(201).json(stripMongoId(cat));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/categories/:id', async (req, res) => {
  try {
    await categories.deleteOne({ id: parseInt(req.params.id, 10) });
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

// PRODUCTS
app.get('/api/products', async (req, res) => {
  try {
    const query = {};

    if (req.query.cat) query.catSlug = req.query.cat;
    if (req.query.color) {
      const color = String(req.query.color).toLowerCase();
      query.$or = [
        { tags: color },
        { variants: { $elemMatch: { color: new RegExp('^' + escapeRegExp(color) + '$', 'i') } } },
      ];
    }

    let prods = await products.find(query, { projection: { _id: 0 } }).sort({ id: 1 }).toArray();

    if (req.query.q) {
      const q = String(req.query.q).toLowerCase();
      prods = prods.filter(p =>
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.desc || '').toLowerCase().includes(q) ||
        (p.tags || []).some(t => String(t).toLowerCase().includes(q) || q.includes(String(t).toLowerCase()))
      );
    }

    if (req.query.max) {
      const max = parseInt(req.query.max, 10);
      prods = prods.filter(p => {
        const variants = p.variants?.length ? p.variants : [{ price: p.price || 0 }];
        return Math.min(...variants.map(v => v.price || 0)) <= max;
      });
    }

    res.json(prods);
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await products.findOne(
      { id: parseInt(req.params.id, 10) },
      { projection: { _id: 0 } }
    );

    if (!product) return res.status(404).json({ error: 'Not found' });
    res.json(product);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/products', async (req, res) => {
  try {
    const id = await nextId('products');
    const product = { id, ...req.body };
    await products.insertOne(product);
    res.status(201).json(stripMongoId(product));
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/products/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const result = await products.findOneAndUpdate(
      { id },
      { $set: req.body },
      { returnDocument: 'after', projection: { _id: 0 } }
    );
    const product = result && (result.value || result);

    if (!product) return res.status(404).json({ error: 'Not found' });
    res.json(product);
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    await products.deleteOne({ id: parseInt(req.params.id, 10) });
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ORDERS
app.get('/api/orders', async (req, res) => {
  try {
    const docs = await orders.find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray();
    res.json(docs);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const order = {
      id: 'ORD-' + Date.now().toString().slice(-6),
      ...req.body,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    await orders.insertOne(order);
    res.status(201).json(stripMongoId(order));
  } catch (err) {
    handleError(res, err);
  }
});

app.patch('/api/orders/:id', async (req, res) => {
  try {
    const result = await orders.findOneAndUpdate(
      { id: req.params.id },
      { $set: req.body },
      { returnDocument: 'after', projection: { _id: 0 } }
    );
    const order = result && (result.value || result);

    if (!order) return res.status(404).json({ error: 'Not found' });
    res.json(order);
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/orders/:id', async (req, res) => {
  try {
    await orders.deleteOne({ id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

// STATS
app.get('/api/stats', async (req, res) => {
  try {
    const [orderDocs, totalProducts, totalCategories] = await Promise.all([
      orders.find({}, { projection: { _id: 0, total: 1, status: 1 } }).toArray(),
      products.estimatedDocumentCount(),
      categories.estimatedDocumentCount(),
    ]);

    res.json({
      totalOrders: orderDocs.length,
      totalRevenue: orderDocs.reduce((sum, order) => sum + (order.total || 0), 0),
      totalProducts,
      totalCategories,
      pending: orderDocs.filter(order => order.status === 'pending').length,
      shipped: orderDocs.filter(order => order.status === 'shipped').length,
      delivered: orderDocs.filter(order => order.status === 'delivered').length,
      cancelled: orderDocs.filter(order => order.status === 'cancelled').length,
    });
  } catch (err) {
    handleError(res, err);
  }
});

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// SERVE FRONTEND
app.use(express.static(path.join(__dirname, '../frontend')));
app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

async function start() {
  try {
    await connectMongo();
    app.listen(PORT, () => {
      console.log(`\nVoiceShop running at http://localhost:${PORT}`);
      console.log(`MongoDB: ${MONGODB_URI}`);
      console.log(`Database: ${MONGODB_DB}`);
      console.log(`API:      http://localhost:${PORT}/api\n`);
    });
  } catch (err) {
    console.error('Could not start VoiceShop backend.');
    console.error('Make sure MongoDB is running and MONGODB_URI is correct.');
    console.error(err);
    process.exit(1);
  }
}

process.on('SIGINT', async () => {
  await mongoClient?.close();
  process.exit(0);
});

start();
