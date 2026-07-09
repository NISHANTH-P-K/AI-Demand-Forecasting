const API_MODE = 'MOCK'; 
const API_URL = 'http://localhost:5000/api';

// --- DATA SEED ---
const SHOWROOMS = ["Main Street", "West End", "Mall Plaza", "North Station"];
const CATEGORIES = ["Soap", "Cosmetics", "Shoes", "Food", "Electronics"];
const SEED_PRODUCTS = [
    { id: "P001", name: "Lux Soap Rose", category: "Soap", price: 2.50 }, 
    { id: "P002", name: "Dove Beauty Bar", category: "Soap", price: 3.00 },
    { id: "P003", name: "Lipstick Red", category: "Cosmetics", price: 15.00 }, 
    { id: "P004", name: "Face Cream", category: "Cosmetics", price: 25.00 },
    { id: "P005", name: "Running Shoes", category: "Shoes", price: 55.00 }, 
    { id: "P006", name: "Sneakers High", category: "Shoes", price: 70.00 },
    { id: "P007", name: "Rice (1kg)", category: "Food", price: 1.20 }, 
    { id: "P008", name: "Pasta (500g)", category: "Food", price: 1.50 },
    { id: "P009", name: "Wired Mouse", category: "Electronics", price: 10.00 }, 
    { id: "P010", name: "USB Cable", category: "Electronics", price: 8.00 },
    { id: "P011", name: "Shampoo Bottle", category: "Soap", price: 5.50 },
    { id: "P012", name: "Face Wash", category: "Cosmetics", price: 12.00 },
    { id: "P011", name: "Lux Soap Rose", category: "Soap", "price": 1.50},
    { id: "P012", name: "Dove Beauty Bar", category: "Soap", "price": 1.50},
    { id: "P013", name: "Lipstick Red", category: "Cosmetics", "price": 7.50},
    { id: "P014", name: "Face Cream", category: "Cosmetics", "price": 12.50},
    { id: "P015", name: "Running Shoes", category: "Shoes", "price": 30.00},
    { id: "P016", name: "Sneakers High", category: "Shoes", "price": 35.00},
    { id: "P017", name: "Rice (1kg)", category: "Food", "price": 1.0},
    { id: "P018", name: "Pasta (500g)", category: "Food", "price": 2.50},
    { id: "P019", name: "Wired Mouse", category: "Electronics", "price": 5.00},
    { id: "P020", name: "USB Cable", category: "Electronics", "price": 4.00},
];

// --- GLOBAL STATE ---
let store = { inventory: [], transfers: [], cart: [], salesHistory: {} };

// --- API LAYER (UNIFIED) ---
const api = {
    getInventory: async () => {
        if (API_MODE === 'LIVE') {
            const res = await fetch(`${API_URL}/inventory`);
            return await res.json();
        } else {
            // Mock
            await new Promise(r => setTimeout(r, 300));
            return store.inventory;
        }
    },
    postBill: async (cartItems) => {
        if (API_MODE === 'LIVE') {
            const res = await fetch(`${API_URL}/bill`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: cartItems })
            });
            return await res.json();
        } else {
            // Mock
            return new Promise(resolve => {
                setTimeout(() => {
                    cartItems.forEach(item => {
                        const invItem = store.inventory.find(i => i.sku === item.sku);
                        if(invItem) {
                            invItem.stock -= item.qty; invItem.orders += item.qty;
                            if(store.salesHistory[invItem.id]) { store.salesHistory[invItem.id].push(item.qty); store.salesHistory[invItem.id].shift(); }
                        }
                    });
                    resolve({ success: true, total: cartItems.reduce((a,b)=>a+(b.price*b.qty),0) });
                }, 500);
            });
        }
    },
    postTransfer: async (req) => {
        if(API_MODE === 'LIVE') {
            const res = await fetch(`${API_URL}/transfer`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(req)
            });
            return await res.json();
        } else {
            return new Promise(resolve => {
                setTimeout(() => { req.id = 'TR-' + Date.now(); req.status = 'Pending'; store.transfers.push(req); resolve({ success: true }); }, 400);
            });
        }
    },
    approveTransfer: async (id) => {
        if(API_MODE === 'LIVE') {
            const res = await fetch(`${API_URL}/transfer/approve`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id })
            });
            return await res.json();
        } else {
            return new Promise(resolve => {
                setTimeout(() => {
                    const req = store.transfers.find(t => t.id === id);
                    if(req) {
                        const source = store.inventory.find(i => i.sku === req.sku);
                        const dest = store.inventory.find(i => i.id === req.productId && i.showroom === req.destination);
                        if(source && dest && source.stock >= req.qty) {
                            source.stock -= req.qty; dest.stock += parseInt(req.qty); req.status = 'Approved'; resolve({ success: true });
                        } else { resolve({ success: false, msg: 'Insufficient stock at source' }); }
                    }
                }, 400);
            });
        }
    },
    getForecast: async (productId) => {
        if(API_MODE === 'LIVE') {
            const res = await fetch(`${API_URL}/forecast`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product_id: productId })
            });
            return await res.json();
        } else {
            // Mock AI
            return new Promise(resolve => {
                setTimeout(() => {
                    const historical = store.salesHistory[productId] || [];
                    const lastVal = historical[historical.length - 1];
                    const trend = Math.random() > 0.4 ? 1.1 : 0.9; const prediction = [];
                    let val = lastVal;
                    for(let i=0; i<14; i++) { val = val * trend + (Math.random() * 5 - 2.5); prediction.push(Math.max(0, Math.floor(val))); }
                    resolve({ historical, prediction });
                }, 1500);
            });
        }
    }
};

// --- UI LOGIC ---
const router = {
    navigate: (sectionId) => {
        document.querySelectorAll('.section').forEach(el => el.classList.remove('active'));
        document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
        document.getElementById(sectionId).classList.add('active');
        const navs = document.querySelectorAll('.nav-item'); const sections = ['dashboard', 'billing', 'inventory', 'showrooms', 'transfers', 'forecast', 'alerts'];
        const idx = sections.indexOf(sectionId); if(navs[idx]) navs[idx].classList.add('active');
        document.getElementById('page-title').innerText = sectionId.charAt(0).toUpperCase() + sectionId.slice(1);
        if(sectionId === 'inventory') inventory.render(); if(sectionId === 'showrooms') showrooms.render(); if(sectionId === 'transfers') transfers.render(); if(sectionId === 'dashboard') updateDashboard(); if(sectionId === 'forecast') forecast.runModel(); if(sectionId === 'alerts') alerts.render();
        document.querySelector('aside').classList.remove('open');
    }
};

async function initData() {
    if(API_MODE === 'MOCK') {
        SEED_PRODUCTS.forEach(prod => {
            SHOWROOMS.forEach(room => {
                const stock = Math.floor(Math.random() * 1990) + 10; const orders = Math.floor(Math.random() * 500);
                store.inventory.push({ ...prod, showroom: room, stock: stock, orders: orders, sku: `${prod.id}-${room.substring(0,3).toUpperCase()}` });
                store.salesHistory[prod.id] = Array.from({length: 30}, () => Math.floor(Math.random() * 20) + 5);
            });
        });
    } else {
        // Load from real API
        store.inventory = await api.getInventory();
        // Derive history from store for dashboard if API doesn't send it
        SEED_PRODUCTS.forEach(p => store.salesHistory[p.id] = Array.from({length: 30}, () => 10));
    }
    
    // Populate Dropdowns
    ['tf-source', 'tf-dest'].forEach(id => SHOWROOMS.forEach(s => document.getElementById(id).add(new Option(s, s))));
    ['tf-product', 'forecast-product'].forEach(id => SEED_PRODUCTS.forEach(p => document.getElementById(id).add(new Option(`${p.id} - ${p.name}`, p.id))));
    updateDashboard();
}

function updateDashboard() {
    const data = store.inventory;
    const totalProducts = data.length;
    const stockVal = data.reduce((acc, item) => acc + (item.stock * item.price), 0);
    const lowStock = data.filter(i => i.stock <= 50).length;
    const highDemand = data.filter(i => i.orders > 300).length;

    document.getElementById('d-total-products').innerText = totalProducts;
    document.getElementById('d-stock-val').innerText = '$' + Math.floor(stockVal).toLocaleString();
    document.getElementById('d-low-stock').innerText = lowStock;
    document.getElementById('d-high-demand').innerText = highDemand;
    document.getElementById('dashboard-activity-table').innerHTML = `<tr><td>10:42 AM</td><td>Stock Transfer Approved</td><td><span class="badge bg-approved">Success</span></td></tr><tr><td>10:15 AM</td><td>AI Forecast Complete</td><td><span class="badge bg-normal">Info</span></td></tr>`;

    // Market Analysis
    const catSales = {}; let totalSales = 0;
    data.forEach(item => { catSales[item.category] = (catSales[item.category] || 0) + item.orders; totalSales += item.orders; });
    const marketContainer = document.getElementById('market-analysis-container'); marketContainer.innerHTML = '';
    Object.keys(catSales).forEach(cat => {
        const count = catSales[cat]; const percent = ((count / totalSales) * 100).toFixed(1);
        let color = 'var(--primary)'; if(cat === 'Food') color = 'var(--success)'; if(cat === 'Electronics') color = 'var(--warning)';
        marketContainer.innerHTML += `<div class="market-row"><div class="market-label"><span>${cat}</span><span>${percent}% (${count} units)</span></div><div class="progress-bar-bg"><div class="progress-bar-fill" style="width: ${percent}%; background-color: ${color};"></div></div></div>`;
    });

    // Top 10 Historical
    const histMap = {}; data.forEach(i => { if(!histMap[i.id]) histMap[i.id] = { id: i.id, name: i.name, category: i.category, totalOrders: 0 }; histMap[i.id].totalOrders += i.orders; });
    const topHist = Object.values(histMap).sort((a,b) => b.totalOrders - a.totalOrders).slice(0, 10);
    document.getElementById('top-historical-list').innerHTML = topHist.map((item, idx) => `<li class="list-item"><span class="list-rank">#${idx+1}</span><div class="list-info"><div class="list-name">${item.name}</div><div class="list-meta">${item.category}</div></div><div class="list-val">${item.totalOrders} sold</div></li>`).join('');

    // Top 10 Future
    const futureMap = {}; data.forEach(i => {
        if(!futureMap[i.id]) {
            const history = store.salesHistory[i.id] || [];
            const recent = history.slice(-7).reduce((a,b)=>a+b,0); const older = history.slice(-14, -7).reduce((a,b)=>a+b,0);
            let growth = 1; if(older > 0) growth = recent / older;
            const score = Math.floor((recent * 1.2) * growth);
            futureMap[i.id] = { id: i.id, name: i.name, category: i.category, score: score > 0 ? score : recent };
        }
    });
    const topFuture = Object.values(futureMap).sort((a,b) => b.score - a.score).slice(0, 10);
    document.getElementById('top-future-list').innerHTML = topFuture.map((item, idx) => `<li class="list-item"><span class="list-rank">#${idx+1}</span><div class="list-info"><div class="list-name">${item.name}</div><div class="list-meta">${item.category}</div></div><div class="list-val" style="color: var(--primary);">Demand: ${Math.round(item.score)}</div></li>`).join('');
}

const billing = { cart: [],
    addItem: async () => {
        const input = document.getElementById('barcode-input'); const val = input.value.trim(); if(!val) return;
        let product = store.inventory.find(i => i.sku === val || i.id === val) || store.inventory.find(i => i.name.toLowerCase().includes(val.toLowerCase()));
        if(product) {
            if(product.stock > 0) {
                const existing = billing.cart.find(c => c.sku === product.sku);
                if(existing) { if(existing.qty < product.stock) existing.qty++; } else { billing.cart.push({ ...product, qty: 1 }); }
                ui.toast(`Scanned: ${product.name}`, 'success'); billing.render();
            } else { ui.toast(`Out of Stock: ${product.name}`, 'error'); }
        } else { ui.toast('Product not found', 'error'); }
        input.value = ''; input.focus();
    },
    render: () => {
        const tbody = document.getElementById('bill-table'); tbody.innerHTML = ''; let subtotal = 0;
        billing.cart.forEach((item, index) => {
            const total = item.price * item.qty; subtotal += total;
            tbody.innerHTML += `<tr><td>${item.name}<br><small style="color:#888">${item.sku}</small></td><td>$${item.price.toFixed(2)}</td><td><button class="btn btn-sm btn-outline" onclick="billing.changeQty(${index}, -1)">-</button> ${item.qty} <button class="btn btn-sm btn-outline" onclick="billing.changeQty(${index}, 1)">+</button></td><td>$${total.toFixed(2)}</td><td><button class="btn btn-sm btn-danger" onclick="billing.remove(${index})">&times;</button></td></tr>`;
        });
        const tax = subtotal * 0.05; document.getElementById('bill-subtotal').innerText = '$' + subtotal.toFixed(2); document.getElementById('bill-tax').innerText = '$' + tax.toFixed(2); document.getElementById('bill-total').innerText = '$' + (subtotal + tax).toFixed(2);
    },
    changeQty: (index, delta) => { const item = billing.cart[index]; const stockItem = store.inventory.find(i => i.sku === item.sku); if(item.qty + delta > 0 && item.qty + delta <= stockItem.stock) { item.qty += delta; billing.render(); } },
    remove: (index) => { billing.cart.splice(index, 1); billing.render(); },
    clear: () => { billing.cart = []; billing.render(); },
    checkout: async () => {
        if(billing.cart.length === 0) return ui.toast('Cart is empty', 'warning');
        const btn = document.querySelector('#billing .btn-primary'); const originalText = btn.innerText; btn.innerText = 'Processing...'; btn.disabled = true;
        const res = await api.postBill(billing.cart); btn.innerText = originalText; btn.disabled = false;
        if(res.success) { ui.toast(`Payment Successful! Total: $${res.total.toFixed(2)}`, 'success'); billing.clear(); setTimeout(() => ui.toast('📱 SMS: Receipt sent to customer', 'success'), 1000); }
    }
};

const inventory = { sortKey: null, sortOrder: 'asc',
    sort: (key) => { if(inventory.sortKey === key) inventory.sortOrder = inventory.sortOrder === 'asc' ? 'desc' : 'asc'; else { inventory.sortKey = key; inventory.sortOrder = 'asc'; } inventory.render(); },
    render: async () => {
        const showroomFilter = document.getElementById('inv-showroom-filter').value; let data = [...store.inventory];
        if(showroomFilter !== 'all') data = data.filter(i => i.showroom === showroomFilter);
        if(inventory.sortKey) data.sort((a,b) => inventory.sortOrder === 'asc' ? a[inventory.sortKey] - b[inventory.sortKey] : b[inventory.sortKey] - a[inventory.sortKey]);
        const tbody = document.getElementById('inventory-table'); tbody.innerHTML = '';
        data.forEach(item => {
            let status = '<span class="badge bg-normal">Normal</span>'; if(item.stock <= 50) status = '<span class="badge bg-low">Low Stock</span>'; if(item.stock >= 1500) status = '<span class="badge bg-over">Overstock</span>';
            tbody.innerHTML += `<tr><td>${item.sku}</td><td>${item.name}</td><td>${item.category}</td><td>${item.showroom}</td><td>${item.stock}</td><td>${item.orders}</td><td>${status}</td></tr>`;
        });
    }
};

const showrooms = {
    render: () => {
        const table = document.getElementById('showroom-matrix'); let html = '<thead><tr><th>Product</th>'; SHOWROOMS.forEach(s => html += `<th>${s}</th>`); html += '</tr></thead><tbody>';
        SEED_PRODUCTS.forEach(prod => {
            html += `<tr><td><strong>${prod.name}</strong></td>`;
            SHOWROOMS.forEach(room => { const item = store.inventory.find(i => i.id === prod.id && i.showroom === room); const color = item.stock <= 50 ? 'color: var(--danger); font-weight:bold;' : ''; html += `<td style="${color}">${item.stock}</td>`; });
            html += '</tr>';
        }); html += '</tbody>'; table.innerHTML = html;
    }
};

const transfers = {
    render: () => {
        const tbody = document.getElementById('transfers-table'); tbody.innerHTML = '';
        store.transfers.forEach(t => {
            const badgeClass = t.status === 'Pending' ? 'bg-pending' : (t.status === 'Approved' ? 'bg-approved' : 'bg-low');
            const actionBtn = t.status === 'Pending' ? `<button class="btn btn-sm btn-primary" onclick="transfers.approve('${t.id}')">Approve</button>` : '-';
            const prod = SEED_PRODUCTS.find(p => p.id === t.productId);
            tbody.innerHTML += `<tr><td>${t.id}</td><td>${prod ? prod.name : t.productId}</td><td>${t.source} → ${t.destination}</td><td>${t.qty}</td><td><span class="badge ${badgeClass}">${t.status}</span></td><td>${actionBtn}</td></tr>`;
        });
    },
    createRequest: async () => {
        const source = document.getElementById('tf-source').value; const dest = document.getElementById('tf-dest').value; const prodId = document.getElementById('tf-product').value; const qty = parseInt(document.getElementById('tf-qty').value);
        if(source === dest) return ui.toast('Source and Destination cannot be same', 'warning');
        const sourceItem = store.inventory.find(i => i.id === prodId && i.showroom === source);
        if(!sourceItem || sourceItem.stock < qty) return ui.toast(`Insufficient stock at ${source}`, 'error');
        const req = { source, destination: dest, productId: prodId, sku: sourceItem.sku, qty };
        await api.postTransfer(req); ui.toast('Transfer request created', 'success'); transfers.render();
    },
    approve: async (id) => {
        const res = await api.approveTransfer(id);
        if(res.success) { ui.toast('Transfer approved & stock updated', 'success'); transfers.render(); } else { ui.toast(res.msg, 'error'); }
    }
};

const forecast = {
    runModel: async () => {
        const pid = document.getElementById('forecast-product').value; const container = document.getElementById('forecast-chart'); const insight = document.getElementById('ai-text');
        container.innerHTML = '<div style="display:flex;height:100%;align-items:center;justify-content:center;color:var(--primary);">🤖 Training Prophet Model...</div>'; insight.innerText = "Analyzing historical data...";
        const data = await api.getForecast(pid); forecast.drawChart(data.historical, data.prediction);
        const avgHist = data.historical.reduce((a,b)=>a+b,0) / data.historical.length; const avgPred = data.prediction.reduce((a,b)=>a+b,0) / data.prediction.length;
        if(avgPred > avgHist * 1.2) insight.innerHTML = `<span style="color:var(--danger)">⚠️ High Demand Predicted:</span> Sales expected to surge.`;
        else if (avgPred < avgHist * 0.8) insight.innerHTML = `<span style="color:var(--success)">✅ Demand Dropping:</span> Consider reducing orders.`;
        else insight.innerHTML = `<span>➡️ Stable Demand:</span> Maintain current levels.`;
    },
    drawChart: (hist, pred) => {
        const container = document.getElementById('forecast-chart'); const w = container.offsetWidth; const h = container.offsetHeight; const padding = 30;
        const allVals = [...hist, ...pred]; const max = Math.max(...allVals) * 1.2; const xStep = (w - padding * 2) / (hist.length + pred.length - 1);
        const getX = (i) => padding + i * xStep; const getY = (val) => h - padding - (val / max) * (h - padding * 2);
        let histPath = `M ${getX(0)} ${getY(hist[0])}`; hist.forEach((val, i) => { if(i===0) return; histPath += ` L ${getX(i)} ${getY(val)}`; });
        let predPath = `M ${getX(hist.length-1)} ${getY(hist[hist.length-1])}`; pred.forEach((val, i) => { predPath += ` L ${getX(hist.length + i)} ${getY(val)}`; });
        let dots = ''; hist.forEach((val, i) => { dots += `<circle cx="${getX(i)}" cy="${getY(val)}" class="dot dot-hist" />`; }); pred.forEach((val, i) => { dots += `<circle cx="${getX(hist.length+i)}" cy="${getY(val)}" class="dot dot-pred" />`; });
        const svg = `<svg viewBox="0 0 ${w} ${h}"><line x1="${padding}" y1="${h-padding}" x2="${w-padding}" y2="${h-padding}" class="axis-line" /><line x1="${padding}" y1="${padding}" x2="${padding}" y2="${h-padding}" class="axis-line" /><path d="${histPath}" class="line-hist" /><path d="${predPath}" class="line-pred" />${dots}<text x="${getX(0)}" y="${h-10}" font-size="10" fill="#888">-30d</text><text x="${getX(hist.length-1)}" y="${h-10}" font-size="10" fill="#888">Now</text><text x="${getX(hist.length+pred.length-1)}" y="${h-10}" font-size="10" fill="#888">+14d</text></svg>`;
        container.innerHTML = svg;
    }
};

const alerts = {
    render: () => {
        const list = document.getElementById('alerts-list'); const lowItems = store.inventory.filter(i => i.stock <= 50);
        if(lowItems.length === 0) { list.innerHTML = '<div style="text-align:center; padding: 20px; color: var(--success);">All systems normal.</div>'; return; }
        list.innerHTML = ''; lowItems.forEach(item => {
            list.innerHTML += `<div style="display:flex; align-items:center; justify-content:space-between; background:white; padding:15px; border-radius:6px; border-left: 4px solid var(--danger);"><div><strong>${item.name}</strong> (${item.showroom})<br><span style="font-size:0.85rem; color:var(--text-light)">Critical: Only ${item.stock} units left.</span></div><button class="btn btn-sm btn-primary" onclick="router.navigate('transfers')">Request Stock</button></div>`;
        });
    }
};

const ui = {
    toast: (msg, type = 'success') => {
        const container = document.getElementById('toast-container'); const el = document.createElement('div'); el.className = `toast ${type}`;
        el.innerHTML = `<span>${type === 'success' ? '✅' : (type === 'error' ? '❌' : '⚠️')}</span> ${msg}`; container.appendChild(el);
        setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(100%)'; setTimeout(() => el.remove(), 300); }, 3000);
    }
};

function toggleSidebar() { document.querySelector('aside').classList.toggle('open'); }

window.addEventListener('DOMContentLoaded', () => {
    initData();
    document.getElementById('barcode-input').addEventListener('keypress', function (e) { if (e.key === 'Enter') billing.addItem(); });
});