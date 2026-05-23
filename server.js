require('./db/seed');

const express = require('express');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const db = require('./db/database');
const { generateQuotationPdf } = require('./lib/pdf-generator');
const { ASSETS, ensureAssetsDir, clearAssetSlot, getAssetUrls, getWebPath } = require('./lib/assets');

const app = express();
const PREFERRED_PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');

app.use(cookieParser());
app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'dpcorex-cctv-quote-2026',
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 24 * 60 * 60 * 1000,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    },
  })
);

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ success: false, error: 'Not logged in' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Admin access required' });
  }
  next();
}

// ── Auth ──
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ success: false, error: 'Username and password required' });
  }
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username.trim());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ success: false, error: 'Invalid username or password' });
  }
  req.session.user = { id: user.id, username: user.username, role: user.role };
  res.json({ success: true, user: req.session.user });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ success: true }));
});

app.get('/api/auth/me', (req, res) => {
  if (!req.session.user) return res.json({ success: true, user: null });
  res.json({ success: true, user: req.session.user });
});

// ── Settings ──
app.get('/api/settings', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  res.json({ success: true, settings });
});

app.put('/api/settings', requireAdmin, (req, res) => {
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  Object.entries(req.body).forEach(([k, v]) => upsert.run(k, String(v ?? '')));
  res.json({ success: true });
});

ensureAssetsDir();
const uploadStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    ensureAssetsDir();
    cb(null, ASSETS);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
    const useExt = allowed.includes(ext) ? ext : '.jpg';
    const slot = req.params.slot === 'logo' ? '1' : '2';
    clearAssetSlot(slot);
    cb(null, `${slot}${useExt}`);
  },
});
const upload = multer({
  storage: uploadStorage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) return cb(new Error('Only image files allowed'));
    cb(null, true);
  },
});

app.get('/api/assets/public', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  res.json({ success: true, assets: getAssetUrls(settings) });
});

app.get('/api/assets', requireAuth, (req, res) => {
  const settings = getAllSettings();
  res.json({ success: true, assets: getAssetUrls(settings) });
});

app.post('/api/admin/upload/:slot', requireAdmin, (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) return res.status(400).json({ success: false, error: err.message });
    if (!req.file) return res.status(400).json({ success: false, error: 'No file uploaded' });
    const slot = req.params.slot;
    if (slot !== 'logo' && slot !== 'name') {
      return res.status(400).json({ success: false, error: 'Invalid slot' });
    }
    const webPath = getWebPath(req.file.path);
    const key = slot === 'logo' ? 'logo_image' : 'company_name_image';
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(
      key,
      webPath
    );
    const settings = getAllSettings();
    res.json({ success: true, path: webPath, assets: getAssetUrls(settings) });
  });
});

// ── Products (user) ──
app.get('/api/products', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM products WHERE active = 1 ORDER BY system_type, brand, sub_category, sort_order, name')
    .all();
  res.json({ success: true, products: rows });
});

app.get('/api/products/tree', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM products WHERE active = 1 ORDER BY sort_order, name')
    .all();

  const tree = {
    wired: {
      hikvision: { cameras: [], dvr: [] },
      tvt: { all: [] },
      dahua: { all: [] },
    },
    wireless: {
      generic: { cameras: [] },
      icsee: { cameras: [], nvr: [], packages: [] },
      ezviz: { cameras: [], nvr: [] },
    },
    accessories: {
      power: [],
      storage: [],
      cables: [],
      install: [],
      monitors: [],
      conduit: [],
      trucking: [],
      hardware: [],
    },
  };

  rows.forEach((p) => {
    if (p.system_type === 'wired') {
      if (p.brand === 'hikvision') {
        const bucket = p.sub_category === 'dvr' ? 'dvr' : 'cameras';
        tree.wired.hikvision[bucket].push(p);
      } else if (p.brand === 'tvt') tree.wired.tvt.all.push(p);
      else if (p.brand === 'dahua') tree.wired.dahua.all.push(p);
    } else if (p.system_type === 'wireless') {
      const brand = p.brand || 'generic';
      if (brand === 'icsee') {
        const sub = p.sub_category || 'cameras';
        if (!tree.wireless.icsee[sub]) tree.wireless.icsee[sub] = [];
        tree.wireless.icsee[sub].push(p);
      } else if (brand === 'ezviz') {
        const sub = p.sub_category || 'cameras';
        if (!tree.wireless.ezviz[sub]) tree.wireless.ezviz[sub] = [];
        tree.wireless.ezviz[sub].push(p);
      } else {
        tree.wireless.generic.cameras.push(p);
      }
    } else if (p.system_type === 'accessories') {
      const sub = p.sub_category || 'hardware';
      if (!tree.accessories[sub]) tree.accessories[sub] = [];
      tree.accessories[sub].push(p);
    }
  });

  res.json({ success: true, tree });
});

// ── Admin products ──
app.get('/api/admin/products', requireAdmin, (req, res) => {
  const rows = db.prepare('SELECT * FROM products ORDER BY system_type, brand, name').all();
  res.json({ success: true, products: rows });
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
  const p = req.body;
  const result = db
    .prepare(
      `INSERT INTO products (name, system_type, brand, sub_category, category_id, sub_category_id, price, availability, description, sort_order, active)
       VALUES (@name, @system_type, @brand, @sub_category, @category_id, @sub_category_id, @price, @availability, @description, @sort_order, @active)`
    )
    .run({
      name: p.name,
      system_type: p.system_type,
      brand: p.brand || null,
      sub_category: p.sub_category || null,
      category_id: p.category_id ?? null,
      sub_category_id: p.sub_category_id ?? null,
      price: p.price === '' || p.price == null ? null : Number(p.price),
      availability: p.availability || 'YES',
      description: p.description || '',
      sort_order: p.sort_order ?? 999,
      active: p.active !== undefined ? (p.active ? 1 : 0) : 1,
    });
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
  res.json({ success: true, product });
});

app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const p = req.body;
  const id = Number(req.params.id);
  db.prepare(
    `UPDATE products SET
      name=@name, system_type=@system_type, brand=@brand, sub_category=@sub_category,
      category_id=@category_id, sub_category_id=@sub_category_id, price=@price,
      availability=@availability, description=@description, sort_order=@sort_order, active=@active
     WHERE id=@id`
  ).run({
    id,
    name: p.name,
    system_type: p.system_type,
    brand: p.brand || null,
    sub_category: p.sub_category || null,
    category_id: p.category_id ?? null,
    sub_category_id: p.sub_category_id ?? null,
    price: p.price === '' || p.price == null ? null : Number(p.price),
    availability: p.availability || 'YES',
    description: p.description || '',
    sort_order: p.sort_order ?? 0,
    active: p.active ? 1 : 0,
  });
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  res.json({ success: true, product });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  db.prepare('UPDATE products SET active = 0 WHERE id = ?').run(Number(req.params.id));
  res.json({ success: true });
});

// ── Quotations ──
function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function nextQuoteId() {
  const year = new Date().getFullYear();
  const counter = Number(getSetting('quote_counter', '0')) + 1;
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(
    'quote_counter',
    String(counter)
  );
  return `DPC-${year}-${String(counter).padStart(4, '0')}`;
}

app.post('/api/quotations', requireAuth, (req, res) => {
  try {
    const b = req.body;
    const quoteId = nextQuoteId();
    const result = db
      .prepare(
        `INSERT INTO quotations (
          quote_id, customer_name, customer_address, customer_phone, quote_date,
          items_json, subtotal, discount_value, discount_type, labour_charge, grand_total, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        quoteId,
        b.customer_name || '',
        b.customer_address || '',
        b.customer_phone || '',
        b.quote_date || new Date().toISOString().slice(0, 10),
        JSON.stringify(b.items || []),
        Number(b.subtotal) || 0,
        Number(b.discount_value) || 0,
        b.discount_type || 'fixed',
        Number(b.labour_charge) || 0,
        Number(b.grand_total) || 0,
        req.session.user.username
      );
    const quotation = db.prepare('SELECT * FROM quotations WHERE id = ?').get(result.lastInsertRowid);
    res.json({ success: true, quotation });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: 'Failed to save quotation' });
  }
});

app.get('/api/quotations/preview-id', requireAuth, (req, res) => {
  const year = new Date().getFullYear();
  const counter = Number(getSetting('quote_counter', '0')) + 1;
  res.json({ success: true, quote_id: `DPC-${year}-${String(counter).padStart(4, '0')}` });
});

app.get('/api/admin/quotations', requireAdmin, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM quotations ORDER BY created_at DESC LIMIT 500')
    .all();
  res.json({ success: true, quotations: rows });
});

app.get('/api/admin/quotations/:quoteId', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT * FROM quotations WHERE quote_id = ?').get(req.params.quoteId);
  if (!row) return res.status(404).json({ success: false, error: 'Not found' });
  row.items = JSON.parse(row.items_json || '[]');
  res.json({ success: true, quotation: row });
});

function getAllSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

app.post('/api/quotations/pdf', requireAuth, async (req, res) => {
  try {
    const b = req.body;
    if (!b.customer_name) {
      return res.status(400).json({ success: false, error: 'Customer name is required' });
    }
    if (!b.items || b.items.length === 0) {
      return res.status(400).json({ success: false, error: 'Add at least one item' });
    }

    let quoteId = b.quote_id;
    if (!quoteId) {
      quoteId = nextQuoteId();
      db.prepare(
        `INSERT INTO quotations (
          quote_id, customer_name, customer_address, customer_phone, quote_date,
          items_json, subtotal, discount_value, discount_type, labour_charge, grand_total, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        quoteId,
        b.customer_name,
        b.customer_address || '',
        b.customer_phone || '',
        b.quote_date || new Date().toISOString().slice(0, 10),
        JSON.stringify(b.items),
        Number(b.subtotal) || 0,
        Number(b.discount_value) || 0,
        b.discount_type || 'fixed',
        Number(b.labour_charge) || 0,
        Number(b.grand_total) || 0,
        req.session.user.username
      );
    }

    const settings = getAllSettings();
    const pdfBuffer = await generateQuotationPdf({
      mode: b.mode === 'internal' ? 'internal' : 'customer',
      settings,
      quoteId,
      customerName: b.customer_name,
      customerAddress: b.customer_address || '',
      customerPhone: b.customer_phone || '',
      quoteDate: b.quote_date,
      items: b.items,
      discountValue: b.discount_value,
      discountType: b.discount_type,
      labourCharge: b.labour_charge,
      preparedBy: req.session.user.username,
    });

    const safeName = (b.customer_name || 'Customer').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
    const suffix = b.mode === 'internal' ? 'Internal' : 'Customer';
    const filename = `${quoteId}_${safeName}_${suffix}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('PDF generation error:', error);
    res.status(500).json({ success: false, error: error.message || 'PDF generation failed' });
  }
});

// ── Static & SPA routes ──
app.use(express.static(PUBLIC));

app.get('/', (req, res) => res.sendFile(path.join(PUBLIC, 'login.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(PUBLIC, 'admin.html')));
app.get('/quote', (req, res) => res.sendFile(path.join(PUBLIC, 'quote.html')));

function startServer(port) {
  const server = app.listen(port, () => {
    console.log(`\n  CCTV Quote System — http://localhost:${port}`);
    if (process.env.NODE_ENV !== 'production') {
      console.log('  (Dev) Default users exist if DB was freshly seeded — change passwords in production.\n');
    }
    if (port !== PREFERRED_PORT) console.log(`  (Port ${PREFERRED_PORT} was busy)\n`);
  });
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && port < PREFERRED_PORT + 10) {
      startServer(port + 1);
    } else {
      console.error(err);
      process.exit(1);
    }
  });
}

startServer(PREFERRED_PORT);
