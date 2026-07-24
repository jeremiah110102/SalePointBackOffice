/* ---------- Firebase ---------- */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore, collection, doc, getDocs, setDoc, deleteDoc, updateDoc,
  onSnapshot, writeBatch, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAyBrO2bU5I2vVuupu70kk5jI-4BMgIlEo",
  authDomain: "salepoint-47bd4.firebaseapp.com",
  projectId: "salepoint-47bd4",
  storageBucket: "salepoint-47bd4.firebasestorage.app",
  messagingSenderId: "380860833154",
  appId: "1:380860833154:web:7402705ba8ae8cd79f439b"
};

const fbApp = initializeApp(firebaseConfig);
const db = getFirestore(fbApp);

const productsCol = collection(db, 'items');
const salesCol = collection(db, 'transactions');
const settingsDocRef = doc(db, 'settings', 'store');

/* ---------- Sample data ---------- */
const sampleProducts = [
  { itemCode: 'ITEM-1001', itemName: 'Bottled Water', category: 'Beverages', barcode: '1001', cost: 15, sellingPrice: 25, currentStock: 30, lowStockAlert: 10, soldBy: 'Each', trackStock: true, identifierType: 'Auto-generated', itemColor: 4283215696, itemShape: 'Circle' },
  { itemCode: 'ITEM-1002', itemName: 'Cotton', category: 'Supplies', barcode: '1002', cost: 40, sellingPrice: 60, currentStock: 7, lowStockAlert: 10, soldBy: 'Each', trackStock: true, identifierType: 'Auto-generated', itemColor: 4294967295, itemShape: 'Square' },
  { itemCode: 'ITEM-1003', itemName: 'Sample Product', category: 'General', barcode: '1003', cost: 35, sellingPrice: 55, currentStock: 0, lowStockAlert: 5, soldBy: 'Each', trackStock: true, identifierType: 'Auto-generated', itemColor: 4280391411, itemShape: 'Square' },
  { itemCode: 'ITEM-1004', itemName: 'Instant Coffee 3-in-1', category: 'Beverages', barcode: '1004', cost: 8, sellingPrice: 12, currentStock: 84, lowStockAlert: 20, soldBy: 'Each', trackStock: true, identifierType: 'Auto-generated', itemColor: 4287349578, itemShape: 'Circle' },
  { itemCode: 'ITEM-1005', itemName: 'Facial Tissue', category: 'Supplies', barcode: '1005', cost: 30, sellingPrice: 45, currentStock: 18, lowStockAlert: 8, soldBy: 'Each', trackStock: true, identifierType: 'Auto-generated', itemColor: 4294967295, itemShape: 'Square' },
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
let products = [];
let sales = [];
let cart = []; // { itemCode, itemName, qty, price, maxStock }
let storeSettings = {};

const $ = id => document.getElementById(id);
const money = v => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(Number(v || 0));
const date = v => new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v));
const shortDay = v => new Intl.DateTimeFormat('en-PH', { weekday: 'short', day: 'numeric' }).format(new Date(v));

function status(p) {
  if (p.trackStock === false) return ['Not tracked', 'success'];
  if (+p.currentStock <= 0) return ['Out of stock', 'danger'];
  if (+p.currentStock <= +p.lowStockAlert) return ['Low stock', 'warning'];
  return ['Available', 'success'];
}

// Colors are stored as Android-style ARGB int64 values (e.g. 4280391411), matching the mobile app's schema.
function hexToColorInt(hex) {
  const clean = (hex || '#ffffff').replace('#', '');
  const r = parseInt(clean.substr(0, 2), 16) || 0;
  const g = parseInt(clean.substr(2, 2), 16) || 0;
  const b = parseInt(clean.substr(4, 2), 16) || 0;
  return ((0xff << 24) | (r << 16) | (g << 8) | b) >>> 0;
}
function colorIntToHex(v) {
  const n = Number(v) >>> 0;
  const r = (n >> 16) & 0xff, g = (n >> 8) & 0xff, b = n & 0xff;
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}
function genItemCode() { return `ITEM-${Date.now()}`; }
function swatch(p) {
  const hex = colorIntToHex(p.itemColor || 4294967295);
  const radius = p.itemShape === 'Circle' ? '50%' : (p.itemShape === 'Square' ? '4px' : '2px');
  return `<span class="item-swatch" style="background:${hex};border-radius:${radius}" title="${p.itemShape || ''}"></span>`;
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
  const low = products.filter(p => p.trackStock !== false && +p.currentStock <= +p.lowStockAlert);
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
  const rows = products.filter(p => p.itemName.toLowerCase().includes(q) || p.itemCode.toLowerCase().includes(q) || (p.barcode || '').toLowerCase().includes(q));
  $('dashProductsTable').innerHTML = rows.map(p => `<tr><td>${p.itemCode}</td><td>${swatch(p)}<b>${p.itemName}</b></td><td>${p.category}</td><td>${money(p.sellingPrice)}</td><td>${p.trackStock === false ? '—' : p.currentStock}</td><td><span class="badge ${status(p)[1]}">${status(p)[0]}</span></td></tr>`).join('') || '<tr><td colspan="6">No products found.</td></tr>';
}

function categories() {
  const el = $('categoryFilter'), old = el.value || 'all', list = [...new Set(products.map(p => p.category))].sort();
  el.innerHTML = '<option value="all">All categories</option>' + list.map(x => `<option>${x}</option>`).join('');
  el.value = list.includes(old) ? old : 'all';
}

function renderProducts() {
  categories();
  const q = $('productSearch').value.toLowerCase(), cat = $('categoryFilter').value;
  const rows = products.filter(p => (p.itemName.toLowerCase().includes(q) || p.itemCode.toLowerCase().includes(q) || (p.barcode || '').toLowerCase().includes(q)) && (cat === 'all' || p.category === cat));
  const filtersActive = q.length > 0 || cat !== 'all';
  $('productCountNote').textContent = filtersActive
    ? `Showing ${rows.length} of ${products.length} products — filters are active.`
    : `Showing all ${products.length} products.`;
  $('productCountNote').classList.toggle('filter-active', filtersActive);
  $('productsTable').innerHTML = rows.map(p => `<tr><td>${p.itemCode}${p.barcode ? `<br><small>Barcode: ${p.barcode}</small>` : ''}</td><td>${swatch(p)}<b>${p.itemName}</b></td><td>${p.category}</td><td>${money(p.sellingPrice)}</td><td>${p.trackStock === false ? '—' : p.currentStock}</td><td><span class="badge ${status(p)[1]}">${status(p)[0]}</span></td><td><button class="action-btn" onclick="editProduct('${p.itemCode}')">Edit</button><button class="action-btn delete" onclick="deleteProduct('${p.itemCode}')">Delete</button></td></tr>`).join('') || '<tr><td colspan="7">No products found.</td></tr>';
}

function renderInventory() {
  const q = $('inventorySearch').value.toLowerCase(), f = $('stockFilter').value;
  const rows = products.filter(p => {
    const s = status(p)[0];
    return (p.itemName.toLowerCase().includes(q) || p.itemCode.toLowerCase().includes(q) || (p.barcode || '').toLowerCase().includes(q)) && (f === 'all' || (f === 'low' && s === 'Low stock') || (f === 'out' && s === 'Out of stock') || (f === 'available' && s === 'Available'));
  });
  $('inventoryTable').innerHTML = rows.map(p => `<tr><td>${swatch(p)}<b>${p.itemName}</b><br><small>${p.itemCode}</small></td><td>${p.trackStock === false ? 'Not tracked' : p.currentStock}</td><td>${p.trackStock === false ? '—' : p.lowStockAlert}</td><td><span class="badge ${status(p)[1]}">${status(p)[0]}</span></td><td>${p.trackStock === false ? '<span class="muted">Stock not tracked</span>' : `<div class="adjust-box"><input type="number" min="1" value="1" id="adj-${p.itemCode}"><button class="action-btn" onclick="adjust('${p.itemCode}',1)">+</button><button class="action-btn delete" onclick="adjust('${p.itemCode}',-1)">−</button></div>`}</td></tr>`).join('') || '<tr><td colspan="5">No inventory found.</td></tr>';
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
  $('trackStock').checked = true;
  $('currentStock').disabled = false;
  $('lowStockAlert').disabled = false;
  if (p) {
    $('modalTitle').textContent = 'Edit Product';
    $('editCode').value = p.itemCode;
    $('itemCode').value = p.itemCode;
    $('barcode').value = p.barcode || '';
    $('itemName').value = p.itemName;
    $('category').value = p.category;
    $('cost').value = p.cost ?? 0;
    $('sellingPrice').value = p.sellingPrice;
    $('currentStock').value = p.currentStock;
    $('lowStockAlert').value = p.lowStockAlert;
    $('soldBy').value = p.soldBy || 'Each';
    $('trackStock').checked = p.trackStock !== false;
    $('itemColor').value = colorIntToHex(p.itemColor || 4294967295);
    $('itemShape').value = p.itemShape || 'Square';
  } else {
    $('modalTitle').textContent = 'Add Product';
    $('editCode').value = '';
    $('itemCode').value = genItemCode();
    $('itemColor').value = '#e8871e';
    $('itemShape').value = 'Square';
    $('soldBy').value = 'Each';
  }
  toggleStockFields();
}
function toggleStockFields() {
  const on = $('trackStock').checked;
  $('currentStock').disabled = !on;
  $('lowStockAlert').disabled = !on;
}
function closeModal() {
  $('productModal').classList.add('hidden');
  $('productForm').reset();
}
window.editProduct = code => openModal(products.find(p => p.itemCode === code));

window.deleteProduct = async code => {
  if (!confirm('Delete this product?')) return;
  try {
    await deleteDoc(doc(db, 'products', code));
    toast('Product deleted');
  } catch (e) {
    console.error(e);
    toast('Failed to delete product');
  }
};

window.adjust = async (code, d) => {
  const p = products.find(x => x.itemCode === code);
  const n = Math.max(1, +$(`adj-${code}`).value || 1);
  const newStock = Math.max(0, +p.currentStock + n * d);
  try {
    await updateDoc(doc(db, 'products', code), { currentStock: newStock });
    toast('Stock updated');
  } catch (e) {
    console.error(e);
    toast('Failed to update stock');
  }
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
  const rows = products.filter(p => (p.trackStock === false || +p.currentStock > 0) && (p.itemName.toLowerCase().includes(q) || p.itemCode.toLowerCase().includes(q) || (p.barcode || '').toLowerCase().includes(q)));
  $('salePickList').innerHTML = rows.map(p => `<div class="pick-row"><div>${swatch(p)}<b>${p.itemName}</b><br><small>${p.itemCode} · ${money(p.sellingPrice)} · ${p.trackStock === false ? 'not tracked' : p.currentStock + ' in stock'}</small></div><button class="action-btn" onclick="addToCart('${p.itemCode}')">Add</button></div>`).join('') || '<p class="empty-note">No products match.</p>';
}

window.addToCart = code => {
  const p = products.find(x => x.itemCode === code);
  const existing = cart.find(c => c.itemCode === code);
  const inCart = existing ? existing.qty : 0;
  const maxStock = p.trackStock === false ? Infinity : +p.currentStock;
  if (inCart + 1 > maxStock) return toast('Not enough stock');
  if (existing) existing.qty += 1;
  else cart.push({ itemCode: p.itemCode, itemName: p.itemName, qty: 1, price: p.sellingPrice, maxStock, trackStock: p.trackStock !== false });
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

async function completeSale() {
  if (!cart.length) return toast('Add at least one item');
  try {
    const batch = writeBatch(db);
    cart.forEach(c => {
      if (!c.trackStock) return;
      const p = products.find(x => x.itemCode === c.itemCode);
      const newStock = Math.max(0, +p.currentStock - c.qty);
      batch.update(doc(db, 'products', c.itemCode), { currentStock: newStock });
    });
    const items = cart.map(c => ({ itemCode: c.itemCode, itemName: c.itemName, qty: c.qty, price: c.price }));
    const totalQuantity = items.reduce((a, b) => a + b.qty, 0);
    const totalAmount = items.reduce((a, b) => a + b.qty * b.price, 0);
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const transactionNumber = `TRX-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const sale = { transactionNumber, createdAt: now.toISOString(), paymentMethod: $('salePaymentMethod').value, items, totalQuantity, totalAmount };
    batch.set(doc(db, 'sales', transactionNumber), sale);
    await batch.commit();
    closeSaleModal();
    toast('Sale completed');
    renderReceipt(sale);
    $('receiptModal').classList.remove('hidden');
  } catch (e) {
    console.error(e);
    toast('Failed to complete sale');
  }
}

/* ---------- Receipt ---------- */
function renderReceipt(s) {
  const itemsHtml = (s.items || []).map(it => `<tr><td>${it.itemName}</td><td>${it.qty}</td><td>${money(it.price)}</td><td>${money(it.qty * it.price)}</td></tr>`).join('');
  $('receiptContent').innerHTML = `
    <div class="receipt-header">
      <h4>${storeSettings.name || 'SalePoint Store'}</h4>
      <p>${storeSettings.address || ''}</p>
      <p>${storeSettings.phone || ''}</p>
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
}
window.viewReceipt = transactionNumber => {
  const s = sales.find(x => x.transactionNumber === transactionNumber);
  if (!s) return;
  renderReceipt(s);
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

$('trackStock').onchange = toggleStockFields;

$('productForm').onsubmit = async e => {
  e.preventDefault();
  const edit = $('editCode').value, code = $('itemCode').value.trim();
  const trackStock = $('trackStock').checked;
  const p = {
    itemCode: code,
    identifierType: 'Auto-generated',
    barcode: $('barcode').value.trim(),
    itemName: $('itemName').value.trim(),
    category: $('category').value.trim(),
    cost: +$('cost').value || 0,
    sellingPrice: +$('sellingPrice').value,
    currentStock: trackStock ? (+$('currentStock').value || 0) : 0,
    lowStockAlert: trackStock ? (+$('lowStockAlert').value || 0) : 0,
    soldBy: $('soldBy').value,
    trackStock,
    itemColor: hexToColorInt($('itemColor').value),
    itemShape: $('itemShape').value,
    updatedAt: serverTimestamp(),
  };
  if (!edit) p.createdAt = serverTimestamp();
  try {
    await setDoc(doc(db, 'products', code), p, { merge: true });
    closeModal();
    toast(edit ? 'Product updated' : 'Product added');
  } catch (err) {
    console.error(err);
    toast('Failed to save product');
  }
};

['productSearch', 'inventorySearch', 'salesSearch', 'dashSalesSearch', 'dashProductSearch'].forEach(id => $(id).oninput = render);
['categoryFilter', 'stockFilter', 'paymentFilter', 'dashPaymentFilter', 'dashPeriodFilter'].forEach(id => $(id).onchange = render);

$('exportInventoryBtn').onclick = () => csv('salepoint_inventory.csv', [['Code', 'Barcode', 'Name', 'Category', 'Cost', 'Price', 'Stock', 'Alert', 'Sold By', 'Track Stock'], ...products.map(p => [p.itemCode, p.barcode || '', p.itemName, p.category, p.cost ?? 0, p.sellingPrice, p.trackStock === false ? 'N/A' : p.currentStock, p.trackStock === false ? 'N/A' : p.lowStockAlert, p.soldBy || 'Each', p.trackStock !== false])]);
$('exportSalesBtn').onclick = () => csv('salepoint_sales.csv', [['Receipt', 'Date', 'Payment', 'Items', 'Total'], ...sales.map(s => [s.transactionNumber, s.createdAt, s.paymentMethod, s.totalQuantity, s.totalAmount])]);

$('storeForm').onsubmit = async e => {
  e.preventDefault();
  try {
    await setDoc(settingsDocRef, { name: $('storeName').value, address: $('storeAddress').value, phone: $('storePhone').value });
    toast('Settings saved');
  } catch (err) {
    console.error(err);
    toast('Failed to save settings');
  }
};

$('loadSampleBtn').onclick = async () => {
  try {
    const [prodSnap, salesSnap] = await Promise.all([getDocs(productsCol), getDocs(salesCol)]);
    const batch = writeBatch(db);
    prodSnap.forEach(d => batch.delete(d.ref));
    salesSnap.forEach(d => batch.delete(d.ref));
    sampleProducts.forEach(p => batch.set(doc(db, 'products', p.itemCode), p));
    sampleSales.forEach(s => batch.set(doc(db, 'sales', s.transactionNumber), s));
    await batch.commit();
    toast('Sample data loaded');
  } catch (e) {
    console.error(e);
    toast('Failed to load sample data');
  }
};

$('resetDataBtn').onclick = async () => {
  if (!confirm('Reset all data?')) return;
  try {
    const [prodSnap, salesSnap] = await Promise.all([getDocs(productsCol), getDocs(salesCol)]);
    const batch = writeBatch(db);
    prodSnap.forEach(d => batch.delete(d.ref));
    salesSnap.forEach(d => batch.delete(d.ref));
    await batch.commit();
    toast('All data reset');
  } catch (e) {
    console.error(e);
    toast('Failed to reset data');
  }
};

$('newSaleBtn').onclick = openSaleModal;
$('closeSaleModalBtn').onclick = closeSaleModal;
$('cancelSaleBtn').onclick = closeSaleModal;
$('completeSaleBtn').onclick = completeSale;
$('salePickSearch').oninput = renderPickList;

$('closeReceiptModalBtn').onclick = closeReceiptModal;
$('closeReceiptBtn').onclick = closeReceiptModal;
$('printReceiptBtn').onclick = () => window.print();

$('todayText').textContent = new Intl.DateTimeFormat('en-PH', { dateStyle: 'full' }).format(new Date());

/* ---------- Real-time Firestore listeners ---------- */
onSnapshot(productsCol, snap => {
  products = snap.docs.map(d => d.data());
  render();
}, err => { console.error(err); toast('Failed to sync products'); });

onSnapshot(salesCol, snap => {
  sales = snap.docs.map(d => d.data());
  render();
}, err => { console.error(err); toast('Failed to sync sales'); });

onSnapshot(settingsDocRef, snap => {
  const s = snap.data();
  if (s) {
    storeSettings = s;
    $('storeName').value = s.name || '';
    $('storeAddress').value = s.address || '';
    $('storePhone').value = s.phone || '';
  }
}, err => console.error(err));

render();