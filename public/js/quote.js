let tree = {};
let settings = {};
let cart = {};
let navStack = [{ view: 'main' }];
let currentQuoteId = null;

const LABELS = {
  wired: 'Wired', wireless: 'Wireless', accessories: 'Accessories',
  hikvision: 'HikVision', tvt: 'TVT', dahua: 'Dahua', icsee: 'ICSee', ezviz: 'EZViz', generic: 'Other Wireless',
  cameras: 'Cameras', dvr: 'DVR', nvr: 'NVR', packages: 'Packages',
  power: 'Power', storage: 'Storage', cables: 'Cables', install: 'Installation',
  monitors: 'Monitors', conduit: 'Conduit', trucking: 'Trucking', hardware: 'Hardware',
};

(async function init() {
  const user = await checkAuth();
  if (!user) return (window.location.href = '/');
  document.getElementById('userBadge').textContent = user.username;
  if (user.role === 'admin') document.getElementById('adminLink').classList.remove('hidden');
  document.getElementById('custDate').valueAsDate = new Date();

  ['custName', 'custAddress', 'custPhone', 'custDate', 'discountValue', 'discountType', 'labourCharge'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateCart);
    document.getElementById(id)?.addEventListener('change', updateCart);
  });

  document.getElementById('productSearch').addEventListener('input', renderCurrentView);
  document.getElementById('downloadCustomerBtn').addEventListener('click', () => downloadQuote('customer'));
  document.getElementById('downloadInternalBtn').addEventListener('click', () => downloadQuote('internal'));
  document.getElementById('clearCartBtn').addEventListener('click', clearCart);

  const [{ tree: t }, { settings: s }, preview] = await Promise.all([
    api('/api/products/tree'),
    api('/api/settings'),
    api('/api/quotations/preview-id'),
  ]);
  tree = t;
  settings = s;
  currentQuoteId = preview.quote_id;
  document.getElementById('quoteIdPreview').textContent = currentQuoteId;
  document.getElementById('hdrCompany').textContent = settings.company_name || 'DPCoreXLanka';
  document.getElementById('hdrTagline').textContent = settings.company_tagline || 'Quotation Builder';

  render();
})();

function currentNav() { return navStack[navStack.length - 1]; }
function navigate(entry) { navStack.push(entry); document.getElementById('productSearch').value = ''; render(); }
function goBack(i) { navStack = navStack.slice(0, i + 1); document.getElementById('productSearch').value = ''; render(); }

function render() {
  renderBreadcrumb();
  const nav = currentNav();
  const container = document.getElementById('navView');
  const searchWrap = document.getElementById('searchWrap');

  if (nav.view === 'main') {
    searchWrap.classList.add('hidden');
    container.innerHTML = tileGrid([
      { go: { view: 'wired-menu' }, icon: '🔌', title: 'Wired', desc: 'HikVision · TVT · Dahua' },
      { go: { view: 'wireless-menu' }, icon: '📡', title: 'Wireless', desc: 'ICSee · EZViz · 4G/WiFi' },
      { go: { view: 'accessories-menu' }, icon: '🧰', title: 'Accessories', desc: 'HDD · cables · conduit' },
    ]);
  } else if (nav.view === 'wired-menu') {
    searchWrap.classList.add('hidden');
    container.innerHTML = tileGrid([
      { go: { view: 'hikvision-menu' }, icon: '📹', title: 'HikVision', desc: 'Cameras & DVRs' },
      { go: { view: 'products', system: 'wired', brand: 'tvt' }, icon: '🎥', title: 'TVT', desc: 'IP cameras & NVR' },
      { go: { view: 'products', system: 'wired', brand: 'dahua' }, icon: '📷', title: 'Dahua', desc: 'Cameras & DVRs' },
    ]);
  } else if (nav.view === 'wireless-menu') {
    searchWrap.classList.add('hidden');
    container.innerHTML = tileGrid([
      { go: { view: 'products', system: 'wireless', brand: 'generic' }, icon: '📶', title: 'Standalone', desc: '4G / WiFi cameras' },
      { go: { view: 'wireless-brand', brand: 'icsee' }, icon: '📡', title: 'ICSee', desc: 'Packages & NVR' },
      { go: { view: 'wireless-brand', brand: 'ezviz' }, icon: '🔒', title: 'EZViz', desc: 'Wireless systems' },
    ]);
  } else if (nav.view === 'wireless-brand') {
    searchWrap.classList.add('hidden');
    const b = nav.brand;
    const subs = Object.keys(tree.wireless[b] || {}).filter((k) => (tree.wireless[b][k] || []).length > 0);
    container.innerHTML = tileGrid(subs.map((sub) => ({
      go: { view: 'products', system: 'wireless', brand: b, sub },
      icon: sub === 'packages' ? '📦' : sub === 'nvr' ? '💾' : '📹',
      title: LABELS[sub] || sub,
      desc: `${(tree.wireless[b][sub] || []).length} items`,
    })));
  } else if (nav.view === 'accessories-menu') {
    searchWrap.classList.add('hidden');
    const subs = Object.keys(tree.accessories).filter((k) => tree.accessories[k].length > 0);
    container.innerHTML = tileGrid(subs.map((sub) => ({
      go: { view: 'products', system: 'accessories', sub },
      icon: '🔧', title: LABELS[sub] || sub, desc: `${tree.accessories[sub].length} items`,
    })));
  } else if (nav.view === 'hikvision-menu') {
    searchWrap.classList.add('hidden');
    container.innerHTML = tileGrid([
      { go: { view: 'products', system: 'wired', brand: 'hikvision', sub: 'cameras' }, icon: '📹', title: 'Cameras', desc: 'ColourVU & Turbo HD' },
      { go: { view: 'products', system: 'wired', brand: 'hikvision', sub: 'dvr' }, icon: '💾', title: 'DVR', desc: '4CH – 128CH' },
    ]);
  } else if (nav.view === 'products') {
    searchWrap.classList.remove('hidden');
    renderCurrentView();
    bindTiles(container);
    return;
  }
  bindTiles(container);
}

function tileGrid(items) {
  return `<div class="nav-grid">${items.map((i) => `
    <button type="button" class="nav-tile" data-go='${JSON.stringify(i.go).replace(/'/g, '&#39;')}'>
      <span class="tile-icon">${i.icon}</span>
      <strong>${i.title}</strong>
      <span>${i.desc}</span>
    </button>`).join('')}</div>`;
}

function bindTiles(container) {
  container.querySelectorAll('[data-go]').forEach((el) => {
    el.addEventListener('click', () => navigate(JSON.parse(el.dataset.go.replace(/&#39;/g, "'"))));
  });
}

function getProductsForNav(nav) {
  if (nav.system === 'wired') {
    if (nav.brand === 'hikvision') {
      if (nav.sub === 'dvr') return tree.wired.hikvision.dvr || [];
      if (nav.sub === 'cameras') return tree.wired.hikvision.cameras || [];
      return [...(tree.wired.hikvision.cameras || []), ...(tree.wired.hikvision.dvr || [])];
    }
    if (nav.brand === 'tvt') return tree.wired.tvt.all || [];
    if (nav.brand === 'dahua') return tree.wired.dahua.all || [];
  }
  if (nav.system === 'wireless') {
    const b = nav.brand || 'generic';
    if (nav.sub) return tree.wireless[b]?.[nav.sub] || [];
    if (b === 'generic') return tree.wireless.generic?.cameras || [];
    return Object.values(tree.wireless[b] || {}).flat();
  }
  if (nav.system === 'accessories') return tree.accessories[nav.sub] || [];
  return [];
}

function renderCurrentView() {
  const nav = currentNav();
  const container = document.getElementById('navView');
  const q = document.getElementById('productSearch').value.toLowerCase();
  let products = getProductsForNav(nav);
  if (q) products = products.filter((p) => p.name.toLowerCase().includes(q));

  container.innerHTML = products.length
    ? `<div class="product-list">${products.map((p) => productRow(p)).join('')}</div>`
    : `<p class="no-results">No products found</p>`;

  products.forEach((p) => {
    const input = document.getElementById('qty-' + p.id);
    if (!input) return;
    input.value = cart[p.id]?.qty || 0;
    input.addEventListener('input', () => setQty(p, parseInt(input.value, 10) || 0));
    document.getElementById('minus-' + p.id)?.addEventListener('click', () => setQty(p, (cart[p.id]?.qty || 0) - 1));
    document.getElementById('plus-' + p.id)?.addEventListener('click', () => setQty(p, (cart[p.id]?.qty || 0) + 1));
  });
}

function productRow(p) {
  const priceLabel = p.price != null ? formatMoney(p.price) : 'On request';
  const stock = p.availability === 'YES' ? '<span class="stock yes">In stock</span>' : '<span class="stock no">Check stock</span>';
  return `
    <div class="product-row">
      <div class="product-info">
        <div class="product-name">${escapeHtml(p.name)}</div>
        ${p.description ? `<div class="product-meta">${escapeHtml(p.description)}</div>` : ''}
        <div class="product-foot"><span class="product-price">${priceLabel}</span>${stock}</div>
      </div>
      <div class="qty-control">
        <button type="button" class="qty-btn" id="minus-${p.id}">−</button>
        <input type="number" class="qty-input" id="qty-${p.id}" min="0" value="0">
        <button type="button" class="qty-btn" id="plus-${p.id}">+</button>
      </div>
    </div>`;
}

function setQty(product, qty) {
  qty = Math.max(0, qty);
  if (qty === 0) delete cart[product.id];
  else cart[product.id] = { product, qty };
  const input = document.getElementById('qty-' + product.id);
  if (input) input.value = qty;
  updateCart();
}

function getQuoteInputs() {
  return {
    discountValue: parseFloat(document.getElementById('discountValue').value) || 0,
    discountType: document.getElementById('discountType').value,
    labourCharge: parseFloat(document.getElementById('labourCharge').value) || 0,
  };
}

function calcTotals(lines, discountValue, discountType, labourCharge) {
  let subtotal = 0;
  lines.forEach(({ product, qty }) => {
    if (product.price != null && product.price > 0) subtotal += product.price * qty;
  });
  let discount = 0;
  if (discountValue > 0) {
    discount = discountType === 'percent' ? (subtotal * discountValue) / 100 : discountValue;
  }
  const labour = Number(labourCharge) || 0;
  return { subtotal, discount, labour, grandTotal: Math.max(0, subtotal - discount + labour) };
}

function updateCart() {
  const lines = Object.values(cart);
  const empty = lines.length === 0;
  const { discountValue, discountType, labourCharge } = getQuoteInputs();
  const { subtotal, discount, labour, grandTotal } = calcTotals(lines, discountValue, discountType, labourCharge);

  document.getElementById('cartEmpty').classList.toggle('hidden', !empty);
  document.getElementById('cartSection').classList.toggle('hidden', empty);
  document.getElementById('downloadCustomerBtn').disabled = empty;
  document.getElementById('downloadInternalBtn').disabled = empty;
  document.getElementById('itemCount').textContent = lines.length;

  document.getElementById('cartList').innerHTML = lines.map(({ product: p, qty }) => `
    <div class="cart-chip">
      <span class="chip-name">${escapeHtml(p.name)}</span>
      <span class="chip-qty">×${qty}</span>
    </div>`).join('');

  document.getElementById('sumSubtotal').textContent = formatMoney(subtotal);

  const discEl = document.getElementById('discountDisplay');
  if (discount > 0) {
    discEl.textContent = `− ${formatMoney(discount)} applied`;
    discEl.classList.remove('hidden');
  } else {
    discEl.classList.add('hidden');
  }

  document.getElementById('grandTotal').textContent = formatMoney(grandTotal);
}

function clearCart() {
  cart = {};
  document.querySelectorAll('.qty-input').forEach((i) => (i.value = 0));
  document.getElementById('discountValue').value = 0;
  document.getElementById('labourCharge').value = 0;
  updateCart();
}

function validateCustomer() {
  if (!document.getElementById('custName').value.trim()) {
    alert('Please enter customer name.');
    return false;
  }
  return true;
}

function getQuotePayload() {
  const lines = Object.values(cart);
  const { discountValue, discountType, labourCharge } = getQuoteInputs();
  const { subtotal, grandTotal } = calcTotals(lines, discountValue, discountType, labourCharge);
  return {
    customer_name: document.getElementById('custName').value.trim(),
    customer_address: document.getElementById('custAddress').value.trim(),
    customer_phone: document.getElementById('custPhone').value.trim(),
    quote_date: document.getElementById('custDate').value,
    items: lines.map(({ product, qty }) => ({
      id: product.id, name: product.name, description: product.description,
      price: product.price, qty,
    })),
    subtotal, discount_value: discountValue, discount_type: discountType,
    labour_charge: labourCharge, grand_total: grandTotal,
  };
}

async function downloadQuote(mode) {
  if (!validateCustomer()) return;

  const lines = Object.values(cart);
  if (lines.length === 0) {
    alert('Add at least one product to the quotation.');
    return;
  }

  const btn = document.getElementById(mode === 'internal' ? 'downloadInternalBtn' : 'downloadCustomerBtn');
  const otherBtn = document.getElementById(mode === 'internal' ? 'downloadCustomerBtn' : 'downloadInternalBtn');
  const label = btn.innerHTML;
  btn.disabled = true;
  otherBtn.disabled = true;
  btn.innerHTML = 'Downloading…';

  const { discountValue, discountType, labourCharge } = getQuoteInputs();
  const { subtotal, grandTotal } = calcTotals(lines, discountValue, discountType, labourCharge);

  const payload = {
    mode: mode === 'internal' ? 'internal' : 'customer',
    quote_id: null,
    customer_name: document.getElementById('custName').value.trim(),
    customer_address: document.getElementById('custAddress').value.trim(),
    customer_phone: document.getElementById('custPhone').value.trim(),
    quote_date: document.getElementById('custDate').value,
    items: lines.map(({ product, qty }) => ({
      name: product.name,
      description: product.description,
      price: product.price,
      qty,
    })),
    subtotal,
    discount_value: discountValue,
    discount_type: discountType,
    labour_charge: labourCharge,
    grand_total: grandTotal,
  };

  const suffix = mode === 'internal' ? 'Internal' : 'Customer';
  const name = payload.customer_name.replace(/\s+/g, '_');

  try {
    await downloadPdfFromServer(payload, `${currentQuoteId}_${name}_${suffix}.pdf`);
    const preview = await api('/api/quotations/preview-id');
    currentQuoteId = preview.quote_id;
    document.getElementById('quoteIdPreview').textContent = currentQuoteId;
  } catch (e) {
    console.error('PDF error:', e);
    alert('PDF download failed: ' + (e.message || e));
  } finally {
    btn.innerHTML = label;
    const hasItems = Object.keys(cart).length > 0;
    btn.disabled = !hasItems;
    otherBtn.disabled = !hasItems;
  }
}

function renderBreadcrumb() {
  const bc = document.getElementById('breadcrumb');
  bc.innerHTML = navStack.map((n, i) => {
    const label = breadcrumbLabel(n);
    if (i === navStack.length - 1) return `<span class="bc-current">${label}</span>`;
    return `<button type="button" data-idx="${i}">${label}</button>`;
  }).join('<span class="sep">›</span>');
  bc.querySelectorAll('button').forEach((btn) => btn.addEventListener('click', () => goBack(Number(btn.dataset.idx))));
}

function breadcrumbLabel(n) {
  if (n.view === 'main') return 'Home';
  if (n.view === 'wired-menu') return 'Wired';
  if (n.view === 'wireless-menu') return 'Wireless';
  if (n.view === 'accessories-menu') return 'Accessories';
  if (n.view === 'hikvision-menu') return 'HikVision';
  if (n.view === 'wireless-brand') return LABELS[n.brand] || n.brand;
  if (n.view === 'products') {
    if (n.brand) return LABELS[n.brand] || n.brand;
    if (n.sub) return LABELS[n.sub] || n.sub;
    return LABELS[n.system] || n.system;
  }
  return 'Browse';
}
