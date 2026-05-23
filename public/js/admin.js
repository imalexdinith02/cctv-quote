let allProducts = [];
let allOrders = [];

(async function init() {
  const user = await checkAuth();
  if (!user) return (window.location.href = '/');
  if (user.role !== 'admin') return (window.location.href = '/quote');
  document.getElementById('adminUser').textContent = user.username;

  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));
  document.getElementById('addProductBtn').addEventListener('click', () => openProductModal());
  document.getElementById('cancelModal').addEventListener('click', closeProductModal);
  document.getElementById('productModal').addEventListener('click', (e) => { if (e.target.id === 'productModal') closeProductModal(); });
  document.getElementById('productForm').addEventListener('submit', saveProduct);
  document.getElementById('adminSearch').addEventListener('input', renderProducts);
  document.getElementById('orderSearch').addEventListener('input', renderOrders);
  document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
  document.getElementById('closeOrderModal').addEventListener('click', () => document.getElementById('orderModal').classList.add('hidden'));
  document.getElementById('btnUploadLogo').addEventListener('click', () => uploadAsset('logo', 'uploadLogo'));
  document.getElementById('btnUploadName').addEventListener('click', () => uploadAsset('name', 'uploadName'));

  await Promise.all([loadProducts(), loadOrders(), loadSettings(), refreshAssetPreviews()]);
})();

function switchTab(tab) {
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
  document.getElementById('tab-products').classList.toggle('hidden', tab !== 'products');
  document.getElementById('tab-settings').classList.toggle('hidden', tab !== 'settings');
  document.getElementById('tab-orders').classList.toggle('hidden', tab !== 'orders');
}

async function loadOrders() {
  const { quotations } = await api('/api/admin/quotations');
  allOrders = quotations;
  renderOrders();
}

function renderOrders() {
  const q = document.getElementById('orderSearch').value.toLowerCase();
  const tbody = document.getElementById('ordersTableBody');
  const filtered = allOrders.filter((o) =>
    !q || o.quote_id.toLowerCase().includes(q) || (o.customer_name || '').toLowerCase().includes(q)
  );

  tbody.innerHTML = filtered.map((o) => `
    <tr>
      <td><strong>${escapeHtml(o.quote_id)}</strong></td>
      <td>${escapeHtml(o.customer_name)}</td>
      <td>${escapeHtml(o.customer_phone || '—')}</td>
      <td>${escapeHtml(o.quote_date)}</td>
      <td>${formatMoney(o.grand_total)}</td>
      <td>${escapeHtml(o.created_by || '—')}</td>
      <td><button class="btn btn-ghost btn-sm" data-qid="${escapeHtml(o.quote_id)}" onclick="viewOrder(this.getAttribute('data-qid'))">View</button></td>
    </tr>`).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--text-dim)">No quotations yet</td></tr>';
}

async function viewOrder(quoteId) {
  const { quotation: o } = await api('/api/admin/quotations/' + encodeURIComponent(quoteId));
  const items = JSON.parse(o.items_json || '[]');
  document.getElementById('orderModalTitle').textContent = o.quote_id;
  document.getElementById('orderModalBody').innerHTML = `
    <p><strong>Customer:</strong> ${escapeHtml(o.customer_name)}</p>
    <p><strong>Address:</strong> ${escapeHtml(o.customer_address || '—')}</p>
    <p><strong>Phone:</strong> ${escapeHtml(o.customer_phone || '—')}</p>
    <p><strong>Date:</strong> ${escapeHtml(o.quote_date)} · <strong>By:</strong> ${escapeHtml(o.created_by)}</p>
    <table class="data-table" style="margin-top:12px">
      <thead><tr><th>Item</th><th>Qty</th><th>Price</th></tr></thead>
      <tbody>${items.map((i) => `<tr><td>${escapeHtml(i.name)}</td><td>${i.qty}</td><td>${i.price != null ? formatMoney(i.price) : '—'}</td></tr>`).join('')}</tbody>
    </table>
    <p style="margin-top:12px"><strong>Subtotal:</strong> ${formatMoney(o.subtotal)}
    ${o.discount_value > 0 ? ` · <strong>Discount:</strong> ${o.discount_type === 'percent' ? o.discount_value + '%' : formatMoney(o.discount_value)}` : ''}
    ${o.labour_charge > 0 ? ` · <strong>Labour:</strong> ${formatMoney(o.labour_charge)}` : ''}
    · <strong>Grand Total:</strong> ${formatMoney(o.grand_total)}</p>`;
  document.getElementById('orderModal').classList.remove('hidden');
}

async function loadProducts() {
  const { products } = await api('/api/admin/products');
  allProducts = products;
  renderProducts();
}

function renderProducts() {
  const q = document.getElementById('adminSearch').value.toLowerCase();
  const tbody = document.getElementById('productTableBody');
  tbody.innerHTML = allProducts
    .filter((p) => !q || p.name.toLowerCase().includes(q))
    .map((p) => `
    <tr>
      <td>${escapeHtml(p.name)}</td>
      <td>${p.system_type}</td>
      <td>${p.brand || '—'}</td>
      <td>${p.price != null ? formatMoney(p.price) : 'On request'}</td>
      <td>${p.availability}</td>
      <td>
        <button class="btn btn-ghost btn-sm" onclick="openProductModal(${p.id})">Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteProduct(${p.id})">Hide</button>
      </td>
    </tr>`).join('');
}

function openProductModal(id) {
  document.getElementById('productModal').classList.remove('hidden');
  document.getElementById('modalTitle').textContent = id ? 'Edit Product' : 'Add Product';
  const p = id ? allProducts.find((x) => x.id === id) : null;
  document.getElementById('pf_id').value = p?.id || '';
  document.getElementById('pf_name').value = p?.name || '';
  document.getElementById('pf_system_type').value = p?.system_type || 'wired';
  document.getElementById('pf_brand').value = p?.brand || '';
  document.getElementById('pf_sub_category').value = p?.sub_category || 'cameras';
  document.getElementById('pf_price').value = p?.price ?? '';
  document.getElementById('pf_availability').value = p?.availability || 'YES';
  document.getElementById('pf_active').value = p?.active !== undefined ? String(p.active) : '1';
  document.getElementById('pf_description').value = p?.description || '';
}

function closeProductModal() { document.getElementById('productModal').classList.add('hidden'); }

async function saveProduct(e) {
  e.preventDefault();
  const id = document.getElementById('pf_id').value;
  const body = {
    name: document.getElementById('pf_name').value,
    system_type: document.getElementById('pf_system_type').value,
    brand: document.getElementById('pf_brand').value || null,
    sub_category: document.getElementById('pf_sub_category').value,
    price: document.getElementById('pf_price').value,
    availability: document.getElementById('pf_availability').value,
    active: document.getElementById('pf_active').value === '1',
    description: document.getElementById('pf_description').value,
  };
  if (id) await api(`/api/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(body) });
  else await api('/api/admin/products', { method: 'POST', body: JSON.stringify(body) });
  closeProductModal();
  await loadProducts();
}

async function deleteProduct(id) {
  if (!confirm('Hide this product?')) return;
  await api(`/api/admin/products/${id}`, { method: 'DELETE' });
  await loadProducts();
}

async function loadSettings() {
  const { settings } = await api('/api/settings');
  Object.keys(settings).forEach((k) => {
    const el = document.getElementById('set_' + k);
    if (el) el.value = settings[k];
  });
}

async function refreshAssetPreviews() {
  try {
    const { assets } = await api('/api/assets');
    setPreview('previewLogo', assets.logo, assets.logoFound);
    setPreview('previewName', assets.name, assets.nameFound);
    if (assets.logo) {
      const el = document.getElementById('set_logo_image');
      if (el) el.value = assets.logo;
    }
    if (assets.name) {
      const el = document.getElementById('set_company_name_image');
      if (el) el.value = assets.name;
    }
  } catch (e) {
    console.warn('Asset preview failed', e);
  }
}

function setPreview(containerId, url, found) {
  const box = document.getElementById(containerId);
  if (!box) return;
  if (found && url) {
    const isSvg = url.toLowerCase().endsWith('.svg');
    box.innerHTML = `<img src="${url}?t=${Date.now()}" alt="Preview">`;
    if (isSvg) {
      box.innerHTML += '<p class="upload-warn">SVG preview only — upload JPG/PNG for best PDF quality</p>';
    }
  } else {
    box.innerHTML = '<span>Not uploaded yet — choose JPG/PNG and click Upload</span>';
  }
}

async function uploadAsset(slot, inputId) {
  const input = document.getElementById(inputId);
  if (!input.files || !input.files[0]) {
    alert('Choose an image file first.');
    return;
  }
  const form = new FormData();
  form.append('image', input.files[0]);
  try {
    const res = await fetch(`/api/admin/upload/${slot}`, {
      method: 'POST',
      credentials: 'same-origin',
      body: form,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed');
    await refreshAssetPreviews();
    alert('Image uploaded successfully.');
    input.value = '';
  } catch (e) {
    alert('Upload failed: ' + e.message);
  }
}

async function saveSettings() {
  const body = {};
  document.querySelectorAll('[id^="set_"]').forEach((el) => {
    body[el.id.replace('set_', '')] = el.value;
  });
  await api('/api/settings', { method: 'PUT', body: JSON.stringify(body) });
  alert('Settings saved.');
}
