const API_URL = '/api/products';

let catalog = { categories: [], company: {} };
let productMap = {};

const $ = (id) => document.getElementById(id);

document.addEventListener('DOMContentLoaded', () => {
  $('year').textContent = new Date().getFullYear();
  $('quoteDate').valueAsDate = new Date();

  $('printButton').addEventListener('click', () => window.print());
  $('clearBtn').addEventListener('click', clearAll);
  $('retryBtn').addEventListener('click', loadProducts);
  $('searchInput').addEventListener('input', filterProducts);

  ['customerName', 'quoteDate', 'quoteNotes'].forEach((id) => {
    $(id).addEventListener('input', updatePrintMeta);
  });

  loadProducts();
});

async function loadProducts() {
  showLoading(true);
  hideError();

  try {
    const res = await fetch(API_URL);
    const data = await res.json();

    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to load products');
    }

    catalog = data;
    productMap = {};

    catalog.categories.forEach((cat) => {
      cat.items.forEach((item) => {
        productMap[item.id] = { ...item, category: cat.name, categoryId: cat.id };
      });
    });

    if (data.company) {
      $('companyName').textContent = data.company.name || 'DPCoreXLanka';
      $('companyTagline').textContent = data.company.tagline || 'Professional CCTV Solutions';
      $('printCompanyName').textContent = data.company.name || 'DPCoreXLanka';
      $('printTagline').textContent = data.company.tagline || 'Professional CCTV Solutions';
    }

    renderProductForm();
    showLoading(false);
    $('quoteForm').classList.remove('hidden');
    updateQuote();
  } catch (err) {
    console.error(err);
    showLoading(false);
    showError('Cannot load products. Run: npm start — then open http://localhost:3000');
  }
}

function renderProductForm() {
  const form = $('quoteForm');
  form.innerHTML = '';

  catalog.categories.forEach((cat) => {
    const section = document.createElement('section');
    section.className = 'category-block';
    section.dataset.category = cat.id;

    const title = document.createElement('h3');
    title.className = 'category-title';
    title.textContent = cat.name;
    section.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'product-grid';

    cat.items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'product-row';
      row.dataset.name = item.name.toLowerCase();
      row.dataset.id = item.id;

      const info = document.createElement('div');
      info.className = 'product-info';

      const nameEl = document.createElement('span');
      nameEl.className = 'product-name';
      nameEl.textContent = item.name;

      const priceEl = document.createElement('span');
      priceEl.className = 'product-price';
      priceEl.textContent = formatUnitPrice(item.price);

      info.appendChild(nameEl);
      info.appendChild(priceEl);

      const qtyWrap = document.createElement('div');
      qtyWrap.className = 'qty-control';

      const btnMinus = document.createElement('button');
      btnMinus.type = 'button';
      btnMinus.className = 'qty-btn';
      btnMinus.textContent = '−';
      btnMinus.addEventListener('click', () => adjustQty(item.id, -1));

      const input = document.createElement('input');
      input.type = 'number';
      input.id = item.id;
      input.min = '0';
      input.value = '0';
      input.inputMode = 'numeric';
      input.addEventListener('input', updateQuote);

      const btnPlus = document.createElement('button');
      btnPlus.type = 'button';
      btnPlus.className = 'qty-btn';
      btnPlus.textContent = '+';
      btnPlus.addEventListener('click', () => adjustQty(item.id, 1));

      qtyWrap.append(btnMinus, input, btnPlus);
      row.append(info, qtyWrap);
      grid.appendChild(row);
    });

    section.appendChild(grid);
    form.appendChild(section);
  });
}

function adjustQty(id, delta) {
  const input = $(id);
  if (!input) return;
  const next = Math.max(0, (parseInt(input.value, 10) || 0) + delta);
  input.value = String(next);
  updateQuote();
}

function filterProducts() {
  const q = $('searchInput').value.trim().toLowerCase();

  document.querySelectorAll('.product-row').forEach((row) => {
    const match = !q || row.dataset.name.includes(q);
    row.classList.toggle('hidden', !match);
  });

  document.querySelectorAll('.category-block').forEach((block) => {
    const visible = block.querySelectorAll('.product-row:not(.hidden)').length > 0;
    block.classList.toggle('hidden', !visible);
  });
}

function updateQuote() {
  const lines = [];
  let total = 0;
  let hasTbd = false;

  Object.keys(productMap).forEach((id) => {
    const input = $(id);
    if (!input) return;

    const qty = parseInt(input.value, 10) || 0;
    if (qty <= 0) return;

    const product = productMap[id];
    const priced = product.price != null && product.price > 0;
    const lineTotal = priced ? qty * product.price : null;

    if (priced) total += lineTotal;
    else hasTbd = true;

    lines.push({
      name: product.name,
      qty,
      unit: product.price,
      total: lineTotal,
      priced,
    });
  });

  const empty = lines.length === 0;
  $('emptyState').classList.toggle('hidden', !empty);
  $('quoteTable').classList.toggle('hidden', empty);
  $('printButton').disabled = empty;
  $('tbdNote').classList.toggle('hidden', !hasTbd);

  $('quoteBody').innerHTML = lines
    .map(
      (l) => `
    <tr>
      <td>${escapeHtml(l.name)}</td>
      <td>${l.qty}</td>
      <td>${l.priced ? formatMoney(l.unit) : 'On request'}</td>
      <td>${l.priced ? formatMoney(l.total) : '—'}</td>
    </tr>`
    )
    .join('');

  $('totalPrice').textContent = formatMoney(total);
  updatePrintMeta();
}

function updatePrintMeta() {
  const name = $('customerName').value.trim();
  const date = $('quoteDate').value;
  const notes = $('quoteNotes').value.trim();

  const parts = [];
  if (name) parts.push(`<strong>Customer:</strong> ${escapeHtml(name)}`);
  if (date) parts.push(`<strong>Date:</strong> ${formatDisplayDate(date)}`);
  if (notes) parts.push(`<strong>Notes:</strong> ${escapeHtml(notes)}`);

  $('printMeta').innerHTML = parts.length ? parts.join('<br>') : '';
  $('printMeta').classList.toggle('hidden', parts.length === 0);
}

function clearAll() {
  Object.keys(productMap).forEach((id) => {
    const input = $(id);
    if (input) input.value = '0';
  });
  $('customerName').value = '';
  $('quoteNotes').value = '';
  $('quoteDate').valueAsDate = new Date();
  $('searchInput').value = '';
  filterProducts();
  updateQuote();
}

function formatMoney(amount) {
  return `LKR ${Number(amount).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatUnitPrice(price) {
  if (price == null || price <= 0) return 'Price on request';
  return formatMoney(price);
}

function formatDisplayDate(iso) {
  try {
    return new Date(iso + 'T00:00:00').toLocaleDateString('en-LK', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

function showLoading(show) {
  $('loading').classList.toggle('hidden', !show);
}

function showError(msg) {
  $('errorMessage').textContent = msg;
  $('errorState').classList.remove('hidden');
  $('quoteForm').classList.add('hidden');
}

function hideError() {
  $('errorState').classList.add('hidden');
}
