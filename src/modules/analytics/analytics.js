"use strict";
    /* ================= REPORT & OTHER VIEWS ================= */
    const V = {};
    V.dashboard = () => {
      const td = today(); const ts = liveSales().filter(s => s.date === td);
      const salesT = ts.reduce((a, s) => a + s.total, 0);
      const credit = S.customers.reduce((a, c) => a + Math.max(0, num(c.balance)), 0);
      const owe = S.suppliers.reduce((a, c) => a + Math.max(0, num(c.balance)), 0);
      const low = S.products.filter(p => p.active !== false && num(p.stock) <= num(p.min_stock));
      const exp = S.batches.filter(b => b.qty > 0 && b.expiry && daysBetween(td, b.expiry) <= 30);
      const recent = [...S.sales].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8);
      return `${!S.products.length ? `<div class="info">Your product list is empty. <button class="btn sm" data-act="pmOpen">Open Product Master</button> to add products, or connect this computer to the cloud in Settings to download them.</div>` : ''}
  <div class="tiles"><div class="tile ok"><div class="v">${money(salesT)}</div><div class="l">Sales today, ${ts.length} bills</div></div><div class="tile"><div class="v">${S.parked.filter(p => p.status === 'open').length}</div><div class="l">Held bills</div></div>
  <div class="tile ${credit > 0 ? 'warn' : ''}"><div class="v">${money(credit)}</div><div class="l">Customers owe you</div></div><div class="tile"><div class="v">${money(owe)}</div><div class="l">You owe suppliers</div></div>
  <div class="tile ${low.length ? 'bad' : ''}"><div class="v">${low.length}</div><div class="l">At or below reorder qty</div></div><div class="tile ${exp.length ? 'warn' : ''}"><div class="v">${exp.length}</div><div class="l">Batches expiring in 30 days</div></div></div>
  <div class="grid2"><div><h3>Recent bills</h3>${table(['Bill', 'Time', 'Customer', '#Total', 'Status'], recent.map(s => `<tr><td><button class="btn ghost sm" data-act="viewBill" data-id="${s.id}">${esc(s.bill_no)}</button></td><td>${fmtDT(s.created_at)}</td><td>${esc(s.customer_name)}</td><td class="num">${money(s.total)}</td><td>${s.balance_due > 0 ? `<span class="chip warn">Due ${money(s.balance_due)}</span>` : '<span class="chip ok">Paid</span>'}</td></tr>`), 'No bills yet.')}</div>
  <div><h3>Reorder list</h3>${table(['Code', 'Product', '#Stock', '#Reorder'], low.slice(0, 12).map(p => `<tr><td>${esc(p.code)}</td><td>${esc(p.name)}</td><td class="num">${fq(p.stock)} ${esc(p.unit)}</td><td class="num">${fq(p.min_stock)}</td></tr>`), 'Every product is above its reorder quantity.')}</div></div>`;
    };
    let PK_SEL = null;
    function parkedGridHtml(isModal) {
      const ps = S.parked.filter(p => p.status === 'open');
      if (!PK_SEL || !ps.some(p => p.id === PK_SEL)) PK_SEL = ps[0]?.id || null;
      const totAmt = ps.reduce((a, p) => a + totals(p.draft).total, 0);
      const n = Math.max(14, ps.length);
      let rows = '';
      for (let i = 0; i < n; i++) {
        const p = ps[i];
        if (p) {
          const sel = p.id === PK_SEL ? 'pk-sel' : '';
          rows += `<tr class="pk-row ${sel}" data-pkid="${p.id}" tabindex="0"><td class="sn">${i + 1}</td><td class="pt pk-name">${esc(p.label)}</td><td class="pt">${fmtDT(p.created_at)}</td><td class="pt">${esc(p.cashier)}</td><td class="pt" style="text-align:right">${p.draft.items.length}</td><td class="pt" style="text-align:right"><b>${amt(totals(p.draft).total)}</b></td></tr>`;
        } else {
          rows += `<tr><td class="sn">${i + 1}</td><td class="pt">&nbsp;</td><td class="pt"></td><td class="pt"></td><td class="pt"></td><td class="pt"></td></tr>`;
        }
      }
      const dis = PK_SEL ? '' : 'disabled';
      return `<div class="bh" style="gap:8px 18px">
        <div class="bf"><span class="lbl">HELD BILLS</span><span class="pk" style="background:#fff;min-width:70px">${ps.length}</span></div>
        <div class="bf"><span class="lbl">DATE</span><span class="pk" style="background:#fff">${dmy(today())}</span></div>
        <div class="bf"><span class="lbl">USER</span><span class="pk" style="background:#f2f23a;border-color:#9a9a20">${esc((S.settings.cashier || '').toUpperCase())}</span></div>
      </div>
      <div class="vgwrap"><table class="vg"><thead><tr><th>SNO</th><th>HELD BILL NAME</th><th>DATE / TIME</th><th>CASHIER</th><th style="text-align:right">ITEMS</th><th style="text-align:right">AMOUNT</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="row" style="justify-content:center;align-items:center;gap:12px;margin:10px 0 6px"><span class="lbl" style="font-weight:700">TOTAL AMOUNT</span><span class="pk" style="background:#e9edd9;min-width:130px;justify-content:flex-end">${amt(totAmt)}</span></div>
      <div class="fbtns" style="justify-content:center;gap:8px;flex-wrap:wrap">
        <button type="button" class="qb" data-act="recall" data-id="${PK_SEL || ''}" ${dis}><u>R</u>estore</button>
        <button type="button" class="qb" data-act="renamePark" data-id="${PK_SEL || ''}" ${dis}><u>E</u>dit Name</button>
        <button type="button" class="qb" data-act="dropPark" data-id="${PK_SEL || ''}" ${dis}><u>D</u>iscard</button>
        ${isModal ? `<button type="button" class="qb" data-act="close"><u>C</u>lose</button>` : `<button type="button" class="qb" data-act="exitWin"><u>C</u>lose</button>`}
      </div>`;
    }
    function parkedTable() { return parkedGridHtml(false); }
    function billsView() { return `<div class="row" style="margin-bottom:10px"><label class="f">Search bill no. or customer<input data-filter="bills" value="${esc(FILTER.bills || '')}"></label><label class="f">Date<input type="date" data-filter="billsDate" value="${esc(FILTER.billsDate || '')}"></label></div><div id="list-bills">${billList()}</div>` }
    function billList() {
      const q = (FILTER.bills || '').toLowerCase(), dt = FILTER.billsDate || '';
      const list = [...S.sales].filter(s => (!q || String(s.bill_no).toLowerCase().includes(q) || (s.customer_name || '').toLowerCase().includes(q)) && (!dt || s.date === dt)).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 300);
      return table(['Bill', 'Date', 'Type', 'Customer', 'Mode', '#Total', '#Paid', '#Due', 'Status', ''], list.map(s => `<tr><td>${esc(s.bill_no)}</td><td>${fmtDT(s.created_at)}</td><td>${esc((s.invoice_type || 'pos').toUpperCase())}</td><td>${esc(s.customer_name)}</td><td>${esc(s.pay_mode)}</td><td class="num">${money(s.total)}</td><td class="num">${money(s.paid)}</td><td class="num">${s.balance_due > 0 ? money(s.balance_due) : '–'}</td><td>${statusChip(s)}</td><td><button class="btn ghost sm" data-act="viewBill" data-id="${s.id}">View</button></td></tr>`), 'No bills match.');
    }
    const statusChip = s => s.status === 'cancelled' ? '<span class="chip bad">Cancelled</span>' : s.status === 'edited' ? '<span class="chip warn">Edited</span>' : s.status === 'returned' ? '<span class="chip bad">Returned</span>' : s.status === 'partly returned' ? '<span class="chip warn">Part returned</span>' : '<span class="chip ok">Completed</span>';
    V.products = () => { const cats = [...new Set(S.products.map(p => p.category).filter(Boolean))].sort(); return `<div class="row" style="margin-bottom:10px"><label class="f" style="flex:1;min-width:200px">Search code, barcode or name<input data-filter="products" value="${esc(FILTER.products || '')}" placeholder="Code or name"></label><label class="f">Group<select data-filter="productsCat"><option value="">All groups</option>${cats.map(c => opt(c, c, FILTER.productsCat)).join('')}</select></label><button class="btn" data-act="pmOpen">New product</button></div><div id="list-products">${productList()}</div>` };
    function productList() {
      const q = (FILTER.products || '').toLowerCase(), c = FILTER.productsCat || '';
      const list = S.products.filter(p => (!q || String(p.code).includes(q) || (p.barcode || '').includes(q) || p.name.toLowerCase().includes(q) || (p.name_ta || '').includes(q)) && (!c || p.category === c)).sort((a, b) => (+a.code || 0) - (+b.code || 0) || String(a.code).localeCompare(String(b.code)));
      return table(['Code', 'Barcode', 'Name', 'Tamil', 'Group', 'Rack', '#MRP', '#Sales', '#Cost', '#GST', '#Stock', ''], list.map(p => `<tr><td><b>${esc(p.code)}</b></td><td>${esc(p.barcode || '–')}</td><td>${esc(p.name)}${p.active === false ? ' <span class="chip">Inactive</span>' : ''}</td><td>${esc(p.name_ta || '')}</td><td>${esc(p.category || '')}</td><td>${esc(p.rack || '')}</td><td class="num">${amt(p.mrp)}</td><td class="num">${amt(p.price)}</td><td class="num">${amt(p.cost)}</td><td class="num">${p.gst}%</td><td class="num">${num(p.stock) <= num(p.min_stock) ? `<span class="chip bad">${fq(p.stock)}</span>` : fq(p.stock)}</td><td><button class="btn ghost sm" data-act="pmOpen" data-id="${p.id}">Edit</button></td></tr>`), S.products.length ? 'No products match.' : 'No products yet.');
    }
    let CUST_EDIT_ID = null;
    V.customers = () => {
      const dueCnt = S.customers.filter(c => num(c.balance) > 0).length;
      const totDue = S.customers.reduce((a, c) => a + Math.max(0, num(c.balance)), 0);
      const rec = CUST_EDIT_ID ? byId('customers', CUST_EDIT_ID) : null;
      const c = rec || { code: nextAccCode('customer'), name: '', phone: '', address: '', gstin: '', credit_limit: S.settings.default_credit_limit };
      return `<div class="tiles">
        <div class="tile"><div class="v">${S.customers.length}</div><div class="l">Total customers</div></div>
        <div class="tile ${dueCnt ? 'warn' : ''}"><div class="v">${dueCnt}</div><div class="l">With balance due</div></div>
        <div class="tile ${totDue > 0 ? 'warn' : 'ok'}"><div class="v">${money(totDue)}</div><div class="l">Total receivable</div></div>
      </div>
      <div class="panel" style="margin-bottom:10px">
        <h3 style="margin:0 0 8px">${rec ? `Edit Customer (${esc(rec.code)})` : 'Add New Customer'}</h3>
        <form data-form="custSave" data-id="${rec ? rec.id : ''}">
          <div class="formgrid">
            <label class="f">Code<input name="code" required value="${esc(c.code)}"></label>
            <label class="f wide">Customer Name<input id="cust_name" name="name" required value="${esc(c.name)}" placeholder="Full name"></label>
            <label class="f">Phone<input name="phone" value="${esc(c.phone || '')}" placeholder="Mobile / phone"></label>
            <label class="f wide">Address<input name="address" value="${esc(c.address || '')}" placeholder="Street, area, city"></label>
            <label class="f">GSTIN<input name="gstin" value="${esc(c.gstin || '')}" maxlength="15" placeholder="Optional 15-char GSTIN"></label>
            <label class="f">Credit Limit (₹)<input name="credit_limit" type="number" step="0.01" min="0" value="${esc(c.credit_limit ?? S.settings.default_credit_limit)}"></label>
            ${rec ? `<div class="f">Current Balance<b style="padding:7px 0;color:var(--ink)">${drcr(num(rec.balance))}</b></div>` : `<label class="f">Opening Balance<input name="opening" type="number" step="0.01" min="0" placeholder="0.00"></label><label class="f">Dr / Cr<select name="ob_side">${opt('Dr', 'Dr (Owes you)', 'Dr')}${opt('Cr', 'Cr (Advance)', 'Dr')}</select></label>`}
          </div>
          <div class="fbtns" style="margin-top:10px;gap:8px">
            <button type="submit" class="qb"><u>S</u>ave Customer</button>
            <button type="button" class="qb" data-act="custReset">${rec ? 'New / Cancel Edit' : 'Clear'}</button>
          </div>
        </form>
      </div>
      <div class="row" style="margin-bottom:10px;gap:8px;align-items:end;flex-wrap:wrap">
        <label class="f" style="flex:1;min-width:220px">Search name, phone, code, address or GSTIN<input data-filter="customers" value="${esc(FILTER.customers || '')}"></label>
        <label class="f">Show<select data-filter="custMode">${opt('', 'All customers', FILTER.custMode)}${opt('due', 'With balance due', FILTER.custMode)}${opt('over', 'Over credit limit', FILTER.custMode)}</select></label>
      </div><div id="list-customers">${customerList()}</div>`;
    };
    function customerList() {
      const q = (FILTER.customers || '').toLowerCase(), m = FILTER.custMode || '';
      const list = S.customers.filter(c =>
        (!q || c.name.toLowerCase().includes(q) || (c.phone || '').toLowerCase().includes(q) || (c.code || '').toLowerCase().includes(q) || (c.address || '').toLowerCase().includes(q) || (c.gstin || '').toLowerCase().includes(q)) &&
        (m !== 'due' || num(c.balance) > 0) &&
        (m !== 'over' || (num(c.credit_limit) > 0 && num(c.balance) > num(c.credit_limit)))
      ).sort((a, b) => a.name.localeCompare(b.name));
      return table(['Code', 'Name', 'Phone', 'Address', 'GSTIN', '#Credit limit', '#Bills / Spend', '#Balance due', 'Last bill', ''], list.map(c => {
        const cs = liveSales().filter(s => s.customer_id === c.id);
        const spend = cs.reduce((a, s) => a + num(s.total), 0);
        const last = cs.sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
        const over = num(c.credit_limit) > 0 && num(c.balance) > num(c.credit_limit);
        return `<tr><td><b>${esc(c.code)}</b></td><td>${esc(c.name)}</td><td>${esc(c.phone || '–')}</td><td class="wrap">${esc(c.address || '–')}</td><td>${esc(c.gstin || '–')}</td><td class="num">${num(c.credit_limit) ? money(c.credit_limit) : 'No limit'}</td><td class="num">${cs.length ? `${cs.length} (${money(spend)})` : '–'}</td><td class="num">${over ? `<span class="chip bad">${money(c.balance)}</span>` : num(c.balance) > 0 ? `<span class="chip warn">${money(c.balance)}</span>` : money(c.balance)}</td><td>${last ? fmtD(last.date) : '–'}</td><td style="white-space:nowrap"><button class="qb sm" data-act="billCust" data-id="${c.id}">Bill</button> <button class="btn ghost sm" data-act="ledger" data-type="customer" data-id="${c.id}">Ledger</button><button class="btn ghost sm" data-act="receive" data-id="${c.id}">Receive</button><button class="btn ghost sm" data-act="custEdit" data-id="${c.id}">Edit</button></td></tr>`;
      }), 'No customers match.')
    }
    V.suppliers = () => `<div class="row" style="margin-bottom:10px"><span class="muted" style="flex:1">Balance is what you still owe each supplier.</span><button class="btn" data-act="amOpen" data-grp="supplier">Add supplier</button></div>${table(['Code', 'Name', 'Phone', 'GSTIN', '#You owe', 'Purchases', ''], [...S.suppliers].sort((a, b) => a.name.localeCompare(b.name)).map(s => `<tr><td>${esc(s.code)}</td><td>${esc(s.name)}</td><td>${esc(s.phone)}</td><td>${esc(s.gstin)}</td><td class="num">${num(s.balance) > 0 ? `<span class="chip warn">${money(s.balance)}</span>` : money(s.balance)}</td><td>${S.purchases.filter(p => p.supplier_id === s.id).length}</td><td><button class="btn ghost sm" data-act="ledger" data-type="supplier" data-id="${s.id}">Ledger</button><button class="btn ghost sm" data-act="paySupplier" data-id="${s.id}">Pay</button><button class="btn ghost sm" data-act="amEdit" data-type="supplier" data-id="${s.id}">Edit</button></td></tr>`), 'No suppliers yet.')}`;
    V.stock = () => {
      const sub = curSub('stock', 'list'); const tabs = subtabs('stock', [['list', 'Stock levels'], ['adjust', 'Adjust stock'], ['moves', 'Stock movements']]);
      if (sub === 'adjust') return `${tabs}<div class="panel"><form data-form="adjust"><div class="formgrid"><label class="f">Product code or barcode<input name="code" id="adjCode" required></label><div class="f">Product<b id="adjName" style="color:var(--ink);padding:7px 0">–</b></div>
    <label class="f">Change<select name="dir"><option value="in">Add to stock</option><option value="out">Remove from stock</option><option value="set">Set exact count</option></select></label><label class="f">Quantity<input name="qty" type="number" step="any" min="0" required></label>
    <label class="f">Reason<select name="reason"><option>Stock count correction</option><option>Opening stock</option><option>Damaged</option><option>Expired</option><option>Own use</option><option>Theft or loss</option><option>Free sample</option></select></label><label class="f wide">Note<input name="note"></label></div><div class="actions"><button class="btn">Save adjustment</button></div></form></div>`;
      if (sub === 'moves') return `${tabs}${table(['Date', 'Product', 'Type', '#Qty', 'Reference', 'Note'], [...S.moves].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 400).map(m => `<tr><td>${fmtDT(m.created_at)}</td><td>${esc(m.product_name)}</td><td>${esc(m.kind)}</td><td class="num" style="color:${m.qty < 0 ? 'var(--bad)' : 'var(--ok)'}">${m.qty > 0 ? '+' : ''}${fq(m.qty)}</td><td>${esc(m.ref)}</td><td class="wrap">${esc(m.note)}</td></tr>`), 'No stock movements yet.')}`;
      return `${tabs}<div class="row" style="margin-bottom:10px"><label class="f" style="flex:1">Search<input data-filter="stock" value="${esc(FILTER.stock || '')}"></label><label class="f">Show<select data-filter="stockMode">${opt('', 'All products', FILTER.stockMode)}${opt('low', 'Reorder list only', FILTER.stockMode)}${opt('neg', 'Below zero', FILTER.stockMode)}</select></label></div><div id="list-stock">${stockList()}</div>`;
    };
    function stockList() {
      const q = (FILTER.stock || '').toLowerCase(), m = FILTER.stockMode || ''; const list = S.products.filter(p => (!q || String(p.code).includes(q) || p.name.toLowerCase().includes(q)) && (m !== 'low' || num(p.stock) <= num(p.min_stock)) && (m !== 'neg' || num(p.stock) < 0)); const val = list.reduce((a, p) => a + Math.max(0, num(p.stock)) * num(p.cost), 0);
      return `<p class="muted small">Stock value at cost: <b>${money(val)}</b> for ${list.length} products</p>` + table(['Code', 'Product', 'Rack', '#In stock', '#Reorder', '#Cost value', 'Status'], list.map(p => `<tr><td>${esc(p.code)}</td><td>${esc(p.name)}</td><td>${esc(p.rack || '')}</td><td class="num">${fq(p.stock)} ${esc(p.unit)}</td><td class="num">${fq(p.min_stock)}</td><td class="num">${money(Math.max(0, num(p.stock)) * num(p.cost))}</td><td>${num(p.stock) < 0 ? '<span class="chip bad">Below zero</span>' : num(p.stock) <= num(p.min_stock) ? '<span class="chip warn">Reorder</span>' : '<span class="chip ok">OK</span>'}</td></tr>`), 'No products to show.')
    }
    function stockAfter() { const c = $('#adjCode'); if (c) { c.addEventListener('input', () => { const p = findByCode(c.value); $('#adjName').textContent = p ? `${p.name} – now ${fq(p.stock)} ${p.unit}` : '–' }); c.focus() } }
    function purHistory() { return table(['Date', 'Bill No', 'Type', 'Supplier', '#Items', '#Net', '#Paid', '#Due', ''], [...S.purchases].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(p => `<tr><td>${fmtD(p.date)}</td><td>${esc(p.inv_no)}</td><td>${p.ptype === 'credit' ? 'Credit' : 'Cash'}</td><td>${esc(p.supplier_name)}</td><td class="num">${p.items.length}</td><td class="num">${money(p.total)}</td><td class="num">${money(p.paid)}</td><td class="num">${p.due > 0 ? money(p.due) : '–'}</td><td><button class="btn ghost sm" data-act="viewPurchase" data-id="${p.id}">View</button></td></tr>`), 'No purchases recorded yet.') }
    function cashBook(d) {
      const ins = [], outs = [];
      const cs = liveSales().filter(s => s.date === d && baseMode(s.pay_mode) === 'cash').reduce((a, s) => a + s.paid_at_sale, 0); if (cs) ins.push(['Cash sales', cs]);
      S.ledger.filter(l => l.date === d && l.mode === 'cash').forEach(l => {
        if (l.party_type === 'customer' && l.kind === 'payment') ins.push(['Received from ' + custName(l.party_id) + ' (' + l.ref + ')', l.credit]);
        else if (l.party_type === 'customer' && l.kind === 'refund') outs.push(['Refund to ' + custName(l.party_id), l.debit]);
        else if (l.party_type === 'supplier' && l.kind === 'payment') outs.push(['Paid ' + supName(l.party_id) + ' (' + (l.ref || '') + ')', l.debit]);
        else if (l.party_type === 'supplier' && l.kind === 'receipt') ins.push(['Received from ' + supName(l.party_id), l.credit]);
        else if (l.party_type === 'account') { const a = byId('accounts', l.party_id); if (l.kind === 'receipt') ins.push([(a ? a.name : 'Account') + ' (' + l.ref + ')', l.credit]); else if (l.kind === 'payment' && (!a || a.grp !== 'expense')) outs.push([(a ? a.name : 'Account') + ' (' + l.ref + ')', l.debit]) }
      });
      S.purchases.filter(p => p.date === d && !p.supplier_id && p.pay_mode === 'cash' && p.paid > 0).forEach(p => outs.push(['Cash purchase ' + p.inv_no, p.paid]));
      liveExp().filter(x => x.date === d && x.mode === 'cash').forEach(x => outs.push(['Expense: ' + x.category, num(x.amount)]));
      const rf = S.returns.filter(r => r.date === d && r.kind === 'sale' && r.refund_mode === 'cash').reduce((a, r) => a + r.total, 0); if (rf) outs.push(['Cash refunds on returns', rf]);
      return { ins, outs, tin: ins.reduce((a, r) => a + r[1], 0), tout: outs.reduce((a, r) => a + r[1], 0), collected: S.ledger.filter(l => l.date === d && l.party_type === 'customer' && l.kind === 'payment').reduce((a, l) => a + l.credit, 0) };
    }
    V.accounts = () => {
      const sub = curSub('accounts', 'cash'); const tabs = subtabs('accounts', [['cash', 'Cash book'], ['expenses', 'Expenses'], ['summary', 'Day summary']]); const d = FILTER.accDate || today();
      const dateRow = `<div class="row" style="margin-bottom:10px"><label class="f">Date<input type="date" data-filter="accDate" data-rerender="1" value="${esc(d)}"></label></div>`;
      if (sub === 'expenses') return `${tabs}<p class="small muted">Expenses paid through Payments vouchers appear here automatically. You can also add one directly.</p><div class="panel"><form data-form="expense"><div class="formgrid"><label class="f">Date<input type="date" name="date" value="${today()}" required></label><label class="f">Category<input name="category" list="expcats" required><datalist id="expcats">${DEFAULT_HEADS.filter(h => h[1] === 'expense').map(h => `<option value="${h[0]}">`).join('')}</datalist></label><label class="f">Amount (₹)<input name="amount" type="number" step="0.01" min="0" required></label><label class="f">Paid by<select name="mode">${['cash', 'upi', 'bank', 'card'].map(m => opt(m, m, 'cash')).join('')}</select></label><label class="f wide">Note<input name="note"></label></div><div class="actions"><button class="btn">Add expense</button></div></form></div>
   ${table(['Date', 'Category', 'Mode', '#Amount', 'Note', ''], [...liveExp()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 300).map(x => `<tr><td>${fmtD(x.date)}</td><td>${esc(x.category)}</td><td>${esc(x.mode)}</td><td class="num">${money(x.amount)}</td><td class="wrap">${esc(x.note)}</td><td><button class="btn ghost sm" data-act="delExpense" data-id="${x.id}">Delete</button></td></tr>`), 'No expenses recorded.')}`;
      const cb = cashBook(d);
      if (sub === 'summary') {
        const ds = liveSales().filter(s => s.date === d); const modes = {}; ds.forEach(s => { const k = baseMode(s.pay_mode); modes[k] = (modes[k] || 0) + s.paid_at_sale }); const cr = ds.reduce((a, s) => a + (s.total - s.paid_at_sale), 0);
        return `${tabs}${dateRow}<div class="tiles"><div class="tile ok"><div class="v">${money(ds.reduce((a, s) => a + s.total, 0))}</div><div class="l">Sales, ${ds.length} bills</div></div>${Object.entries(modes).filter(([k]) => k !== 'credit').map(([k, v]) => `<div class="tile"><div class="v">${money(v)}</div><div class="l">Received by ${esc(k)}</div></div>`).join('')}<div class="tile warn"><div class="v">${money(cr)}</div><div class="l">Sold on credit</div></div><div class="tile"><div class="v">${money(cb.collected)}</div><div class="l">Old credit collected</div></div><div class="tile bad"><div class="v">${money(liveExp().filter(x => x.date === d).reduce((a, x) => a + num(x.amount), 0))}</div><div class="l">Expenses</div></div></div>`
      }
      return `${tabs}${dateRow}<div class="grid2"><div><h3>Cash in</h3>${table(['Source', '#Amount'], cb.ins.map(r => `<tr><td class="wrap">${esc(r[0])}</td><td class="num">${money(r[1])}</td></tr>`), 'No cash in.')}</div><div><h3>Cash out</h3>${table(['Source', '#Amount'], cb.outs.map(r => `<tr><td class="wrap">${esc(r[0])}</td><td class="num">${money(r[1])}</td></tr>`), 'No cash out.')}</div></div>
   <div class="panel" style="margin-top:12px"><div class="kv strong"><span>Total cash in</span><span>${money(cb.tin)}</span></div><div class="kv strong"><span>Total cash out</span><span>${money(cb.tout)}</span></div><div class="kv strong" style="font-size:18px"><span>Net cash for the day</span><span>${money(cb.tin - cb.tout)}</span></div></div>`;
    };
    V.credit = () => {
      const sub = curSub('credit', 'out'); const tabs = subtabs('credit', [['out', 'Outstanding customers'], ['bills', 'Credit bills'], ['coll', 'Collections']]); const td = today();
      if (sub === 'bills') { const b = S.sales.filter(s => s.balance_due > 0).sort((a, b) => a.created_at.localeCompare(b.created_at)); return `${tabs}${table(['Bill', 'Date', 'Customer', '#Bill total', '#Paid', '#Due', 'Age', ''], b.map(s => { const age = daysBetween(s.date, td); return `<tr><td>${esc(s.bill_no)}</td><td>${fmtD(s.date)}</td><td>${esc(s.customer_name)}</td><td class="num">${money(s.total)}</td><td class="num">${money(s.paid)}</td><td class="num"><b>${money(s.balance_due)}</b></td><td><span class="chip ${age > 30 ? 'bad' : age > 7 ? 'warn' : ''}">${age} days</span></td><td><button class="btn ghost sm" data-act="receive" data-id="${s.customer_id}">Receive</button></td></tr>` }), 'No unpaid credit bills.')}` }
      if (sub === 'coll') { const l = S.ledger.filter(x => x.party_type === 'customer' && x.kind === 'payment').sort((a, b) => b.created_at.localeCompare(a.created_at)); return `${tabs}${table(['Date', 'Customer', 'Ref', 'Mode', '#Amount', 'Note'], l.map(x => `<tr><td>${fmtDT(x.created_at)}</td><td>${esc(custName(x.party_id))}</td><td>${esc(x.ref)}</td><td>${esc(x.mode)}</td><td class="num">${money(x.credit)}</td><td class="wrap">${esc(x.note)}</td></tr>`), 'No credit payments received yet.')}` }
      const owing = S.customers.filter(c => num(c.balance) > 0).sort((a, b) => b.balance - a.balance); const total = owing.reduce((a, c) => a + c.balance, 0);
      return `${tabs}<div class="tiles"><div class="tile warn"><div class="v">${money(total)}</div><div class="l">Total outstanding, ${owing.length} customers</div></div><div class="tile bad"><div class="v">${owing.filter(c => num(c.credit_limit) > 0 && c.balance > c.credit_limit).length}</div><div class="l">Over credit limit</div></div></div>
  ${table(['Customer', 'Phone', '#Owes', '#Limit', 'Oldest unpaid bill', ''], owing.map(c => { const old = S.sales.filter(s => s.customer_id === c.id && s.balance_due > 0).sort((a, b) => a.date.localeCompare(b.date))[0]; const over = num(c.credit_limit) > 0 && c.balance > c.credit_limit; return `<tr><td>${esc(c.name)}${over ? ' <span class="chip bad">Over limit</span>' : ''}</td><td>${esc(c.phone)}</td><td class="num"><b>${money(c.balance)}</b></td><td class="num">${num(c.credit_limit) ? money(c.credit_limit) : 'No limit'}</td><td>${old ? `${fmtD(old.date)} (${daysBetween(old.date, td)} days)` : 'Opening balance'}</td><td><button class="btn sm" data-act="receive" data-id="${c.id}">Receive</button> <button class="btn ghost sm" data-act="ledger" data-type="customer" data-id="${c.id}">Ledger</button></td></tr>` }), 'Nobody owes you money right now.')}`;
    };
    let RET = { sale_id: null, qty: {}, restock: {}, mode: 'cash' };
    V.returns = () => {
      const sub = curSub('returns', 'sale'); const tabs = subtabs('returns', [['sale', 'Sales return'], ['purchase', 'Purchase return'], ['history', 'Return history']]);
      if (sub === 'purchase') return `${tabs}<div class="panel"><form data-form="purReturn"><div class="formgrid"><label class="f">Supplier<select name="supplier_id" required><option value="">Choose supplier</option>${S.suppliers.map(s => opt(s.id, s.name)).join('')}</select></label><label class="f">Product code or barcode<input name="code" id="prCode" required></label><div class="f">Product<b id="prName" style="color:var(--ink);padding:7px 0">–</b></div><label class="f">Quantity<input name="qty" type="number" step="any" min="0" required></label><label class="f">Credit value (₹, blank = cost × qty)<input name="amount" type="number" step="0.01" min="0"></label><label class="f">Reason<select name="reason"><option>Expired</option><option>Damaged</option><option>Wrong item</option><option>Excess stock</option></select></label></div><div class="actions"><button class="btn">Save purchase return</button></div></form><p class="small muted">Removes the quantity from stock and lowers what you owe the supplier.</p></div>`;
      if (sub === 'history') return `${tabs}${table(['Date', 'Type', 'Reference', 'Party', 'Items', '#Value', 'Settled by'], [...S.returns].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(r => `<tr><td>${fmtDT(r.created_at)}</td><td>${r.kind === 'sale' ? 'Sales return' : 'Purchase return'}</td><td>${esc(r.ref)}</td><td>${esc(r.party_name)}</td><td class="wrap">${r.items.map(i => esc(i.name) + ' × ' + fq(i.qty)).join(', ')}</td><td class="num">${money(r.total)}</td><td>${esc(r.refund_mode)}</td></tr>`), 'No returns yet.')}`;
      const s = RET.sale_id ? byId('sales', RET.sale_id) : null; let body = '';
      if (s) {
        const f = s.subtotal ? (s.subtotal - s.discount) / s.subtotal : 1; let tot = 0; s.items.forEach((l, i) => { tot += num(RET.qty[i]) * l.rate * f });
        body = `<div class="panel"><b>Bill ${esc(s.bill_no)}</b> – ${fmtDT(s.created_at)} – ${esc(s.customer_name)} – ${money(s.total)} ${statusChip(s)}</div>
    ${table(['Item', '#Sold', '#Already returned', '#Return now', 'Back to stock'], s.items.map((l, i) => { const max = r3(l.qty - (l.returned_qty || 0)); return `<tr><td>${esc(l.name)} <span class="muted small">@ ${money(l.rate)}</span></td><td class="num">${fq(l.qty)}</td><td class="num">${fq(l.returned_qty || 0)}</td><td class="num"><input class="retq" data-i="${i}" type="number" step="any" min="0" max="${max}" value="${esc(RET.qty[i] || '')}" ${max <= 0 ? 'disabled' : ''} style="width:80px" aria-label="Return quantity for ${esc(l.name)}"></td><td><input type="checkbox" class="rets" data-i="${i}" ${RET.restock[i] !== false ? 'checked' : ''} aria-label="Put ${esc(l.name)} back in stock"></td></tr>` }), '')}
    <div class="panel" style="margin-top:12px"><div class="row"><div style="flex:1"><div class="muted small">Return value</div><div style="font-size:28px;font-weight:700;color:var(--red)">${money(tot)}</div></div><label class="f">Settle by<select id="retMode">${opt('cash', 'Cash refund', RET.mode)}${opt('upi', 'UPI refund', RET.mode)}${s.customer_id ? opt('adjust', 'Adjust against customer balance', RET.mode) : ''}</select></label><button class="btn" data-act="saveReturn">Save return</button></div>
    <p class="small muted">For an exchange: save the return here, then bill the new item. With “Adjust against customer balance” the value stays on the customer's account.</p></div>`}
      return `${tabs}<div class="panel"><div class="row"><label class="f">Bill number<input id="retBill" placeholder="Bill number" value="${s ? esc(s.bill_no) : ''}"></label><button class="btn" data-act="loadBill">Find bill</button>${s ? '<button class="btn quiet" data-act="clearRet">Start over</button>' : ''}</div></div>${body}`;
    };
    function returnsAfter() {
      document.querySelectorAll('.retq').forEach(el => el.addEventListener('change', () => { RET.qty[el.dataset.i] = el.value; render() }));
      document.querySelectorAll('.rets').forEach(el => el.addEventListener('change', () => { RET.restock[el.dataset.i] = el.checked }));
      const m = $('#retMode'); if (m) m.addEventListener('change', () => RET.mode = m.value);
      const b = $('#retBill'); if (b) { b.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT.loadBill() } }); if (!RET.sale_id) b.focus() }
      const c = $('#prCode'); if (c) c.addEventListener('input', () => { const p = findByCode(c.value); $('#prName').textContent = p ? `${p.name} – stock ${fq(p.stock)}, cost ${money(p.cost)}` : '–' });
    }
    V.expiry = () => {
      const td = today(), m = FILTER.expMode || 'soon';
      const list = S.batches.filter(b => b.qty > 0).map(b => ({ ...b, left: b.expiry ? daysBetween(td, b.expiry) : null, p: byId('products', b.product_id) })).filter(b => m === 'all' || (m === 'soon' && b.left !== null && b.left <= 30) || (m === 'expired' && b.left !== null && b.left < 0)).sort((a, b) => (a.expiry || '9999').localeCompare(b.expiry || '9999'));
      return `<p class="muted">Batches are created when a purchase has a batch number or expiry date. Sales use the batch that expires first.</p><div class="row" style="margin-bottom:10px"><label class="f">Show<select data-filter="expMode" data-rerender="1">${opt('soon', 'Expiring within 30 days', m)}${opt('expired', 'Already expired', m)}${opt('all', 'All batches in stock', m)}</select></label></div>
  ${table(['Product', 'Batch', 'Expiry', 'Days left', '#Qty left', 'Status', ''], list.map(b => `<tr><td>${esc(b.p ? b.p.name : 'Deleted product')}</td><td>${esc(b.batch_no || '–')}</td><td>${b.expiry ? fmtD(b.expiry) : '–'}</td><td>${b.left === null ? '–' : b.left}</td><td class="num">${fq(b.qty)}</td><td>${b.left === null ? '<span class="chip">No date</span>' : b.left < 0 ? '<span class="chip bad">Expired</span>' : b.left <= 30 ? '<span class="chip warn">Expiring soon</span>' : '<span class="chip ok">OK</span>'}</td><td>${b.p ? `<button class="btn ghost sm" data-act="writeOff" data-id="${b.id}">Write off</button>` : ''}</td></tr>`), 'Nothing to show for this filter.')}`
    };
    V.offers = () => `<div class="row" style="margin-bottom:10px"><span class="muted" style="flex:1">Active offers apply automatically in billing. When several match, the lowest price wins.</span><button class="btn" data-act="editOffer">Add offer</button></div>${table(['Offer', 'Discount', 'Applies to', 'From', 'To', 'Status', ''], S.promotions.filter(o => !o.deleted).map(o => `<tr><td>${esc(o.name)}</td><td>${o.type === 'percent' ? esc(o.value) + '% off' : money(o.value) + ' off'}</td><td>${o.scope === 'all' ? 'All products' : o.scope === 'category' ? 'Group: ' + esc(o.target) : 'Product code ' + esc(o.target)}</td><td>${o.starts ? fmtD(o.starts) : '–'}</td><td>${o.ends ? fmtD(o.ends) : '–'}</td><td><button class="btn sm ${o.active ? '' : 'quiet'}" data-act="toggleOffer" data-id="${o.id}">${o.active ? 'Active' : 'Paused'}</button></td><td><button class="btn ghost sm" data-act="editOffer" data-id="${o.id}">Edit</button></td></tr>`), 'No offers yet.')}`;
    function offerForm(o) { const isNew = !o; o = o || { name: '', type: 'percent', value: '', scope: 'product', target: '', starts: today(), ends: '', active: true }; return `<form data-form="offer" data-id="${isNew ? '' : o.id}"><div class="formgrid"><label class="f wide">Offer name<input name="name" required value="${esc(o.name)}" placeholder="Offer name"></label><label class="f">Discount type<select name="type">${opt('percent', 'Percent off', o.type)}${opt('flat', '₹ off per unit', o.type)}</select></label><label class="f">Value<input name="value" type="number" step="0.01" min="0" required value="${esc(o.value)}"></label><label class="f">Applies to<select name="scope">${opt('product', 'One product', o.scope)}${opt('category', 'A group', o.scope)}${opt('all', 'All products', o.scope)}</select></label><label class="f">Product code or group<input name="target" value="${esc(o.target)}"></label><label class="f">Starts<input type="date" name="starts" value="${esc(o.starts || '')}"></label><label class="f">Ends<input type="date" name="ends" value="${esc(o.ends || '')}"></label><label class="f" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="active" ${o.active ? 'checked' : ''}> Active</label></div><div class="actions">${isNew ? '' : `<button type="button" class="btn bad" data-act="delOffer" data-id="${o.id}">Delete</button>`}<button type="button" class="btn quiet" data-act="close">Cancel</button><button class="btn">${isNew ? 'Add offer' : 'Save changes'}</button></div></form>` }
    V.reports = () => {
      const sub = curSub('reports', 'sales'); const tabs = subtabs('reports', [['sales', 'Sales'], ['gst', 'GST summary'], ['items', 'Product-wise sales'], ['profit', 'Profit estimate']]);
      const d = new Date(); const from = FILTER.repFrom || ymd(new Date(d.getFullYear(), d.getMonth(), 1)), to = FILTER.repTo || today();
      const sales = liveSales().filter(s => s.date >= from && s.date <= to);
      const range = `<div class="row" style="margin-bottom:12px"><label class="f">From<input type="date" data-filter="repFrom" data-rerender="1" value="${from}"></label><label class="f">To<input type="date" data-filter="repTo" data-rerender="1" value="${to}"></label></div>`;
      const lines = []; sales.forEach(s => { const f = s.subtotal ? (s.subtotal - s.discount) / s.subtotal : 1; s.items.forEach(l => { const q = l.qty - (l.returned_qty || 0); if (q > 0) lines.push({ ...l, q, amt: q * l.rate * f, igst: s.igst }) }) });
      if (sub === 'gst') {
        const g = {}; lines.forEach(l => { const k = l.gst; g[k] = g[k] || { taxable: 0, tax: 0, igst: 0 }; const tax = l.amt * l.gst / (100 + l.gst); g[k].taxable += l.amt - tax; if (l.igst) g[k].igst += tax; else g[k].tax += tax });
        const rows = Object.keys(g).sort((a, b) => a - b).map(k => `<tr><td>${k}%</td><td class="num">${money(g[k].taxable)}</td><td class="num">${money(g[k].tax / 2)}</td><td class="num">${money(g[k].tax / 2)}</td><td class="num">${money(g[k].igst)}</td><td class="num">${money(g[k].tax + g[k].igst)}</td></tr>`);
        return `${tabs}${range}${table(['GST rate', '#Taxable value', '#CGST', '#SGST', '#IGST', '#Total GST'], rows, 'No sales in this period.')}<p class="small muted">Prices are GST-inclusive. Returned quantities are excluded. Check with your accountant before filing.</p>`
      }
      if (sub === 'items') { const m = {}; lines.forEach(l => { m[l.pid] = m[l.pid] || { name: l.name, code: l.code, q: 0, amt: 0 }; m[l.pid].q += l.q; m[l.pid].amt += l.amt }); return `${tabs}${range}${table(['Code', 'Product', '#Qty sold', '#Sales value'], Object.values(m).sort((a, b) => b.amt - a.amt).map(x => `<tr><td>${esc(x.code)}</td><td>${esc(x.name)}</td><td class="num">${fq(x.q)}</td><td class="num">${money(x.amt)}</td></tr>`), 'No sales in this period.')}` }
      if (sub === 'profit') {
        const rev = lines.reduce((a, l) => a + l.amt, 0), cost = lines.reduce((a, l) => a + l.q * (l.cost || 0), 0), exp = liveExp().filter(x => x.date >= from && x.date <= to).reduce((a, x) => a + num(x.amount), 0);
        return `${tabs}${range}<div class="tiles"><div class="tile"><div class="v">${money(rev)}</div><div class="l">Net sales after returns</div></div><div class="tile"><div class="v">${money(cost)}</div><div class="l">Purchase cost of items sold</div></div><div class="tile"><div class="v">${money(rev - cost)}</div><div class="l">Gross margin</div></div><div class="tile bad"><div class="v">${money(exp)}</div><div class="l">Expenses</div></div><div class="tile ok"><div class="v">${money(rev - cost - exp)}</div><div class="l">Estimated profit</div></div></div><p class="small muted">Uses the purchase rate saved on each product at the time of sale (landed cost from Purchase Entry). GST is not separated out.</p>`
      }
      const tot = sales.reduce((a, s) => a + s.total, 0); const modes = {}; sales.forEach(s => { const k = baseMode(s.pay_mode); modes[k] = (modes[k] || 0) + s.total });
      const days = []; for (let x = new Date(from + 'T00:00:00'); ymd(x) <= to && days.length < 62; x.setDate(x.getDate() + 1))days.push(ymd(x));
      const per = days.map(dd => sales.filter(s => s.date === dd).reduce((a, s) => a + s.total, 0)); const mx = Math.max(1, ...per); const bw = Math.max(6, Math.floor(680 / Math.max(days.length, 1)) - 2);
      const chart = days.length ? `<div class="tbl" style="padding:10px"><svg viewBox="0 0 ${days.length * (bw + 2) + 10} 180" width="100%" height="180" role="img" aria-label="Daily sales chart">${per.map((v, i) => { const h = Math.round(v / mx * 140); return `<rect x="${5 + i * (bw + 2)}" y="${150 - h}" width="${bw}" height="${h}" fill="#1ea6a2"><title>${fmtD(days[i])}: ${money(v)}</title></rect>` }).join('')}<line x1="0" y1="150" x2="100%" y2="150" stroke="#999"/><text x="5" y="170" font-size="11" fill="currentColor">${fmtD(days[0])}</text><text x="${days.length * (bw + 2) + 5}" y="170" font-size="11" fill="currentColor" text-anchor="end">${fmtD(days[days.length - 1])}</text></svg></div>` : '';
      return `${tabs}${range}<div class="tiles"><div class="tile ok"><div class="v">${money(tot)}</div><div class="l">Total sales</div></div><div class="tile"><div class="v">${sales.length}</div><div class="l">Bills</div></div><div class="tile"><div class="v">${money(sales.length ? tot / sales.length : 0)}</div><div class="l">Average bill</div></div>${Object.entries(modes).map(([k, v]) => `<div class="tile"><div class="v">${money(v)}</div><div class="l">${esc(k)}</div></div>`).join('')}</div>${chart}`;
    };
    function vouchersView() { return table(['Voch', 'Kind', 'Date', 'Pay type', 'Accounts', '#Total', 'User'], [...S.vouchers].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(v => `<tr><td>${v.voucher_no}</td><td>${v.kind === 'receipt' ? 'Receipt' : 'Payment'}</td><td>${fmtD(v.date)}</td><td>${esc(v.pay_type)}</td><td class="wrap">${v.lines.map(x => esc(x.accode + ' ' + x.particulars) + ' ' + amt(x.amount)).join(', ')}</td><td class="num">${money(v.total)}</td><td>${esc(v.user_name)}</td></tr>`), 'No vouchers yet.') }
    function settlementsView() { return table(['Date', 'Counter', 'User', '#Cash counted', '#Opening', '#Total sales', '#Difference', 'Saved'], [...S.settlements].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(s => `<tr><td>${fmtD(s.date)}</td><td>${esc(s.counter_no)}</td><td>${esc(s.user_name || 'All')}</td><td class="num">${money(s.counted)}</td><td class="num">${money(s.opening)}</td><td class="num">${money(s.total_sales)}</td><td class="num" style="color:${Math.abs(s.difference) > 0.5 ? 'var(--bad)' : 'var(--ok)'}">${money(s.difference)}</td><td>${fmtDT(s.created_at)}</td></tr>`), 'No cash settlements saved yet.') }
