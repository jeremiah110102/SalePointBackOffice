/* ---------- Sample data ---------- */
const sampleProducts = [
  { itemCode: 'ITEM-1001', itemName: 'Bottled Water', category: 'Beverages', sellingPrice: 25, currentStock: 30, lowStockAlert: 10 },
  { itemCode: 'ITEM-1002', itemName: 'Cotton', category: 'Supplies', sellingPrice: 60, currentStock: 7, lowStockAlert: 10 },
  { itemCode: 'ITEM-1003', itemName: 'Sample Product', category: 'General', sellingPrice: 55, currentStock: 0, lowStockAlert: 5 },
  { itemCode: 'ITEM-1004', itemName: 'Instant Coffee 3-in-1', category: 'Beverages', sellingPrice: 12, currentStock: 84, lowStockAlert: 20 },
  { itemCode: 'ITEM-1005', itemName: 'Facial Tissue', category: 'Supplies', sellingPrice: 45, currentStock: 18, lowStockAlert: 8 },
];

function daysAgoIso(n, h, m) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

const rawSampleSales = [
  { paymentMethod: 'Cash', createdAt: daysAgoIso(0, 20, 18), items: [{ itemCode: 'ITEM-1003', itemName: 'Sample Product', qty: 1, price: 55 }] },
  { paymentMethod: 'GCash', createdAt: daysAgoIso(0, 20, 15), items: [{ itemCode: 'ITEM-1002', itemName: 'Cotton', qty: 1, price: 60 }] },
  { paymentMethod: 'Card', createdAt: daysAgoIso(1, 18, 41), items: [{ itemCode: 'ITEM-1001', itemName: 'Bottled Water', qty: 4, price: 25 }, { itemCode: 'ITEM-1004', itemName: 'Instant Coffee 3-in-1', qty: 5, price: 12 }] },
  { paymentMethod: 'Cash', createdAt: daysAgoIso(2, 9, 5), items: [{ itemCode: 'ITEM-1004', itemName: 'Instant Coffee 3-in-1', qty: 10, price: 12 }] },
  { paymentMethod: 'Cash', createdAt: daysAgoIso(2, 15, 30), items: [{ itemCode: 'ITEM-1005', itemName: 'Facial Tissue', qty: 2, price: 45 }] },
  { paymentMethod: 'GCash', createdAt: daysAgoIso(3, 11, 12), items: [{ itemCode: 'ITEM-1001', itemName: 'Bottled Water', qty: 6, price: 25 }] },
  { paymentMethod: 'Card', createdAt: daysAgoIso(4, 16, 50), items: [{ itemCode: 'ITEM-1005', itemName: 'Facial Tissue', qty: 3, price: 45 }, { itemCode: 'ITEM-1002', itemName: 'Cotton', qty: 2, price: 60 }] },
  { paymentMethod: 'Cash', createdAt: daysAgoIso(5, 8, 40), items: [{ itemCode: 'ITEM-1004', itemName: 'Instant Coffee 3-in-1', qty: 8, price: 12 }] },
  { paymentMethod: 'GCash', createdAt: daysAgoIso(6, 19, 5), items: [{ itemCode: 'ITEM-1001', itemName: 'Bottled Water', qty: 3, price: 25 }, { itemCode: 'ITEM-1005', itemName: 'Facial Tissue', qty: 1, price: 45 }] },
];

function withTotals(sale, i) {
  const totalQuantity = sale.items.reduce((a, b) => a + Number(b.qty), 0);
  const totalAmount = sale.items.reduce((a, b) => a + Number(b.qty) * Number(b.price), 0);
  const d = new Date(sale.createdAt);
  const pad = n => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}${pad(i)}`;
  return { transactionNumber: `TRX-${stamp}`, createdAt: sale.createdAt, paymentMethod: sale.paymentMethod, items: sale.items, totalQuantity, totalAmount };
}
const sampleSales = rawSampleSales.map(withTotals);

/* ---------- State ---------- */
let products = JSON.parse(localStorage.getItem('sp_products')) || structuredClone(sampleProducts);
let sales = JSON.parse(localStorage.getItem('sp_sales')) || structuredClone(sampleSales);
let cart = []; // { itemCode, itemName, qty, price, maxStock }

const $ = id => document.getElementById(id);
const money = v => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(Number(v || 0));
const date = v => new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v));
const shortDay = v => new Intl.DateTimeFormat('en-PH', { weekday: 'short', day: 'numeric' }).format(new Date(v));

function save() {
  localStorage.setItem('sp_products', JSON.stringify(products));
  localStorage.setItem('sp_sales', JSON.stringify(sales));
}

function status(p) {
  if (+p.currentStock <= 0) return ['Out of stock', 'danger'];
  if (+p.currentStock <= +p.lowStockAlert) return ['Low stock', 'warning'];
  return ['Available', 'success'];
}

function toast(m) {
  $('toast').textContent = m;
  $('toast').classList.add('show');
  clearTimeout(window.t);
  window.t = setTimeout(() => $('toast').classList.remove('show'), 2200);
}

function openPage(name) {
  document.querySelectorAll('.page').forEach(x => x.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(x => x.classList.toggle('active', x.dataset.page === name));
  $(`${name}Page`).classList.add('active');
  $('pageTitle').textContent = { dashboard: 'Dashboard', products: 'Products', inventory: 'Inventory', sales: 'Sales Reports', settings: 'Settings' }[name];
  $('sidebar').classList.remove('open');
  render();
}

/* ---------- Chart helpers (dependency-free inline SVG / DOM) ---------- */
const CHART_COLORS = ['#e8871e', '#123c4d', '#2e7d5b', '#c24444', '#5b6b8c', '#c98a1d'];

function periodCutoff(period) {
  if (period === 'all' || !period) return null;
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  if (period === 'today') return cutoff;
  if (period === '7days') cutoff.setDate(cutoff.getDate() - 6);
  if (period === '30days') cutoff.setDate(cutoff.getDate() - 29);
  return cutoff;
}

function filterDashboardSales() {
  const q = ($('dashSalesSearch').value || '').toLowerCase();
  const payment = $('dashPaymentFilter').value;
  const cutoff = periodCutoff($('dashPeriodFilter').value);
  return sales.filter(s =>
    s.transactionNumber.toLowerCase().includes(q) &&
    (payment === 'all' || s.paymentMethod === payment) &&
    (!cutoff || new Date(s.createdAt) >= cutoff)
  );
}

function renderTrendChart(containerId, salesArr, days = 7) {
  const el = $(containerId);
  if (!el) return;
  const buckets = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    buckets.push({ date: d, total: 0 });
  }
  salesArr.forEach(s => {
    const sd = new Date(s.createdAt);
    sd.setHours(0, 0, 0, 0);
    const b = buckets.find(b => b.date.getTime() === sd.getTime());
    if (b) b.total += Number(s.totalAmount);
  });
  const max = Math.max(...buckets.map(b => b.total), 1);
  const w = 560, h = 200, padB = 34, padT = 16, barGap = 14;
  const barW = (w - barGap * (buckets.length + 1)) / buckets.length;
  let bars = '';
  buckets.forEach((b, i) => {
    const barH = max ? (b.total / max) * (h - padB - padT) : 0;
    const x = barGap + i * (barW + barGap);
    const y = h - padB - barH;
    bars += `<rect x="${x}" y="${y}" width="${barW}" height="${Math.max(barH, 2)}" rx="6" fill="var(--chart-bar)"><title>${money(b.total)}</title></rect>`;
    bars += `<text x="${x + barW / 2}" y="${h - 12}" text-anchor="middle" class="chart-label">${shortDay(b.date)}</text>`;
    if (b.total > 0) bars += `<text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" class="chart-value">${money(b.total)}</text>`;
  });
  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" class="trend-svg">${bars}</svg>`;
}

function renderPaymentDonut(containerId, salesArr) {
  const el = $(containerId);
  if (!el) return;
  const byMethod = {};
  salesArr.forEach(s => { byMethod[s.paymentMethod] = (byMethod[s.paymentMethod] || 0) + Number(s.totalAmount); });
  const entries = Object.entries(byMethod);
  const total = entries.reduce((a, [, v]) => a + v, 0);
  if (!total) { el.innerHTML = '<p class="empty-note">No sales yet.</p>'; return; }
  const r = 60, cx = 80, cy = 80, circumference = 2 * Math.PI * r;
  let offset = 0, circles = '', legend = '';
  entries.forEach(([label, val], i) => {
    const frac = val / total;
    const len = frac * circumference;
    const color = CHART_COLORS[i % CHART_COLORS.length];
    circles += `<circle r="${r}" cx="${cx}" cy="${cy}" fill="transparent" stroke="${color}" stroke-width="26" stroke-dasharray="${len} ${circumference - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})"><title>${label}: ${money(val)}</title></circle>`;
    legend += `<div class="legend-row"><span class="legend-dot" style="background:${color}"></span>${label}<b>${money(val)}</b></div>`;
    offset += len;
  });
  el.innerHTML = `<div class="donut-flex"><svg viewBox="0 0 160 160" class="donut-svg">${circles}</svg><div class="legend-list">${legend}</div></div>`;
}

function renderTopProducts(containerId, salesArr, limit = 5) {
  const el = $(containerId);
  if (!el) return;
  const byProduct = {};
  salesArr.forEach(s => (s.items || []).forEach(it => {
    if (!byProduct[it.itemName]) byProduct[it.itemName] = 0;
    byProduct[it.itemName] += Number(it.qty) * Number(it.price);
  }));
  const rows = Object.entries(byProduct).sort((a, b) => b[1] - a[1]).slice(0, limit);
  const max = rows.length ? rows[0][1] : 1;
  el.innerHTML = rows.map(([name, val]) => `
    <div class="rank-row">
      <div class="rank-label">${name}</div>
      <div class="rank-bar-track"><div class="rank-bar-fill" style="width:${(val / max) * 100}%"></div></div>
      <div class="rank-value">${money(val)}</div>
    </div>`).join('') || '<p class="empty-note">No sales yet.</p>';
}

function renderCharts() {
  const dashFiltered = filterDashboardSales();
  renderTrendChart('dashTrendChart', dashFiltered, 7);
  renderTopProducts('dashTopProducts', dashFiltered, 5);
  const period = $('dashPeriodFilter').value;
  const periodLabel = { all: 'all-time', today: "today's", '7days': 'last 7 days', '30days': 'last 30 days' }[period];
  $('dashTrendScope').textContent = 'Last 7 days';
  $('dashTopScope').textContent = `By revenue, ${periodLabel}`;

  renderTrendChart('trendChart', sales, 7);
  renderPaymentDonut('paymentDonut', sales);
  renderTopProducts('topProductsChart', sales, 5);
}

/* ---------- Page renderers ---------- */
function dashboard() {
  const total = sales.reduce((a, b) => a + (+b.totalAmount), 0);
  const low = products.filter(p => +p.currentStock <= +p.lowStockAlert);
  $('totalSales').textContent = money(total);
  $('totalProducts').textContent = products.length;
  $('lowStockCount').textContent = low.length;
  $('transactionCount').textContent = sales.length;

  const filtered = filterDashboardSales();
  $('recentTransactions').innerHTML = filtered.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8).map(s => `<tr><td>${s.transactionNumber}</td><td>${date(s.createdAt)}</td><td>${s.paymentMethod}</td><td><b>${money(s.totalAmount)}</b></td><td><button class="action-btn" onclick="viewReceipt('${s.transactionNumber}')">View</button></td></tr>`).join('') || '<tr><td colspan="5">No transactions match this filter.</td></tr>';

  $('lowStockList').innerHTML = low.map(p => `<div class="stock-row"><div><b>${p.itemName}</b><br><small>${p.itemCode}</small></div><span class="badge ${status(p)[1]}">${p.currentStock} left</span></div>`).join('') || '<p>No low-stock products.</p>';
}

function renderDashProducts() {
  const q = ($('dashProductSearch').value || '').toLowerCase();
  const rows = products.filter(p => p.itemName.toLowerCase().includes(q) || p.itemCode.toLowerCase().includes(q));
  $('dashProductsTable').innerHTML = rows.map(p => `<tr><td>${p.itemCode}</td><td><b>${p.itemName}</b></td><td>${p.category}</td><td>${money(p.sellingPrice)}</td><td>${p.currentStock}</td><td><span class="badge ${status(p)[1]}">${status(p)[0]}</span></td></tr>`).join('') || '<tr><td colspan="6">No products found.</td></tr>';
}

function categories() {
  const el = $('categoryFilter'), old = el.value || 'all', list = [...new Set(products.map(p => p.category))].sort();
  el.innerHTML = '<option value="all">All categories</option>' + list.map(x => `<option>${x}</option>`).join('');
  el.value = list.includes(old) ? old : 'all';
}

function renderProducts() {
  categories();
  const q = $('productSearch').value.toLowerCase(), cat = $('categoryFilter').value;
  const rows = products.filter(p => (p.itemName.toLowerCase().includes(q) || p.itemCode.toLowerCase().includes(q)) && (cat === 'all' || p.category === cat));
  const filtersActive = q.length > 0 || cat !== 'all';
  $('productCountNote').textContent = filtersActive
    ? `Showing ${rows.length} of ${products.length} products — filters are active.`
    : `Showing all ${products.length} products.`;
  $('productCountNote').classList.toggle('filter-active', filtersActive);
  $('productsTable').innerHTML = rows.map(p => `<tr><td>${p.itemCode}</td><td><b>${p.itemName}</b></td><td>${p.category}</td><td>${money(p.sellingPrice)}</td><td>${p.currentStock}</td><td><span class="badge ${status(p)[1]}">${status(p)[0]}</span></td><td><button class="action-btn" onclick="editProduct('${p.itemCode}')">Edit</button><button class="action-btn delete" onclick="deleteProduct('${p.itemCode}')">Delete</button></td></tr>`).join('') || '<tr><td colspan="7">No products found.</td></tr>';
}

function renderInventory() {
  const q = $('inventorySearch').value.toLowerCase(), f = $('stockFilter').value;
  const rows = products.filter(p => {
    const s = status(p)[0];
    return (p.itemName.toLowerCase().includes(q) || p.itemCode.toLowerCase().includes(q)) && (f === 'all' || (f === 'low' && s === 'Low stock') || (f === 'out' && s === 'Out of stock') || (f === 'available' && s === 'Available'));
  });
  $('inventoryTable').innerHTML = rows.map(p => `<tr><td><b>${p.itemName}</b><br><small>${p.itemCode}</small></td><td>${p.currentStock}</td><td>${p.lowStockAlert}</td><td><span class="badge ${status(p)[1]}">${status(p)[0]}</span></td><td><div class="adjust-box"><input type="number" min="1" value="1" id="adj-${p.itemCode}"><button class="action-btn" onclick="adjust('${p.itemCode}',1)">+</button><button class="action-btn delete" onclick="adjust('${p.itemCode}',-1)">−</button></div></td></tr>`).join('') || '<tr><td colspan="5">No inventory found.</td></tr>';
}

function renderSales() {
  const total = sales.reduce((a, b) => a + (+b.totalAmount), 0), cash = sales.filter(s => s.paymentMethod === 'Cash').reduce((a, b) => a + (+b.totalAmount), 0);
  $('salesTotal').textContent = money(total);
  $('cashSales').textContent = money(cash);
  $('digitalSales').textContent = money(total - cash);
  const q = $('salesSearch').value.toLowerCase(), p = $('paymentFilter').value;
  const rows = sales.filter(s => s.transactionNumber.toLowerCase().includes(q) && (p === 'all' || s.paymentMethod === p));
  $('salesTable').innerHTML = rows.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(s => `<tr><td>${s.transactionNumber}</td><td>${date(s.createdAt)}</td><td>${s.totalQuantity}</td><td>${s.paymentMethod}</td><td><b>${money(s.totalAmount)}</b></td><td><button class="action-btn" onclick="viewReceipt('${s.transactionNumber}')">View</button></td></tr>`).join('') || '<tr><td colspan="6">No sales found.</td></tr>';
}

function render() {
  dashboard();
  renderDashProducts();
  renderProducts();
  renderInventory();
  renderSales();
  renderCharts();
}

/* ---------- Product modal ---------- */
function openModal(p) {
  $('productModal').classList.remove('hidden');
  $('productForm').reset();
  $('itemCode').disabled = false;
  if (p) {
    $('modalTitle').textContent = 'Edit Product';
    $('editCode').value = p.itemCode;
    $('itemCode').value = p.itemCode;
    $('itemCode').disabled = true;
    $('itemName').value = p.itemName;
    $('category').value = p.category;
    $('sellingPrice').value = p.sellingPrice;
    $('currentStock').value = p.currentStock;
    $('lowStockAlert').value = p.lowStockAlert;
  } else {
    $('modalTitle').textContent = 'Add Product';
    $('editCode').value = '';
  }
}
function closeModal() {
  $('productModal').classList.add('hidden');
  $('productForm').reset();
  $('itemCode').disabled = false;
}
window.editProduct = code => openModal(products.find(p => p.itemCode === code));
window.deleteProduct = code => {
  if (confirm('Delete this product?')) {
    products = products.filter(p => p.itemCode !== code);
    save(); render(); toast('Product deleted');
  }
};
window.adjust = (code, d) => {
  const p = products.find(x => x.itemCode === code), n = Math.max(1, +$(`adj-${code}`).value || 1);
  p.currentStock = Math.max(0, +p.currentStock + n * d);
  save(); render(); toast('Stock updated');
};

/* ---------- New Sale flow ---------- */
function openSaleModal() {
  cart = [];
  $('saleModal').classList.remove('hidden');
  $('salePickSearch').value = '';
  renderPickList();
  renderCart();
}
function closeSaleModal() { $('saleModal').classList.add('hidden'); }

function renderPickList() {
  const q = $('salePickSearch').value.toLowerCase();
  const rows = products.filter(p => +p.currentStock > 0 && (p.itemName.toLowerCase().includes(q) || p.itemCode.toLowerCase().includes(q)));
  $('salePickList').innerHTML = rows.map(p => `<div class="pick-row"><div><b>${p.itemName}</b><br><small>${p.itemCode} · ${money(p.sellingPrice)} · ${p.currentStock} in stock</small></div><button class="action-btn" onclick="addToCart('${p.itemCode}')">Add</button></div>`).join('') || '<p class="empty-note">No products match.</p>';
}

window.addToCart = code => {
  const p = products.find(x => x.itemCode === code);
  const existing = cart.find(c => c.itemCode === code);
  const inCart = existing ? existing.qty : 0;
  if (inCart + 1 > +p.currentStock) return toast('Not enough stock');
  if (existing) existing.qty += 1;
  else cart.push({ itemCode: p.itemCode, itemName: p.itemName, qty: 1, price: p.sellingPrice, maxStock: +p.currentStock });
  renderCart();
};
window.cartQty = (code, delta) => {
  const c = cart.find(x => x.itemCode === code);
  const next = c.qty + delta;
  if (next <= 0) { cart = cart.filter(x => x.itemCode !== code); }
  else if (next > c.maxStock) { toast('Not enough stock'); }
  else { c.qty = next; }
  renderCart();
};
window.removeFromCart = code => { cart = cart.filter(x => x.itemCode !== code); renderCart(); };

function renderCart() {
  $('cartTable').innerHTML = cart.map(c => `<tr>
      <td>${c.itemName}</td>
      <td><div class="adjust-box"><button class="action-btn" onclick="cartQty('${c.itemCode}',-1)">−</button><span class="qty-num">${c.qty}</span><button class="action-btn" onclick="cartQty('${c.itemCode}',1)">+</button></div></td>
      <td>${money(c.price)}</td>
      <td><b>${money(c.price * c.qty)}</b></td>
      <td><button class="action-btn delete" onclick="removeFromCart('${c.itemCode}')">Remove</button></td>
    </tr>`).join('') || '<tr><td colspan="5">Cart is empty. Add products from the left.</td></tr>';
  const total = cart.reduce((a, b) => a + b.price * b.qty, 0);
  $('cartTotal').textContent = money(total);
}

function completeSale() {
  if (!cart.length) return toast('Add at least one item');
  cart.forEach(c => {
    const p = products.find(x => x.itemCode === c.itemCode);
    p.currentStock = Math.max(0, +p.currentStock - c.qty);
  });
  const items = cart.map(c => ({ itemCode: c.itemCode, itemName: c.itemName, qty: c.qty, price: c.price }));
  const totalQuantity = items.reduce((a, b) => a + b.qty, 0);
  const totalAmount = items.reduce((a, b) => a + b.qty * b.price, 0);
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const transactionNumber = `TRX-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const sale = { transactionNumber, createdAt: now.toISOString(), paymentMethod: $('salePaymentMethod').value, items, totalQuantity, totalAmount };
  sales.push(sale);
  save();
  closeSaleModal();
  render();
  toast('Sale completed');
  viewReceipt(transactionNumber);
}

/* ---------- Receipt ---------- */
window.viewReceipt = transactionNumber => {
  const s = sales.find(x => x.transactionNumber === transactionNumber);
  if (!s) return;
  const settings = JSON.parse(localStorage.getItem('sp_settings') || 'null') || { name: $('storeName').value, address: $('storeAddress').value, phone: $('storePhone').value };
  const itemsHtml = (s.items || []).map(it => `<tr><td>${it.itemName}</td><td>${it.qty}</td><td>${money(it.price)}</td><td>${money(it.qty * it.price)}</td></tr>`).join('');
  $('receiptContent').innerHTML = `
    <div class="receipt-header">
      <h4>${settings.name || 'SalePoint Store'}</h4>
      <p>${settings.address || ''}</p>
      <p>${settings.phone || ''}</p>
    </div>
    <div class="receipt-meta">
      <div><span>Receipt No.</span><b>${s.transactionNumber}</b></div>
      <div><span>Date</span><b>${date(s.createdAt)}</b></div>
      <div><span>Payment</span><b>${s.paymentMethod}</b></div>
    </div>
    <table class="receipt-table">
      <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Subtotal</th></tr></thead>
      <tbody>${itemsHtml || '<tr><td colspan="4">No item details recorded.</td></tr>'}</tbody>
    </table>
    <div class="receipt-total"><span>Total</span><b>${money(s.totalAmount)}</b></div>
    <p class="receipt-thanks">Thank you for your purchase!</p>`;
  $('receiptModal').classList.remove('hidden');
};
function closeReceiptModal() { $('receiptModal').classList.add('hidden'); }

/* ---------- CSV export ---------- */
function csv(name, rows) {
  const text = rows.map(r => r.map(v => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n');
  const blob = new Blob([text], { type: 'text/csv' }), url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}

/* ---------- Wiring ---------- */
document.querySelectorAll('.nav-item').forEach(x => x.onclick = () => openPage(x.dataset.page));
document.querySelectorAll('[data-open]').forEach(x => x.onclick = () => openPage(x.dataset.open));
$('menuBtn').onclick = () => $('sidebar').classList.toggle('open');
$('addProductBtn').onclick = () => openModal();
$('closeModalBtn').onclick = closeModal;
$('cancelModalBtn').onclick = closeModal;
$('clearProductFiltersBtn').onclick = () => { $('productSearch').value = ''; $('categoryFilter').value = 'all'; render(); };

$('productForm').onsubmit = e => {
  e.preventDefault();
  const edit = $('editCode').value, code = $('itemCode').value.trim();
  const p = { itemCode: code, itemName: $('itemName').value.trim(), category: $('category').value.trim(), sellingPrice: +$('sellingPrice').value, currentStock: +$('currentStock').value, lowStockAlert: +$('lowStockAlert').value };
  if (!edit && products.some(x => x.itemCode === code)) return toast('Item code already exists');
  if (edit) products[products.findIndex(x => x.itemCode === edit)] = p;
  else products.push(p);
  save(); closeModal(); render(); toast(edit ? 'Product updated' : 'Product added');
};

['productSearch', 'inventorySearch', 'salesSearch', 'dashSalesSearch', 'dashProductSearch'].forEach(id => $(id).oninput = render);
['categoryFilter', 'stockFilter', 'paymentFilter', 'dashPaymentFilter', 'dashPeriodFilter'].forEach(id => $(id).onchange = render);

$('exportInventoryBtn').onclick = () => csv('salepoint_inventory.csv', [['Code', 'Name', 'Category', 'Stock', 'Alert', 'Price'], ...products.map(p => [p.itemCode, p.itemName, p.category, p.currentStock, p.lowStockAlert, p.sellingPrice])]);
$('exportSalesBtn').onclick = () => csv('salepoint_sales.csv', [['Receipt', 'Date', 'Payment', 'Items', 'Total'], ...sales.map(s => [s.transactionNumber, s.createdAt, s.paymentMethod, s.totalQuantity, s.totalAmount])]);

$('storeForm').onsubmit = e => {
  e.preventDefault();
  localStorage.setItem('sp_settings', JSON.stringify({ name: $('storeName').value, address: $('storeAddress').value, phone: $('storePhone').value }));
  toast('Settings saved');
};
$('loadSampleBtn').onclick = () => { products = structuredClone(sampleProducts); sales = structuredClone(sampleSales); save(); render(); toast('Sample data loaded'); };
$('resetDataBtn').onclick = () => { if (confirm('Reset all data?')) { products = []; sales = []; save(); render(); toast('All data reset'); } };

$('newSaleBtn').onclick = openSaleModal;
$('closeSaleModalBtn').onclick = closeSaleModal;
$('cancelSaleBtn').onclick = closeSaleModal;
$('completeSaleBtn').onclick = completeSale;
$('salePickSearch').oninput = renderPickList;

$('closeReceiptModalBtn').onclick = closeReceiptModal;
$('closeReceiptBtn').onclick = closeReceiptModal;
$('printReceiptBtn').onclick = () => window.print();

const settings = JSON.parse(localStorage.getItem('sp_settings') || 'null');
if (settings) { $('storeName').value = settings.name || ''; $('storeAddress').value = settings.address || ''; $('storePhone').value = settings.phone || ''; }

$('todayText').textContent = new Intl.DateTimeFormat('en-PH', { dateStyle: 'full' }).format(new Date());
save();
render();