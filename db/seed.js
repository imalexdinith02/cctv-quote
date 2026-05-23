const bcrypt = require('bcryptjs');
const db = require('./database');

const DEFAULT_TERMS = `TERMS & CONDITIONS

1. This quotation is valid for 14 days from the date issued.
2. Prices are in Sri Lankan Rupees (LKR) and include equipment only unless stated otherwise.
3. Installation, cabling, and conduit work may be quoted separately upon site inspection.
4. A 50% advance payment is required to confirm the order; balance due upon completion.
5. Warranty is subject to manufacturer terms. Physical damage and misuse are not covered.
6. Delivery time is subject to stock availability at the time of order confirmation.
7. All goods remain the property of DPCoreXLanka until full payment is received.`;

const products = [
  // ── WIRED · HIKVISION · CAMERAS ──
  { name: 'HikVision 2MP ColourVU Mini Bullet', system_type: 'wired', brand: 'hikvision', sub_category: 'cameras', category_id: 1, sub_category_id: 1, price: 10500, availability: 'YES', description: 'Wired Camera 24 Hr. Full Colour Outdoor' },
  { name: 'HikVision 2MP ColourVU Dome', system_type: 'wired', brand: 'hikvision', sub_category: 'cameras', category_id: 1, sub_category_id: 1, price: 9500, availability: 'YES', description: 'Wired Camera 24 Hr. Full Colour Indoor' },
  { name: 'HikVision 2MP Turbo HD Mini Bullet', system_type: 'wired', brand: 'hikvision', sub_category: 'cameras', category_id: 1, sub_category_id: 1, price: 7500, availability: 'YES', description: 'Wired Camera Day Time Colour IR Night Vision Outdoor' },
  { name: 'HikVision 2MP Turbo HD Dome', system_type: 'wired', brand: 'hikvision', sub_category: 'cameras', category_id: 1, sub_category_id: 1, price: 7400, availability: 'YES', description: 'Wired Camera Day Time Colour IR Night Vision Indoor' },
  // WIRED · HIKVISION · DVR
  { name: 'DVR 128CH HikVision TurboHD', system_type: 'wired', brand: 'hikvision', sub_category: 'dvr', category_id: 1, sub_category_id: 2, price: null, availability: 'YES', description: '' },
  { name: 'DVR 64CH HikVision TurboHD', system_type: 'wired', brand: 'hikvision', sub_category: 'dvr', category_id: 1, sub_category_id: 2, price: null, availability: 'YES', description: '' },
  { name: 'DVR 32CH HikVision TurboHD', system_type: 'wired', brand: 'hikvision', sub_category: 'dvr', category_id: 1, sub_category_id: 2, price: 76000, availability: 'YES', description: '' },
  { name: 'DVR 16CH HikVision TurboHD', system_type: 'wired', brand: 'hikvision', sub_category: 'dvr', category_id: 1, sub_category_id: 2, price: 31000, availability: 'YES', description: '' },
  { name: 'DVR 8CH HikVision TurboHD', system_type: 'wired', brand: 'hikvision', sub_category: 'dvr', category_id: 1, sub_category_id: 2, price: 16500, availability: 'YES', description: '' },
  { name: 'DVR 4CH HikVision TurboHD', system_type: 'wired', brand: 'hikvision', sub_category: 'dvr', category_id: 1, sub_category_id: 2, price: 13500, availability: 'YES', description: '' },
  // WIRED · TVT
  { name: 'TVT 4MP Indoor IP Camera', system_type: 'wired', brand: 'tvt', sub_category: 'cameras', category_id: 1, sub_category_id: 1, price: 12990, availability: 'YES', description: '' },
  { name: 'TVT 4MP Outdoor IP Camera', system_type: 'wired', brand: 'tvt', sub_category: 'cameras', category_id: 1, sub_category_id: 1, price: 12990, availability: 'YES', description: '' },
  { name: 'TVT 4CH NVR', system_type: 'wired', brand: 'tvt', sub_category: 'nvr', category_id: 1, sub_category_id: 2, price: 13990, availability: 'YES', description: '' },
  { name: 'TVT 8CH NVR', system_type: 'wired', brand: 'tvt', sub_category: 'nvr', category_id: 1, sub_category_id: 2, price: 17990, availability: 'YES', description: '' },
  // WIRED · DAHUA
  { name: 'Dahua Full Colour 2MP Indoor', system_type: 'wired', brand: 'dahua', sub_category: 'cameras', category_id: 1, sub_category_id: 1, price: 9000, availability: 'YES', description: '' },
  { name: 'Dahua Full Colour 2MP Outdoor', system_type: 'wired', brand: 'dahua', sub_category: 'cameras', category_id: 1, sub_category_id: 1, price: 13000, availability: 'YES', description: '' },
  { name: 'Dahua IR 2MP Indoor', system_type: 'wired', brand: 'dahua', sub_category: 'cameras', category_id: 1, sub_category_id: 1, price: 4300, availability: 'YES', description: '' },
  { name: 'Dahua IR 2MP Outdoor', system_type: 'wired', brand: 'dahua', sub_category: 'cameras', category_id: 1, sub_category_id: 1, price: 11900, availability: 'YES', description: '' },
  { name: 'Dahua 16CH DVR', system_type: 'wired', brand: 'dahua', sub_category: 'dvr', category_id: 1, sub_category_id: 2, price: 29000, availability: 'YES', description: '' },
  { name: 'Dahua 8CH DVR', system_type: 'wired', brand: 'dahua', sub_category: 'dvr', category_id: 1, sub_category_id: 2, price: 15000, availability: 'YES', description: '' },
  // WIRELESS · STANDALONE
  { name: '6MP 4G 4 Lense Wireless', system_type: 'wireless', brand: 'generic', sub_category: 'cameras', category_id: 2, sub_category_id: 3, price: 9000, availability: 'YES', description: '' },
  { name: '6MP Wifi 4 Lense Wireless', system_type: 'wireless', brand: 'generic', sub_category: 'cameras', category_id: 2, sub_category_id: 3, price: null, availability: 'YES', description: '' },
  { name: '3MP Wifi 3 Lense Wireless', system_type: 'wireless', brand: 'generic', sub_category: 'cameras', category_id: 2, sub_category_id: 3, price: null, availability: 'YES', description: '' },
  { name: '6MP 4G 3 Lense Wireless', system_type: 'wireless', brand: 'generic', sub_category: 'cameras', category_id: 2, sub_category_id: 3, price: 9000, availability: 'YES', description: '' },
  { name: '6MP Wifi 3 Lense Wireless', system_type: 'wireless', brand: 'generic', sub_category: 'cameras', category_id: 2, sub_category_id: 3, price: 9000, availability: 'YES', description: '' },
  { name: '6MP 4G 3 Lense Wireless Solar', system_type: 'wireless', brand: 'generic', sub_category: 'cameras', category_id: 2, sub_category_id: 3, price: 15000, availability: 'YES', description: '' },
  { name: '12MP 4G 4 Lense Outdoor Wireless Solar', system_type: 'wireless', brand: 'generic', sub_category: 'cameras', category_id: 2, sub_category_id: 3, price: 20000, availability: 'YES', description: '' },
  { name: 'Bulb Camera 2MP Wireless', system_type: 'wireless', brand: 'generic', sub_category: 'cameras', category_id: 2, sub_category_id: 3, price: 5000, availability: 'YES', description: '' },
  // WIRELESS · ICSee
  { name: 'ICSee Wireless Camera 6MP Dual Lens', system_type: 'wireless', brand: 'icsee', sub_category: 'cameras', category_id: 2, sub_category_id: 3, price: 6500, availability: 'YES', description: 'Dual Lens Wireless Camera Water Resistant. Need Roof' },
  { name: 'Display NVR 8CH WiFi Wireless', system_type: 'wireless', brand: 'icsee', sub_category: 'nvr', category_id: 2, sub_category_id: 4, price: 20500, availability: 'YES', description: 'Wireless NVR with Inbuilt Display' },
  { name: 'NVR 8CH WiFi Wireless', system_type: 'wireless', brand: 'icsee', sub_category: 'nvr', category_id: 2, sub_category_id: 4, price: 10500, availability: 'YES', description: 'Wireless NVR' },
  { name: 'ICSee Wireless Camera 8 Camera Package', system_type: 'wireless', brand: 'icsee', sub_category: 'packages', category_id: 2, sub_category_id: 5, price: 60900, availability: 'YES', description: '8x Wireless Cameras, 1x Wireless NVR, 8x PSU, 1x500GB HDD' },
  { name: 'ICSee Wireless Camera 6 Camera Package', system_type: 'wireless', brand: 'icsee', sub_category: 'packages', category_id: 2, sub_category_id: 5, price: 51000, availability: 'YES', description: '6x Wireless Cameras, 1x Wireless NVR, 6x PSU, 1x500GB HDD' },
  { name: 'ICSee Wireless Camera 4 Camera Package', system_type: 'wireless', brand: 'icsee', sub_category: 'packages', category_id: 2, sub_category_id: 5, price: 40900, availability: 'YES', description: '4x Wireless Cameras, 1x Wireless NVR, 4x PSU, 1x500GB HDD' },
  { name: 'ICSee Wireless Camera 2 Camera Package', system_type: 'wireless', brand: 'icsee', sub_category: 'packages', category_id: 2, sub_category_id: 5, price: 30000, availability: 'YES', description: '2x Wireless Cameras, 1x Wireless NVR, 2x PSU, 1x500GB HDD' },
  { name: 'ICSee Wireless Camera 8 Camera Package Display NVR', system_type: 'wireless', brand: 'icsee', sub_category: 'packages', category_id: 2, sub_category_id: 5, price: 70000, availability: 'YES', description: '8x Wireless Cameras, 1x Wireless Display NVR, 8x PSU, 1x500GB HDD' },
  { name: 'ICSee Wireless Camera 6 Camera Package Display NVR', system_type: 'wireless', brand: 'icsee', sub_category: 'packages', category_id: 2, sub_category_id: 5, price: 60000, availability: 'YES', description: '6x Wireless Cameras, 1x Wireless Display NVR, 6x PSU, 1x500GB HDD' },
  { name: 'ICSee Wireless Camera 4 Camera Package Display NVR', system_type: 'wireless', brand: 'icsee', sub_category: 'packages', category_id: 2, sub_category_id: 5, price: 50000, availability: 'YES', description: '4x Wireless Cameras, 1x Wireless Display NVR, 4x PSU, 1x500GB HDD' },
  { name: 'ICSee Wireless Camera 2 Camera Package Display NVR', system_type: 'wireless', brand: 'icsee', sub_category: 'packages', category_id: 2, sub_category_id: 5, price: 39000, availability: 'YES', description: '2x Wireless Cameras, 1x Wireless Display NVR, 2x PSU, 1x500GB HDD' },
  // WIRELESS · EZViz
  { name: 'EZViz Wireless Outdoor Camera', system_type: 'wireless', brand: 'ezviz', sub_category: 'cameras', category_id: 2, sub_category_id: 3, price: 15500, availability: 'YES', description: '' },
  { name: 'EZViz Wireless NVR', system_type: 'wireless', brand: 'ezviz', sub_category: 'nvr', category_id: 2, sub_category_id: 4, price: 22500, availability: 'YES', description: '' },
  // ACCESSORIES
  { name: 'Power Supply Unit', system_type: 'accessories', brand: null, sub_category: 'power', category_id: 3, sub_category_id: null, price: 450, availability: 'YES', description: '12V 2.5A Outdoor PSU' },
  { name: 'HDD 3TB WD Purple Series', system_type: 'accessories', brand: null, sub_category: 'storage', category_id: 3, sub_category_id: 5, price: 20500, availability: 'NO', description: '' },
  { name: 'HDD 2TB WD Purple Series', system_type: 'accessories', brand: null, sub_category: 'storage', category_id: 3, sub_category_id: 5, price: 15500, availability: 'YES', description: '' },
  { name: 'HDD 1TB WD Purple Series', system_type: 'accessories', brand: null, sub_category: 'storage', category_id: 3, sub_category_id: 5, price: 11500, availability: 'YES', description: '' },
  { name: 'HDD 500GB WD Purple Series', system_type: 'accessories', brand: null, sub_category: 'storage', category_id: 3, sub_category_id: 5, price: 5500, availability: 'YES', description: '' },
  { name: 'Mini HDD 1TB WD Purple Series', system_type: 'accessories', brand: null, sub_category: 'storage', category_id: 3, sub_category_id: 5, price: 10500, availability: 'NO', description: '' },
  { name: 'Mini HDD 500GB WD Purple Series', system_type: 'accessories', brand: null, sub_category: 'storage', category_id: 3, sub_category_id: 5, price: 6750, availability: 'NO', description: '' },
  { name: 'BNC A Grade', system_type: 'accessories', brand: null, sub_category: 'cables', category_id: 1, sub_category_id: null, price: 200, availability: 'YES', description: '' },
  { name: '3C2V Cable 100m', system_type: 'accessories', brand: null, sub_category: 'cables', category_id: 1, sub_category_id: null, price: 5500, availability: 'YES', description: '' },
  { name: 'TT Wire 100m', system_type: 'accessories', brand: null, sub_category: 'cables', category_id: 4, sub_category_id: null, price: 8500, availability: 'YES', description: '' },
  { name: '3U DVR Cabin', system_type: 'accessories', brand: null, sub_category: 'install', category_id: 3, sub_category_id: null, price: 3500, availability: 'YES', description: '' },
  { name: 'Camera Bracket', system_type: 'accessories', brand: null, sub_category: 'install', category_id: 3, sub_category_id: null, price: 1100, availability: 'YES', description: '' },
  { name: 'Monitor 22"', system_type: 'accessories', brand: null, sub_category: 'monitors', category_id: 3, sub_category_id: null, price: 25000, availability: 'YES', description: '' },
  { name: 'Monitor 19.5"', system_type: 'accessories', brand: null, sub_category: 'monitors', category_id: 3, sub_category_id: null, price: 20000, availability: 'NO', description: '' },
  { name: 'HDMI Cable 5m', system_type: 'accessories', brand: null, sub_category: 'cables', category_id: 3, sub_category_id: null, price: 1000, availability: 'YES', description: '' },
  { name: '1" Conduit', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 210, availability: 'YES', description: '' },
  { name: '3/4" Conduit', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 200, availability: 'YES', description: '' },
  { name: '1/2" Conduit', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 190, availability: 'YES', description: '' },
  { name: '1" Conduit Connectors', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 10, availability: 'YES', description: '' },
  { name: '3/4" Conduit Connectors', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 8, availability: 'YES', description: '' },
  { name: '1/2" Conduit Connectors', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 7, availability: 'YES', description: '' },
  { name: '1" Conduit Bend', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 30, availability: 'YES', description: '' },
  { name: '3/4" Conduit Bend', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 25, availability: 'YES', description: '' },
  { name: '1/2" Conduit Bend', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 20, availability: 'YES', description: '' },
  { name: '1" Conduit T Splitter', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 30, availability: 'YES', description: '' },
  { name: '3/4" Conduit T Splitter', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 25, availability: 'YES', description: '' },
  { name: '1/2" Conduit T Splitter', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 20, availability: 'YES', description: '' },
  { name: '1" Conduit Clips', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 10, availability: 'YES', description: '' },
  { name: '3/4" Conduit Clips', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 8, availability: 'YES', description: '' },
  { name: '1/2" Conduit Clips', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 7, availability: 'YES', description: '' },
  { name: '1" Wire Plastic Trucking', system_type: 'accessories', brand: null, sub_category: 'trucking', category_id: 4, sub_category_id: null, price: 450, availability: 'YES', description: '' },
  { name: '3/4" Wire Plastic Trucking', system_type: 'accessories', brand: null, sub_category: 'trucking', category_id: 4, sub_category_id: null, price: 400, availability: 'YES', description: '' },
  { name: '1/2" Wire Plastic Trucking', system_type: 'accessories', brand: null, sub_category: 'trucking', category_id: 4, sub_category_id: null, price: 350, availability: 'YES', description: '' },
  { name: '1" Flexible Conduit 1m', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 150, availability: 'YES', description: '' },
  { name: '3/4" Flexible Conduit 1m', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 130, availability: 'YES', description: '' },
  { name: '1/2" Flexible Conduit 1m', system_type: 'accessories', brand: null, sub_category: 'conduit', category_id: 4, sub_category_id: null, price: 110, availability: 'YES', description: '' },
  { name: 'S6 Wall Plugs', system_type: 'accessories', brand: null, sub_category: 'hardware', category_id: 4, sub_category_id: null, price: 6, availability: 'YES', description: '' },
  { name: 'Screws', system_type: 'accessories', brand: null, sub_category: 'hardware', category_id: 4, sub_category_id: null, price: 10, availability: 'YES', description: '' },
  { name: 'Masonry Nails', system_type: 'accessories', brand: null, sub_category: 'hardware', category_id: 4, sub_category_id: null, price: null, availability: 'YES', description: '' },
  { name: 'Wire Connectors', system_type: 'accessories', brand: null, sub_category: 'hardware', category_id: 4, sub_category_id: null, price: null, availability: 'YES', description: '' },
  { name: 'Cable Ties', system_type: 'accessories', brand: null, sub_category: 'hardware', category_id: 4, sub_category_id: null, price: null, availability: 'YES', description: '' },
];

function seed() {
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount === 0) {
    const hash = bcrypt.hashSync('admin123', 10);
    const hashUser = bcrypt.hashSync('sales123', 10);
    db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)').run('admin', hash, 'admin');
    db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)').run('sales', hashUser, 'user');
    console.log('Created default users (change passwords after first deploy).');
  }

  const productCount = db.prepare('SELECT COUNT(*) as c FROM products').get().c;
  if (productCount === 0) {
    const insert = db.prepare(`
      INSERT INTO products (name, system_type, brand, sub_category, category_id, sub_category_id, price, availability, description, sort_order)
      VALUES (@name, @system_type, @brand, @sub_category, @category_id, @sub_category_id, @price, @availability, @description, @sort_order)
    `);
    const tx = db.transaction((rows) => {
      rows.forEach((p, i) => insert.run({ ...p, sort_order: i }));
    });
    tx(products);
    console.log(`Seeded ${products.length} products`);
  }

  const INTRO_LETTER = `Dear Sir/Madam,

We write with reference to the above subject and your inquiry for the same. Please find given below is our best quotation as per your requirements and specifications.`;

  const settings = [
    ['company_name', 'DPCoreXLanka'],
    ['company_tagline', 'Professional CCTV Solutions'],
    ['company_address', 'Colombo, Sri Lanka'],
    ['company_phone', '+94 11 234 5678'],
    ['company_email', 'info@dpcorexlanka.com'],
    ['logo_image', '/assets/1.jpg'],
    ['company_name_image', '/assets/2.jpg'],
    ['quote_intro_letter', INTRO_LETTER],
    ['quote_counter', '0'],
    ['terms_and_conditions', DEFAULT_TERMS],
  ];
  const upsert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  settings.forEach(([k, v]) => upsert.run(k, v));
  db.prepare(
    `UPDATE settings SET value = ? WHERE key = 'company_phone' AND (value IS NULL OR trim(value) = '')`
  ).run('+94 11 234 5678');

  console.log('Database ready.');
}

seed();
