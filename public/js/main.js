// Revenue Records System - Main Frontend
// Modules: Business Licenses, Invoices, Debt Collector Performance, Market Fee Collections
// Features: Add/Edit only (no delete), date filters, Excel/PDF exports, installment payments, ledgers

// ---------- Global State ----------
let currentBusinessFilter = 'all';
let currentInvoiceFilter = 'all';
let currentEditInvoiceId = null;
let currentEditDebtId = null;
let currentEditMarketId = null;
let allInvoices = [];
let allDebtCollections = [];
let allMarketFees = [];
let allLicenses = [];
let debtChart = null;

// ---------- Helper Functions ----------
function formatDate(dateStr) {
    if (!dateStr) return '—';
    let d = dateStr.split('T')[0];
    let parts = d.split('-');
    if (parts.length !== 3) return d;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatMoney(value) {
    let num = parseFloat(value);
    if (isNaN(num)) num = 0;
    return 'MK ' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

function exportToExcel(data, columns, filename) {
    const wsData = [columns.map(c => c.label)];
    data.forEach(row => {
        wsData.push(columns.map(col => {
            let val = row[col.key];
            if (col.format) val = col.format(val);
            else val = val?.toString() || '';
            return val;
        }));
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(wsData), 'Data');
    XLSX.writeFile(wb, filename);
}

async function exportToPdf(data, columns, title) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.text(title, 14, 10);
    const tableData = data.map(row => columns.map(col => {
        let val = row[col.key];
        if (col.format) val = col.format(val);
        else val = val?.toString() || '—';
        return val;
    }));
    doc.autoTable({
        head: [columns.map(c => c.label)],
        body: tableData,
        startY: 20,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [44, 125, 160] }
    });
    doc.save(title.replace(/ /g, '_') + '.pdf');
}

// ================= Business Licenses Module =================
async function loadBusinessModule() {
    const content = document.getElementById('module-content');
    content.innerHTML = '<div class="placeholder-card">Loading...</div>';
    try {
        const res = await fetch('/business');
        const data = (await res.json()).data || [];
        allLicenses = data;
        let filtered = [...allLicenses];
        if (currentBusinessFilter === 'outstanding') {
            filtered = filtered.filter(l => parseFloat(l.balance) > 0);
        }
        const columns = [
            { key: 'business_name', label: 'Business Name' },
            { key: 'owner_name', label: 'Owner Name' },
            { key: 'contact', label: 'Contact' },
            { key: 'physical_address', label: 'Address' },
            { key: 'business_type', label: 'Type' },
            { key: 'billing', label: 'Billing', format: formatMoney },
            { key: 'amount_paid', label: 'Paid', format: formatMoney },
            { key: 'balance', label: 'Balance', format: formatMoney },
            { key: 'license_number', label: 'License No.' },
            { key: 'phone_number', label: 'Phone' },
            { key: 'general_receipt', label: 'Receipt' },
            { key: 'date_paid', label: 'Date Paid', format: formatDate },
            { key: 'date_issued', label: 'Date Issued', format: formatDate }
        ];
        content.innerHTML = `
            <div class="crud-form">
                <h3><i class="fas fa-plus-circle"></i> New License</h3>
                <div class="form-grid">
                    <input type="text" id="biz_name" placeholder="Business name*" />
                    <input type="text" id="biz_owner" placeholder="Owner name*" />
                    <input type="text" id="biz_contact" placeholder="Contact person" />
                    <input type="text" id="biz_address" placeholder="Physical address" />
                    <input type="text" id="biz_type" placeholder="Business type" />
                    <input type="number" step="0.01" id="biz_billing" placeholder="Billing*" />
                    <input type="number" step="0.01" id="biz_paid" placeholder="Amount paid" />
                    <input type="number" step="0.01" id="biz_balance" placeholder="Balance" readonly />
                    <input type="text" id="biz_license" placeholder="License number*" />
                    <input type="text" id="biz_phone" placeholder="Phone number" />
                    <input type="text" id="biz_receipt" placeholder="General receipt" />
                    <input type="date" id="biz_date_paid" />
                    <input type="date" id="biz_date_issued" />
                </div>
                <div class="form-actions"><button id="saveBizBtn" class="btn-primary">Save License</button></div>
            </div>
            <div class="filter-bar">
                <div><button id="bizAllBtn" class="filter-btn ${currentBusinessFilter === 'all' ? 'active-filter' : ''}">All</button>
                <button id="bizOutBtn" class="filter-btn ${currentBusinessFilter === 'outstanding' ? 'active-filter' : ''}">Outstanding</button></div>
                <div><label>From: <input type="date" id="bizFrom" /></label>
                <label>To: <input type="date" id="bizTo" /></label>
                <button id="exportBizBtn" class="filter-btn btn-primary">Export Excel</button></div>
            </div>
            <div class="data-table"><h3>Business Licenses</h3><div class="table-wrapper"><table id="bizTable"><thead><tr>${columns.map(c => `<th>${c.label}</th>`).join('')}</tr></thead><tbody></tbody></table></div></div>
        `;
        const renderTable = () => {
            const from = document.getElementById('bizFrom').value, to = document.getElementById('bizTo').value;
            let list = [...filtered];
            if (from) list = list.filter(l => l.date_issued >= from);
            if (to) list = list.filter(l => l.date_issued <= to);
            const tbody = document.querySelector('#bizTable tbody');
            tbody.innerHTML = list.map(l => `<tr>${columns.map(c => {
                let v = l[c.key];
                if (c.format) v = c.format(v);
                else v = escapeHtml(v?.toString() || '—');
                return `<td>${v}</td>`;
            }).join('')}</tr>`).join('');
        };
        document.getElementById('bizAllBtn').onclick = () => { currentBusinessFilter = 'all'; loadBusinessModule(); };
        document.getElementById('bizOutBtn').onclick = () => { currentBusinessFilter = 'outstanding'; loadBusinessModule(); };
        document.getElementById('saveBizBtn').onclick = saveBusinessLicense;
        document.getElementById('exportBizBtn').onclick = () => {
            let list = [...allLicenses];
            if (currentBusinessFilter === 'outstanding') list = list.filter(l => parseFloat(l.balance) > 0);
            const from = document.getElementById('bizFrom').value, to = document.getElementById('bizTo').value;
            if (from) list = list.filter(l => l.date_issued >= from);
            if (to) list = list.filter(l => l.date_issued <= to);
            exportToExcel(list, columns, 'business_licenses.xlsx');
        };
        document.getElementById('bizFrom').addEventListener('change', renderTable);
        document.getElementById('bizTo').addEventListener('change', renderTable);
        const billing = document.getElementById('biz_billing'), paid = document.getElementById('biz_paid'), bal = document.getElementById('biz_balance');
        billing.addEventListener('input', () => bal.value = (parseFloat(billing.value||0) - parseFloat(paid.value||0)).toFixed(2));
        paid.addEventListener('input', () => bal.value = (parseFloat(billing.value||0) - parseFloat(paid.value||0)).toFixed(2));
        renderTable();
    } catch(e) { content.innerHTML = `<div class="error">Error: ${e.message}</div>`; }
}

async function saveBusinessLicense() {
    const get = id => document.getElementById(id)?.value || '';
    const billing = parseFloat(get('biz_billing')) || 0;
    const paid = parseFloat(get('biz_paid')) || 0;
    const payload = {
        business_name: get('biz_name'), owner_name: get('biz_owner'), contact: get('biz_contact'),
        physical_address: get('biz_address'), business_type: get('biz_type'),
        billing, amount_paid: paid, balance: billing - paid,
        license_number: get('biz_license'), phone_number: get('biz_phone'),
        general_receipt: get('biz_receipt'), date_paid: get('biz_date_paid') || null,
        date_issued: get('biz_date_issued') || null
    };
    if (!payload.business_name || !payload.owner_name || !payload.license_number) {
        alert('Business name, owner name and license number are required');
        return;
    }
    try {
        const res = await fetch('/business', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const result = await res.json();
        if (result.success) {
            ['biz_name','biz_owner','biz_contact','biz_address','biz_type','biz_billing','biz_paid','biz_license','biz_phone','biz_receipt','biz_date_paid','biz_date_issued'].forEach(id => {
                const el = document.getElementById(id); if (el) el.value = '';
            });
            document.getElementById('biz_balance').value = '';
            loadBusinessModule();
        } else alert(result.message || 'Error');
    } catch(e) { alert('Network error'); }
}

// ================= Invoices Module (with payments, ledgers) =================
async function loadInvoicesModule() {
    const content = document.getElementById('module-content');
    if (!content.querySelector('.inv-ui')) {
        content.innerHTML = `
            <div class="crud-form">
                <h3><i class="fas fa-plus-circle"></i> ${currentEditInvoiceId ? 'Edit Invoice' : 'New Invoice'}</h3>
                <div class="form-grid">
                    <input type="date" id="inv_date" placeholder="Date*" />
                    <input type="text" id="inv_number" placeholder="Invoice No.*" />
                    <input type="text" id="inv_business" placeholder="Business name*" />
                    <input type="text" id="inv_address" placeholder="Address" />
                    <input type="text" id="inv_item" placeholder="Item" />
                    <input type="text" id="inv_location" placeholder="Location" />
                    <input type="number" step="0.01" id="inv_billing" placeholder="Total due*" />
                    <input type="text" id="inv_gr" placeholder="GR number (if fully paid)" />
                    <input type="date" id="inv_datepaid" placeholder="Date paid (if fully paid)" />
                    <input type="number" step="0.01" id="inv_paid" placeholder="Initial payment" />
                    <input type="number" step="0.01" id="inv_balance" placeholder="Balance" readonly />
                </div>
                <div class="form-actions">
                    <button id="saveInvBtn" class="btn-primary">${currentEditInvoiceId ? 'Update' : 'Save'} Invoice</button>
                    ${currentEditInvoiceId ? '<button id="cancelInvEdit" class="btn-secondary">Cancel</button>' : ''}
                </div>
            </div>
            <div class="filter-bar">
                <div class="search-box"><input type="text" id="invSearch" placeholder="Search..." /><button id="clearInvSearch">Clear</button></div>
                <div><label>From: <input type="date" id="invFrom" /></label> <label>To: <input type="date" id="invTo" /></label>
                <button id="exportInvBtn" class="filter-btn btn-primary">Export Excel</button>
                <button id="subLedgerBtn" class="filter-btn btn-primary">Subsidiary Ledger</button>
                <button id="genLedgerBtn" class="filter-btn btn-primary">General Ledger</button></div>
                <div><button id="invAllBtn" class="filter-btn active-filter">All</button>
                <button id="invOutBtn" class="filter-btn">Outstanding</button></div>
            </div>
            <div class="data-table"><h3>Invoices</h3><div id="invTableWrapper" class="table-wrapper"></div></div>
            <div id="paymentPanel" style="display:none; margin-top:2rem;">
                <div class="crud-form"><h3>Payments for Invoice <span id="payInvNumber"></span></h3>
                <div class="form-grid"><input type="date" id="payDate" placeholder="Date*" />
                <input type="number" step="0.01" id="payAmount" placeholder="Amount*" />
                <input type="text" id="payGr" placeholder="GR Number" />
                <input type="text" id="payNotes" placeholder="Notes" /></div>
                <div class="form-actions"><button id="addPayBtn" class="btn-primary">Add Payment</button>
                <button id="closePayBtn" class="btn-secondary">Close</button></div>
                <div id="paymentsList"></div></div>
            </div>
            <div class="inv-ui" style="display:none;"></div>
            <div id="ledgerModal" style="display:none; position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0,0,0,0.5); z-index:1000; overflow:auto;">
                <div style="background:white; margin:2rem auto; max-width:90%; width:90%; border-radius:12px; padding:1.5rem;">
                    <h3 id="ledgerTitle"></h3><div id="ledgerContent"></div>
                    <div style="margin-top:1rem; display:flex; gap:1rem; justify-content:flex-end;">
                        <button id="closeLedger" class="btn-secondary">Close</button>
                        <button id="exportLedgerExcel" class="filter-btn btn-primary">Export Excel</button>
                        <button id="exportLedgerPdf" class="filter-btn btn-primary">Export PDF</button>
                    </div>
                </div>
            </div>
        `;
        // Attach static listeners
        document.getElementById('saveInvBtn').onclick = saveInvoice;
        if (currentEditInvoiceId) document.getElementById('cancelInvEdit').onclick = () => { currentEditInvoiceId = null; loadInvoicesModule(); };
        document.getElementById('invAllBtn').onclick = () => { currentInvoiceFilter = 'all'; refreshInvoiceTable(); };
        document.getElementById('invOutBtn').onclick = () => { currentInvoiceFilter = 'outstanding'; refreshInvoiceTable(); };
        document.getElementById('exportInvBtn').onclick = exportInvoicesExcel;
        document.getElementById('subLedgerBtn').onclick = () => showLedger('subsidiary');
        document.getElementById('genLedgerBtn').onclick = () => showLedger('general');
        document.getElementById('closePayBtn').onclick = () => document.getElementById('paymentPanel').style.display = 'none';
        document.getElementById('addPayBtn').onclick = addPayment;
        document.getElementById('closeLedger').onclick = () => document.getElementById('ledgerModal').style.display = 'none';
        const billing = document.getElementById('inv_billing'), paid = document.getElementById('inv_paid'), bal = document.getElementById('inv_balance');
        billing.addEventListener('input', () => bal.value = (parseFloat(billing.value||0) - parseFloat(paid.value||0)).toFixed(2));
        paid.addEventListener('input', () => bal.value = (parseFloat(billing.value||0) - parseFloat(paid.value||0)).toFixed(2));
        const search = document.getElementById('invSearch');
        let timer;
        search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(refreshInvoiceTable, 300); });
        document.getElementById('clearInvSearch').onclick = () => { search.value = ''; refreshInvoiceTable(); };
    }
    async function refreshInvoiceTable() {
        const search = document.getElementById('invSearch').value.trim().toLowerCase();
        const from = document.getElementById('invFrom').value, to = document.getElementById('invTo').value;
        try {
            const res = await fetch('/invoices');
            allInvoices = (await res.json()).data || [];
            let filtered = allInvoices.filter(i => (!search || i.business_name?.toLowerCase().includes(search) || i.invoice_number?.toLowerCase().includes(search)) &&
                (!from || i.invoice_date >= from) && (!to || i.invoice_date <= to));
            if (currentInvoiceFilter === 'outstanding') filtered = filtered.filter(i => parseFloat(i.balance) > 0);
            const columns = [
                { key: 'invoice_date', label: 'Date', format: formatDate }, { key: 'invoice_number', label: 'Invoice No.' },
                { key: 'business_name', label: 'Business' }, { key: 'address', label: 'Address' }, { key: 'item', label: 'Item' },
                { key: 'location', label: 'Location' }, { key: 'billing', label: 'Billing', format: formatMoney },
                { key: 'gr_number', label: 'GR No.' }, { key: 'date_paid', label: 'Date Paid', format: formatDate },
                { key: 'amount_paid', label: 'Paid', format: formatMoney }, { key: 'balance', label: 'Balance', format: formatMoney }
            ];
            let html = `<table><thead><tr>${columns.map(c => `<th>${c.label}</th>`).join('')}<th>Actions</th></tr></thead><tbody>`;
            for (let inv of filtered) {
                html += `<tr>`;
                for (let col of columns) {
                    let val = inv[col.key];
                    if (col.format) val = col.format(val);
                    else val = escapeHtml(val?.toString() || '—');
                    html += `<td>${val}</td>`;
                }
                html += `<td><button class="editInvBtn" data-id="${inv.id}"><i class="fas fa-edit"></i></button>
                         <button class="paymentsBtn" data-id="${inv.id}" data-num="${escapeHtml(inv.invoice_number)}"><i class="fas fa-receipt"></i> Payments</button></td></tr>`;
            }
            if (!filtered.length) html += `<tr><td colspan="12">No records</td></tr>`;
            html += `</tbody></table>`;
            document.getElementById('invTableWrapper').innerHTML = html;
            document.querySelectorAll('.editInvBtn').forEach(b => b.addEventListener('click', () => editInvoice(b.dataset.id)));
            document.querySelectorAll('.paymentsBtn').forEach(b => b.addEventListener('click', () => showPayments(b.dataset.id, b.dataset.num)));
        } catch(e) { document.getElementById('invTableWrapper').innerHTML = `<div class="error">${e.message}</div>`; }
    }
    async function showPayments(id, num) {
        document.getElementById('payInvNumber').innerText = num;
        document.getElementById('paymentPanel').style.display = 'block';
        document.getElementById('addPayBtn').dataset.invoiceId = id;
        await loadPaymentsList(id);
    }
    async function loadPaymentsList(invId) {
        try {
            const res = await fetch(`/invoices/${invId}/payments`);
            const pays = (await res.json()).data || [];
            let html = `<h4>Payment History</h4><table><thead><tr><th>Date</th><th>Amount</th><th>GR Number</th><th>Notes</th></tr></thead><tbody>`;
            for (let p of pays) {
                html += `<tr><td>${formatDate(p.payment_date)}</td><td>${formatMoney(p.amount)}</td>
                         <td>${escapeHtml(p.gr_number || '—')}</td><td>${escapeHtml(p.notes || '—')}</td></tr>`;
            }
            html += `</tbody></table>`;
            document.getElementById('paymentsList').innerHTML = html;
        } catch(e) { document.getElementById('paymentsList').innerHTML = `<div class="error">${e.message}</div>`; }
    }
    async function addPayment() {
        const invId = document.getElementById('addPayBtn').dataset.invoiceId;
        const date = document.getElementById('payDate').value;
        const amount = parseFloat(document.getElementById('payAmount').value);
        const gr = document.getElementById('payGr').value;
        const notes = document.getElementById('payNotes').value;
        if (!date || !amount || amount <= 0) { alert('Date and positive amount required'); return; }
        try {
            const res = await fetch(`/invoices/${invId}/payments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ payment_date: date, amount, gr_number: gr, notes })
            });
            const result = await res.json();
            if (result.success) {
                document.getElementById('payDate').value = '';
                document.getElementById('payAmount').value = '';
                document.getElementById('payGr').value = '';
                document.getElementById('payNotes').value = '';
                await loadPaymentsList(invId);
                refreshInvoiceTable();
            } else alert(result.message);
        } catch(e) { alert('Network error'); }
    }
    async function exportInvoicesExcel() {
        const from = document.getElementById('invFrom').value, to = document.getElementById('invTo').value;
        let data = [...allInvoices];
        if (currentInvoiceFilter === 'outstanding') data = data.filter(i => parseFloat(i.balance) > 0);
        if (from) data = data.filter(i => i.invoice_date >= from);
        if (to) data = data.filter(i => i.invoice_date <= to);
        const cols = [
            { key: 'invoice_date', label: 'Date', format: formatDate }, { key: 'invoice_number', label: 'Invoice No.' },
            { key: 'business_name', label: 'Business' }, { key: 'address', label: 'Address' }, { key: 'item', label: 'Item' },
            { key: 'location', label: 'Location' }, { key: 'billing', label: 'Billing', format: formatMoney },
            { key: 'gr_number', label: 'GR No.' }, { key: 'date_paid', label: 'Date Paid', format: formatDate },
            { key: 'amount_paid', label: 'Paid', format: formatMoney }, { key: 'balance', label: 'Balance', format: formatMoney }
        ];
        exportToExcel(data, cols, 'invoices.xlsx');
    }
    async function showLedger(type) {
        try {
            let url = type === 'subsidiary' ? '/invoices/reports/subsidiary-ledger' : '/invoices/reports/general-ledger';
            const res = await fetch(url);
            const result = await res.json();
            const data = result.data || [];
            let columns, title;
            if (type === 'subsidiary') {
                columns = [
                    { key: 'invoice_number', label: 'Invoice No.' }, { key: 'business_name', label: 'Business' },
                    { key: 'address', label: 'Address' }, { key: 'item', label: 'Item' }, { key: 'location', label: 'Location' },
                    { key: 'billing', label: 'Billing', format: formatMoney }, { key: 'amount_paid', label: 'Paid', format: formatMoney },
                    { key: 'balance', label: 'Balance Due', format: formatMoney }, { key: 'invoice_date', label: 'Date', format: formatDate },
                    { key: 'date_paid', label: 'Last Payment', format: formatDate }
                ];
                title = 'Subsidiary Ledger - Outstanding Invoices';
            } else {
                columns = [
                    { key: 'item', label: 'Item' },
                    { key: 'total_outstanding', label: 'Total Outstanding', format: formatMoney }
                ];
                title = 'General Ledger - Outstanding per Item';
            }
            let html = `<table><thead><tr>${columns.map(c => `<th>${c.label}</th>`).join('')}</tr></thead><tbody>`;
            for (let row of data) {
                html += `<tr>${columns.map(c => `<td>${c.format ? c.format(row[c.key]) : escapeHtml(row[c.key]?.toString() || '—')}</td>`).join('')}</tr>`;
            }
            if (!data.length) html += `<tr><td colspan="${columns.length}">No records</td></tr>`;
            html += `</tbody></table>`;
            document.getElementById('ledgerTitle').innerText = title;
            document.getElementById('ledgerContent').innerHTML = html;
            document.getElementById('ledgerModal').style.display = 'block';
            document.getElementById('exportLedgerExcel').onclick = () => exportToExcel(data, columns, `${type}_ledger.xlsx`);
            document.getElementById('exportLedgerPdf').onclick = () => exportToPdf(data, columns, title);
        } catch(e) { alert('Error loading ledger: ' + e.message); }
    }
    async function editInvoice(id) {
        try {
            const res = await fetch(`/invoices/${id}`);
            const inv = (await res.json()).data;
            currentEditInvoiceId = id;
            await loadInvoicesModule();
            document.getElementById('inv_date').value = inv.invoice_date || '';
            document.getElementById('inv_number').value = inv.invoice_number || '';
            document.getElementById('inv_business').value = inv.business_name || '';
            document.getElementById('inv_address').value = inv.address || '';
            document.getElementById('inv_item').value = inv.item || '';
            document.getElementById('inv_location').value = inv.location || '';
            document.getElementById('inv_billing').value = inv.billing || 0;
            document.getElementById('inv_gr').value = inv.gr_number || '';
            document.getElementById('inv_datepaid').value = inv.date_paid || '';
            document.getElementById('inv_paid').value = inv.amount_paid || 0;
            document.getElementById('inv_balance').value = (parseFloat(inv.billing||0) - parseFloat(inv.amount_paid||0)).toFixed(2);
        } catch(e) { alert('Error loading invoice'); }
    }
    async function saveInvoice() {
        const get = id => document.getElementById(id)?.value || '';
        const billing = parseFloat(get('inv_billing')) || 0;
        const paid = parseFloat(get('inv_paid')) || 0;
        const payload = {
            invoice_date: get('inv_date'), invoice_number: get('inv_number'),
            business_name: get('inv_business'), address: get('inv_address'),
            item: get('inv_item'), location: get('inv_location'),
            billing, gr_number: get('inv_gr'), date_paid: get('inv_datepaid') || null,
            amount_paid: paid, balance: billing - paid
        };
        if (!payload.invoice_date || !payload.invoice_number || !payload.business_name) {
            alert('Date, invoice number and business name required');
            return;
        }
        const url = currentEditInvoiceId ? `/invoices/${currentEditInvoiceId}` : '/invoices';
        const method = currentEditInvoiceId ? 'PUT' : 'POST';
        try {
            const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await res.json();
            if (result.success) {
                ['inv_date','inv_number','inv_business','inv_address','inv_item','inv_location','inv_billing','inv_gr','inv_datepaid','inv_paid','inv_balance'].forEach(id => {
                    const el = document.getElementById(id); if (el) el.value = '';
                });
                currentEditInvoiceId = null;
                loadInvoicesModule();
            } else alert(result.message);
        } catch(e) { alert('Network error'); }
    }
    await refreshInvoiceTable();
}

// ================= Debt Collector Performance =================
async function loadDebtModule() {
    const content = document.getElementById('module-content');
    if (!content.querySelector('.debt-ui')) {
        content.innerHTML = `
            <div class="crud-form">
                <h3><i class="fas fa-plus-circle"></i> ${currentEditDebtId ? 'Edit' : 'New'} Collection</h3>
                <div class="form-grid">
                    <input type="date" id="debt_date" placeholder="Date*" />
                    <input type="text" id="debt_name" placeholder="Debt name*" />
                    <input type="text" id="debt_item" placeholder="Item" />
                    <input type="number" step="0.01" id="debt_amount" placeholder="Amount*" />
                    <input type="text" id="debt_ifmis" placeholder="IFMIS/GR" />
                </div>
                <div class="form-actions"><button id="saveDebtBtn" class="btn-primary">Save</button>
                ${currentEditDebtId ? '<button id="cancelDebtEdit" class="btn-secondary">Cancel</button>' : ''}</div>
            </div>
            <div class="filter-bar">
                <div><input type="text" id="debtSearch" placeholder="Search by debt name..." />
                <button id="clearDebtSearch">Clear</button></div>
                <div><label>From: <input type="date" id="debtFrom" /></label> <label>To: <input type="date" id="debtTo" /></label>
                <button id="exportDebtBtn" class="filter-btn btn-primary">Export Excel</button></div>
                <div><select id="debtPeriod"><option value="1">1 month</option><option value="3" selected>3 months</option>
                <option value="6">6 months</option><option value="9">9 months</option><option value="12">12 months</option></select>
                <button id="debtReportBtn" class="filter-btn btn-primary">Report</button></div>
            </div>
            <div class="data-table"><h3>Debt Collections</h3><div id="debtTableWrapper"></div></div>
            <div id="debtReportPanel" style="display:none;"><h3>Performance Report</h3><canvas id="debtChart" style="max-height:400px"></canvas><div id="debtReportData"></div><button id="closeDebtReport" class="btn-secondary">Close</button></div>
            <div class="debt-ui" style="display:none;"></div>
        `;
        document.getElementById('saveDebtBtn').onclick = saveDebt;
        if (currentEditDebtId) document.getElementById('cancelDebtEdit').onclick = () => { currentEditDebtId = null; loadDebtModule(); };
        document.getElementById('exportDebtBtn').onclick = exportDebtExcel;
        document.getElementById('debtReportBtn').onclick = showDebtReport;
        document.getElementById('closeDebtReport').onclick = () => { document.getElementById('debtReportPanel').style.display = 'none'; document.querySelector('.data-table').style.display = 'block'; };
        let timer;
        document.getElementById('debtSearch').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(refreshDebtTable, 300); });
        document.getElementById('clearDebtSearch').onclick = () => { document.getElementById('debtSearch').value = ''; refreshDebtTable(); };
    }
    async function refreshDebtTable() {
        const search = document.getElementById('debtSearch').value.toLowerCase();
        const from = document.getElementById('debtFrom').value, to = document.getElementById('debtTo').value;
        try {
            const res = await fetch('/debt');
            allDebtCollections = (await res.json()).data || [];
            let filtered = allDebtCollections.filter(d => (!search || d.debt_name.toLowerCase().includes(search)) &&
                (!from || d.collection_date >= from) && (!to || d.collection_date <= to));
            const cols = [
                { key: 'collection_date', label: 'Date', format: formatDate }, { key: 'debt_name', label: 'Debt Name' },
                { key: 'item', label: 'Item' }, { key: 'amount', label: 'Amount', format: formatMoney },
                { key: 'ifmis_gr', label: 'IFMIS/GR' }, { key: 'actions', label: '' }
            ];
            let html = `<table><thead><tr>${cols.map(c => `<th>${c.label}</th>`).join('')}</tr></thead><tbody>`;
            for (let rec of filtered) {
                html += `<tr>${cols.map(c => {
                    if (c.key === 'actions') return `<td><button class="editDebtBtn" data-id="${rec.id}"><i class="fas fa-edit"></i></button></td>`;
                    let val = rec[c.key];
                    if (c.format) val = c.format(val);
                    else val = escapeHtml(val?.toString() || '—');
                    return `<td>${val}</td>`;
                }).join('')}</tr>`;
            }
            if (!filtered.length) html += `<tr><td colspan="6">No records</td></tr>`;
            html += `</tbody></table>`;
            document.getElementById('debtTableWrapper').innerHTML = html;
            document.querySelectorAll('.editDebtBtn').forEach(b => b.addEventListener('click', () => editDebt(b.dataset.id)));
        } catch(e) { document.getElementById('debtTableWrapper').innerHTML = `<div class="error">${e.message}</div>`; }
    }
    async function exportDebtExcel() {
        const from = document.getElementById('debtFrom').value, to = document.getElementById('debtTo').value;
        let data = [...allDebtCollections];
        if (from) data = data.filter(d => d.collection_date >= from);
        if (to) data = data.filter(d => d.collection_date <= to);
        const cols = [
            { key: 'collection_date', label: 'Date', format: formatDate }, { key: 'debt_name', label: 'Debt Name' },
            { key: 'item', label: 'Item' }, { key: 'amount', label: 'Amount', format: formatMoney },
            { key: 'ifmis_gr', label: 'IFMIS/GR' }
        ];
        exportToExcel(data, cols, 'debt_collections.xlsx');
    }
    async function showDebtReport() {
        const months = document.getElementById('debtPeriod').value;
        try {
            const res = await fetch(`/debt/report?period_months=${months}`);
            const result = await res.json();
            const data = result.data || [];
            const labels = data.map(r => r.debt_name);
            const amounts = data.map(r => parseFloat(r.total_amount) || 0);
            const canvas = document.getElementById('debtChart');
            if (debtChart) debtChart.destroy();
            debtChart = new Chart(canvas, {
                type: 'bar',
                data: { labels, datasets: [{ label: `Total (last ${months} months)`, data: amounts, backgroundColor: '#2c7da0' }] },
                options: { scales: { y: { ticks: { callback: v => 'MK ' + v.toLocaleString() } } } }
            });
            const tableRows = data.map(r => `<tr><td>${escapeHtml(r.debt_name)}</td><td>${formatMoney(r.total_amount)}</td></tr>`).join('');
            document.getElementById('debtReportData').innerHTML = `<table><thead><tr><th>Debt Name</th><th>Total Amount</th></tr></thead><tbody>${tableRows || '<tr><td colspan="2">No data</td></tr>'}</tbody></table>`;
            document.querySelector('.data-table').style.display = 'none';
            document.getElementById('debtReportPanel').style.display = 'block';
        } catch(e) { alert('Report error: ' + e.message); }
    }
    async function saveDebt() {
        const get = id => document.getElementById(id)?.value || '';
        const payload = {
            collection_date: get('debt_date'), debt_name: get('debt_name'), item: get('debt_item'),
            amount: parseFloat(get('debt_amount')) || 0, ifmis_gr: get('debt_ifmis')
        };
        if (!payload.collection_date || !payload.debt_name) { alert('Date and debt name required'); return; }
        const url = currentEditDebtId ? `/debt/${currentEditDebtId}` : '/debt';
        const method = currentEditDebtId ? 'PUT' : 'POST';
        try {
            const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await res.json();
            if (result.success) {
                ['debt_date','debt_name','debt_item','debt_amount','debt_ifmis'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
                currentEditDebtId = null;
                loadDebtModule();
            } else alert(result.message);
        } catch(e) { alert('Network error'); }
    }
    async function editDebt(id) {
        try {
            const res = await fetch(`/debt/${id}`);
            const rec = (await res.json()).data;
            currentEditDebtId = id;
            await loadDebtModule();
            document.getElementById('debt_date').value = rec.collection_date || '';
            document.getElementById('debt_name').value = rec.debt_name || '';
            document.getElementById('debt_item').value = rec.item || '';
            document.getElementById('debt_amount').value = rec.amount || 0;
            document.getElementById('debt_ifmis').value = rec.ifmis_gr || '';
        } catch(e) { alert('Error loading record'); }
    }
    await refreshDebtTable();
}

// ================= Market Fee Collections =================
async function loadMarketModule() {
    const content = document.getElementById('module-content');
    if (!content.querySelector('.market-ui')) {
        content.innerHTML = `
            <div class="crud-form">
                <h3><i class="fas fa-plus-circle"></i> ${currentEditMarketId ? 'Edit' : 'New'} Market Fee</h3>
                <div class="form-grid">
                    <input type="date" id="market_date" placeholder="Date*" />
                    <input type="text" id="market_name" placeholder="Market name*" />
                    <input type="text" id="market_seller" placeholder="Ticket seller*" />
                    <input type="number" step="0.01" id="market_fee" placeholder="Market fee*" />
                    <input type="number" step="0.01" id="market_bueral" placeholder="Bueral fee" />
                    <input type="text" id="market_ifmis" placeholder="IFMIS/GR" />
                </div>
                <div class="form-actions"><button id="saveMarketBtn" class="btn-primary">Save</button>
                ${currentEditMarketId ? '<button id="cancelMarketEdit" class="btn-secondary">Cancel</button>' : ''}</div>
            </div>
            <div class="filter-bar">
                <div><input type="text" id="marketSearch" placeholder="Search by market or seller..." />
                <button id="clearMarketSearch">Clear</button></div>
                <div><label>From: <input type="date" id="marketFrom" /></label> <label>To: <input type="date" id="marketTo" /></label>
                <button id="exportMarketBtn" class="filter-btn btn-primary">Export Excel</button></div>
            </div>
            <div class="data-table"><h3>Market Fee Collections</h3><div id="marketTableWrapper"></div></div>
            <div class="data-table" style="margin-top:2rem;"><h3>Market Report (by Market & Seller)</h3>
                <div class="filter-bar"><label>From: <input type="date" id="reportFrom" /></label><label>To: <input type="date" id="reportTo" /></label>
                <button id="genMarketReport" class="filter-btn btn-primary">Generate Report</button>
                <button id="exportMarketReport" class="filter-btn btn-primary">Export Report</button></div>
                <div id="marketReportWrapper"></div>
            </div>
            <div class="market-ui" style="display:none;"></div>
        `;
        document.getElementById('saveMarketBtn').onclick = saveMarketFee;
        if (currentEditMarketId) document.getElementById('cancelMarketEdit').onclick = () => { currentEditMarketId = null; loadMarketModule(); };
        document.getElementById('exportMarketBtn').onclick = exportMarketExcel;
        document.getElementById('genMarketReport').onclick = generateMarketReport;
        document.getElementById('exportMarketReport').onclick = exportMarketReportExcel;
        let timer;
        document.getElementById('marketSearch').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(refreshMarketTable, 300); });
        document.getElementById('clearMarketSearch').onclick = () => { document.getElementById('marketSearch').value = ''; refreshMarketTable(); };
    }
    async function refreshMarketTable() {
        const search = document.getElementById('marketSearch').value.toLowerCase();
        const from = document.getElementById('marketFrom').value, to = document.getElementById('marketTo').value;
        try {
            const res = await fetch('/market');
            allMarketFees = (await res.json()).data || [];
            let filtered = allMarketFees.filter(m => (!search || m.market_name?.toLowerCase().includes(search) || m.ticket_seller?.toLowerCase().includes(search)) &&
                (!from || m.collection_date >= from) && (!to || m.collection_date <= to));
            const cols = [
                { key: 'collection_date', label: 'Date', format: formatDate }, { key: 'market_name', label: 'Market Name' },
                { key: 'ticket_seller', label: 'Ticket Seller' }, { key: 'market_fee', label: 'Market Fee', format: formatMoney },
                { key: 'bueral_fee', label: 'Bueral Fee', format: formatMoney }, { key: 'ifmis_gr', label: 'IFMIS/GR' },
                { key: 'actions', label: '' }
            ];
            let html = `<table><thead><tr>${cols.map(c => `<th>${c.label}</th>`).join('')}</tr></thead><tbody>`;
            for (let rec of filtered) {
                html += `<tr>${cols.map(c => {
                    if (c.key === 'actions') return `<td><button class="editMarketBtn" data-id="${rec.id}"><i class="fas fa-edit"></i></button></td>`;
                    let val = rec[c.key];
                    if (c.format) val = c.format(val);
                    else val = escapeHtml(val?.toString() || '—');
                    return `<td>${val}</td>`;
                }).join('')}</tr>`;
            }
            if (!filtered.length) html += `<tr><td colspan="7">No records</td></tr>`;
            html += `</tbody></table>`;
            document.getElementById('marketTableWrapper').innerHTML = html;
            document.querySelectorAll('.editMarketBtn').forEach(b => b.addEventListener('click', () => editMarketFee(b.dataset.id)));
        } catch(e) { document.getElementById('marketTableWrapper').innerHTML = `<div class="error">${e.message}</div>`; }
    }
    async function exportMarketExcel() {
        const from = document.getElementById('marketFrom').value, to = document.getElementById('marketTo').value;
        let data = [...allMarketFees];
        if (from) data = data.filter(m => m.collection_date >= from);
        if (to) data = data.filter(m => m.collection_date <= to);
        const cols = [
            { key: 'collection_date', label: 'Date', format: formatDate }, { key: 'market_name', label: 'Market Name' },
            { key: 'ticket_seller', label: 'Ticket Seller' }, { key: 'market_fee', label: 'Market Fee', format: formatMoney },
            { key: 'bueral_fee', label: 'Bueral Fee', format: formatMoney }, { key: 'ifmis_gr', label: 'IFMIS/GR' }
        ];
        exportToExcel(data, cols, 'market_fees.xlsx');
    }
    async function generateMarketReport() {
        const from = document.getElementById('reportFrom').value, to = document.getElementById('reportTo').value;
        let data = [...allMarketFees];
        if (from) data = data.filter(m => m.collection_date >= from);
        if (to) data = data.filter(m => m.collection_date <= to);
        const groups = {};
        data.forEach(m => {
            const key = `${m.market_name}|${m.ticket_seller}`;
            if (!groups[key]) groups[key] = { market_name: m.market_name, ticket_seller: m.ticket_seller, market_fee: 0, bueral_fee: 0 };
            groups[key].market_fee += parseFloat(m.market_fee) || 0;
            groups[key].bueral_fee += parseFloat(m.bueral_fee) || 0;
        });
        window.marketReportData = Object.values(groups);
        const cols = [
            { key: 'market_name', label: 'Market Name' }, { key: 'ticket_seller', label: 'Ticket Seller' },
            { key: 'market_fee', label: 'Market Fee', format: formatMoney },
            { key: 'bueral_fee', label: 'Bueral Fee', format: formatMoney }
        ];
        let html = `<table><thead><tr>${cols.map(c => `<th>${c.label}</th>`).join('')}</tr></thead><tbody>`;
        for (let r of window.marketReportData) {
            html += `<tr>${cols.map(c => `<td>${c.format ? c.format(r[c.key]) : escapeHtml(r[c.key]?.toString() || '—')}</td>`).join('')}</tr>`;
        }
        if (!window.marketReportData.length) html += `<tr><td colspan="4">No data</td></tr>`;
        html += `</tbody></table>`;
        document.getElementById('marketReportWrapper').innerHTML = html;
    }
    function exportMarketReportExcel() {
        if (!window.marketReportData || !window.marketReportData.length) { alert('Generate report first'); return; }
        const cols = [
            { key: 'market_name', label: 'Market Name' }, { key: 'ticket_seller', label: 'Ticket Seller' },
            { key: 'market_fee', label: 'Market Fee', format: formatMoney },
            { key: 'bueral_fee', label: 'Bueral Fee', format: formatMoney }
        ];
        exportToExcel(window.marketReportData, cols, 'market_report.xlsx');
    }
    async function saveMarketFee() {
        const get = id => document.getElementById(id)?.value || '';
        const payload = {
            collection_date: get('market_date'), market_name: get('market_name'), ticket_seller: get('market_seller'),
            market_fee: parseFloat(get('market_fee')) || 0, bueral_fee: parseFloat(get('market_bueral')) || 0,
            ifmis_gr: get('market_ifmis')
        };
        if (!payload.collection_date || !payload.market_name || !payload.ticket_seller) {
            alert('Date, market name and ticket seller required');
            return;
        }
        const url = currentEditMarketId ? `/market/${currentEditMarketId}` : '/market';
        const method = currentEditMarketId ? 'PUT' : 'POST';
        try {
            const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await res.json();
            if (result.success) {
                ['market_date','market_name','market_seller','market_fee','market_bueral','market_ifmis'].forEach(id => {
                    const el = document.getElementById(id); if (el) el.value = '';
                });
                currentEditMarketId = null;
                loadMarketModule();
            } else alert(result.message);
        } catch(e) { alert('Network error'); }
    }
    async function editMarketFee(id) {
        try {
            const res = await fetch(`/market/${id}`);
            const rec = (await res.json()).data;
            currentEditMarketId = id;
            await loadMarketModule();
            document.getElementById('market_date').value = rec.collection_date || '';
            document.getElementById('market_name').value = rec.market_name || '';
            document.getElementById('market_seller').value = rec.ticket_seller || '';
            document.getElementById('market_fee').value = rec.market_fee || 0;
            document.getElementById('market_bueral').value = rec.bueral_fee || 0;
            document.getElementById('market_ifmis').value = rec.ifmis_gr || '';
        } catch(e) { alert('Error loading record'); }
    }
    await refreshMarketTable();
}

// ================= Module Dispatcher =================
const modules = {
    business: { title: 'Business Licenses', desc: 'Manage licenses and fees', loader: loadBusinessModule },
    invoices: { title: 'Invoices Issued', desc: 'Create invoices, track payments', loader: loadInvoicesModule },
    rentals: { title: 'Rentals', desc: 'Tenant management (coming soon)', loader: () => document.getElementById('module-content').innerHTML = '<div class="placeholder-card">Rentals module - details later</div>' },
    debt: { title: 'Debt Collector Performance', desc: 'Track collections', loader: loadDebtModule },
    market: { title: 'Market Fee Collections', desc: 'Market fees and bueral fees', loader: loadMarketModule }
};

function loadModule(id) {
    const m = modules[id];
    document.getElementById('module-title').innerHTML = m.title;
    document.getElementById('module-desc').innerHTML = m.desc;
    m.loader();
    document.querySelectorAll('.nav-item').forEach(btn => {
        if (btn.dataset.module === id) btn.classList.add('active');
        else btn.classList.remove('active');
    });
}

document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => loadModule(btn.dataset.module)));
loadModule('business');