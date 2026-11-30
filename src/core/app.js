"use strict";
    const ROUTES = {
      home: { t: '' },
      pos: { t: 'Point Of Sales Billing (POS)', v: () => billingView('pos'), cls: 'bwin', after: afterBilling },
      dir: { t: 'Point Of Sales Billing (DIR)', v: () => billingView('dir'), cls: 'bwin dir', after: afterBilling },
      gst: { t: 'Billing-GST (Tax Invoice)', v: () => billingView('gst'), cls: 'bwin', after: afterBilling },
      tamil: { t: 'Billing-Tamil', v: () => billingView('tamil'), cls: 'bwin', after: afterBilling },
      product: { t: 'Product Master', v: pmView, cls: 'pmwin', after: pmAfter },
      account: { t: 'Account Master', v: amView, cls: 'pmwin', after: amAfter },
      purchase: { t: 'Purchase Entry (Detail)', v: purView, cls: 'purwin', after: purAfter },
      po: { t: 'Purchase Order Management', v: V.po, after: poAfter },
      forecast: { t: 'Smart Inventory & Demand Forecasting', v: V.forecast, sub: ['forecast', 'reorder'], after: fcAfter },
      receipts: { t: 'Cash / Bank Receipts Entry', v: () => vchView('receipts'), cls: 'vwin', after: vchAfter },
      payments: { t: 'Cash / Bank Payment Entry', v: () => vchView('payments'), cls: 'vwin', after: vchAfter },
      cash: { t: 'Cash Settlement', v: csView, cls: 'cswin', after: csAfter },
      dashboard: { t: 'Dashboard', v: V.dashboard }, products: { t: 'Product List', v: V.products }, customers: { t: 'Customers', v: V.customers }, suppliers: { t: 'Suppliers', v: V.suppliers },
      stock: { t: 'Stock Report', v: V.stock, sub: ['stock', 'list'], after: stockAfter }, adjust: { t: 'Stock Adjustment', v: V.stock, sub: ['stock', 'adjust'], after: stockAfter }, moves: { t: 'Stock Movements', v: V.stock, sub: ['stock', 'moves'], after: stockAfter },
      purchases: { t: 'Purchase History', v: purHistory },
      credit: { t: 'Credit Management', v: V.credit, sub: ['credit', 'out'] }, creditbills: { t: 'Credit Bills', v: V.credit, sub: ['credit', 'bills'] }, collections: { t: 'Credit Collections', v: V.credit, sub: ['credit', 'coll'] },
      salesreturn: { t: 'Sales Return', v: V.returns, sub: ['returns', 'sale'], after: returnsAfter }, purreturn: { t: 'Purchase Return', v: V.returns, sub: ['returns', 'purchase'], after: returnsAfter }, returns: { t: 'Returns History', v: V.returns, sub: ['returns', 'history'], after: returnsAfter },
      expiry: { t: 'Expiry & Batch', v: V.expiry }, offers: { t: 'Offers & Promotions', v: V.offers },
      reports: { t: 'Sales Report', v: V.reports, sub: ['reports', 'sales'] }, gstreport: { t: 'GST Summary', v: V.reports, sub: ['reports', 'gst'] }, itemsales: { t: 'Product-wise Sales', v: V.reports, sub: ['reports', 'items'] }, profit: { t: 'Profit Estimate', v: V.reports, sub: ['reports', 'profit'] },
      cashbook: { t: 'Cash Book', v: V.accounts, sub: ['accounts', 'cash'] }, expenses: { t: 'Expenses', v: V.accounts, sub: ['accounts', 'expenses'] }, daysummary: { t: 'Day Summary', v: V.accounts, sub: ['accounts', 'summary'] },
      bills: { t: 'Bill History', v: billsView }, parked: { t: 'Held (Parked) Bills', v: parkedTable }, vouchers: { t: 'Receipt & Payment Vouchers', v: vouchersView }, settlements: { t: 'Cash Settlements', v: settlementsView },
      employees: { t: 'Users / Employees', v: V.employees, admin: 1 }, logins: { t: 'Login / Logout Log', v: loginsView, admin: 1 }, hardware: { t: 'Hardware & Devices', v: V.hardware, after: hardwareAfter }, setup: { t: 'Settings & Backup', v: V.setup, after: setupAfter, admin: 1 }, ai: { t: 'AI Invoice Scanner (Bill Scan)', v: V.ai, after: bsAfter }, shortcuts: { t: 'Keyboard Shortcuts', v: V.shortcuts }, about: { t: 'About', v: V.about }
    };


    /* ================= actions ================= */
    function viewBillHtml(s) {
      const all = [...S.sales].sort((a, b) => a.created_at.localeCompare(b.created_at)); const i = all.findIndex(x => x.id === s.id);
      return `<p class="muted">${fmtDT(s.created_at)} – ${esc(s.customer_name)} – ${esc((s.invoice_type || 'pos').toUpperCase())} – billed by ${esc(s.cashier || '–')}</p>
  ${table(['Code', 'Item', '#Qty', '#Rate', '#Amount', '#Returned'], s.items.map(l => `<tr><td>${esc(l.code)}</td><td>${esc(l.name)}${l.name_ta ? ' / ' + esc(l.name_ta) : ''}</td><td class="num">${fq(l.qty)}</td><td class="num">${amt(l.rate)}</td><td class="num">${amt(l.qty * l.rate)}</td><td class="num">${l.returned_qty ? fq(l.returned_qty) : '–'}</td></tr>`), '')}
  <div style="margin-top:10px"><div class="kv"><span>Subtotal</span><span>${money(s.subtotal)}</span></div><div class="kv"><span>Discount</span><span>– ${money(s.discount)}</span></div><div class="kv"><span>Round off</span><span>${money(s.round_off)}</span></div><div class="kv strong"><span>Net amount</span><span>${money(s.total)}</span></div><div class="kv"><span>Paid (${esc(s.pay_mode)})</span><span>${money(s.paid)}</span></div><div class="kv strong"><span>Due</span><span>${money(s.balance_due)}</span></div><div class="kv muted"><span>GST included</span><span>${money(s.tax)}</span></div></div>
  <div class="actions">${i > 0 ? `<button class="qb pinkb" data-act="viewBill" data-id="${all[i - 1].id}">Before Bill</button>` : ''}${i < all.length - 1 ? `<button class="qb org" data-act="viewBill" data-id="${all[i + 1].id}">Next Bill</button>` : ''}<button class="qb" data-act="printSale" data-k="receipt" data-id="${s.id}">Print</button><button class="qb" data-act="printSale" data-k="a4" data-id="${s.id}">A4Print</button>${s.status !== 'cancelled' ? `<button class="qb" data-act="pbEdit" data-id="${s.id}">Edit</button><button class="qb" data-act="returnFromBill" data-id="${s.id}">Return items</button>` : ''}<button class="qb" data-act="close">Close</button></div>`
    }
    const ACT = {
      close: () => closeModal(),
      cloudIn: () => connectCloud(),
      cloudSync: () => syncNow(),
      cloudOut: async () => { if (!await ask('Disconnect this computer from the cloud? Data stays saved here; new bills will not reach other counters until you connect again.', { ok: 'Disconnect' })) return; S.settings.cloud = null; dirty('settings'); setCloud('off'); render() },
      cloudLogin: () => openModal('Connect this computer to the cloud', `<p class="muted small">New counter computer? Connect it first so it downloads products, users and passwords from the cloud.</p>${cloudPanel()}`),
      logout: () => logout('logout'),
      fullScreen: () => toggleFull(),
      maxWin: () => { S.settings.win_max = !S.settings.win_max; dirty('settings'); render() },
      lgAll: () => { FILTER.lgDate = '*'; render() },
      resetPw: async d => { const e = byId('employees', d.id); if (!e) return; if (!await ask(`Reset the password for ${e.name}? They will create a new one at their next login.`, { ok: 'Reset password' })) return; delete e.pass_hash; delete e.pass_salt; put('employees', e); audit('Password reset', e.name); toast(`${e.name} will set a new password at next login`); render() },
      changePw: () => { if (!SESSION) return; openModal('Change my password', `<form data-form="changePw"><p class="muted">User: <b>${esc(SESSION.user_name)}</b></p><div class="formgrid"><label class="f">Current password<input name="cur" type="password" required autocomplete="current-password"></label><label class="f">New password<input name="pw1" type="password" required autocomplete="new-password"></label><label class="f">Confirm new password<input name="pw2" type="password" required autocomplete="new-password"></label></div><div class="actions"><button type="button" class="btn quiet" data-act="close">Cancel</button><button class="btn">Change password</button></div></form>`) },
      exitWin: async () => { if (isBilling() && !BROWSE && S.draft.edit_id) { if (!await ask('Leave while editing? The saved bill stays as it was until you come back and press Save.', { ok: 'Leave' })) return } BROWSE = null; go('home') },
      sub: d => { SUB[d.tab] = d.k; render() },
      goTab: d => { closeModal(); go(d.t) },
      pickSugg: d => { const p = SUGG[+d.i]; hideSugg(); if (p) pickProduct(p, 1, false) },
      pkPick: d => { const p = PK.list[+d.i]; if (!p) return; closeModal(); pickProduct(p, 1, false) },
      rmLine: d => { S.draft.items.splice(+d.i, 1); dirty('draft'); render() },
      newBill: async () => {
        if (BROWSE) { BROWSE = null; render(); return }
        const d = S.draft;
        if (d.edit_id) { const e = byId('sales', d.edit_id); if (!await ask(`Stop editing bill ${e ? e.bill_no : ''}? Your changes are dropped and the saved bill stays as it was.`, { ok: 'Stop editing' })) return; S.draft = emptyDraft(); dirty('draft'); render(); return }
        if (d.items.length) { const v = await ask('Start a new bill? The items on screen are not saved.', { title: 'New bill', buttons: [['Cancel', null], ['Discard items', 'discard'], ['Hold this bill', 'hold']] }); if (!v) return; if (v === 'hold') { ACT.park(); return } }
        S.draft = emptyDraft(); dirty('draft'); render()
      },
      clearBill: () => {
        BROWSE = null;
        S.draft = emptyDraft();
        dirty('draft');
        render();
        focusEntry();
      },
      editBill: () => { if (!needAdmin('edit saved bills')) return; const s = BROWSE && byId('sales', BROWSE); if (s) { startEdit(s); return } if (S.draft.edit_id) { toast('You are already editing this bill. Make your changes and press Save.', 'warn'); return } if (!S.sales.length) { toast('No saved bills to edit yet', 'warn'); return } pickBill('edit') },
      deleteBill: () => { if (!needAdmin('delete (cancel) bills')) return; const s = BROWSE ? byId('sales', BROWSE) : S.draft.edit_id ? byId('sales', S.draft.edit_id) : null; if (s) { cancelBill(s); return } if (!S.sales.length) { toast('No saved bills yet', 'warn'); return } pickBill('delete') },
      viewBills: () => { if (!S.sales.length) { toast('No saved bills yet', 'warn'); return } pickBill('view') },
      pbAllDates: () => { PB.date = ''; $('#pbD').value = ''; PB.draw && PB.draw() },
      pbOpen: d => { BROWSE = d.id; closeModal(); if (!isBilling()) go('pos'); else render() },
      pbEdit: d => { if (needAdmin('edit saved bills')) startEdit(byId('sales', d.id)) },
      pbDel: d => { if (needAdmin('delete (cancel) bills')) cancelBill(byId('sales', d.id)) },
      printBill: async d => {
        const k = d.k;
        if (BROWSE) { const s = byId('sales', BROWSE); if (k === 'igst' && !s.igst && s.status !== 'cancelled') { if (await ask(`Also mark bill ${s.bill_no} as an inter-state (IGST) sale in the GST report?`, { ok: 'Yes, IGST sale', cancel: 'Just print' })) { s.igst = true; put('sales', s) } } doPrint(k, s); return }
        if (S.draft.items.length) { if (k === 'igst') { S.draft.igst = true; dirty('draft') } await checkout({ print: k }); return }
        const lb = (S.settings.last_bill && byId('sales', S.settings.last_bill.id)) || billOrder().pop(); if (!lb) { toast('Nothing to print yet. Add items and press Print to save and print.', 'warn'); return } doPrint(k, lb)
      },
      printSale: d => doPrint(d.k, byId('sales', d.id)),
      printNow: () => tryPrint(),
      saveFile: async () => {
        if (!PRINTJOB) return; const j = PRINTJOB; const doc = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(j.label)} ${esc(j.s.bill_no)}</title><style>body{margin:0;background:#fff}${PRINT_CSS}${j.page}</style></head><body>${j.html}<script>window.onload=function(){window.print()}<\/script></body></html>`; const name = `bill-${String(j.s.bill_no).replace(/[^\w-]/g, '')}-${j.label.startsWith('Receipt') ? 'receipt' : 'a4'}.html`;
        let dl = null; try { dl = window.claude && await window.claude.use('downloads') } catch (e) { }
        if (dl) { try { await dl.save({ filename: name, data: doc }); toast('Bill file saved – open it to print'); return } catch (e) { toast('The file was not saved', 'warn'); return } }
        try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([doc], { type: 'text/html' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('Bill file downloaded – open it to print') } catch (e) { toast('Saving files is blocked here', 'bad') }
      },
      smsBill: d => openSms(byId('sales', d.id)),
      smsCopy: async () => { const tx = $('#smsTx'); try { await navigator.clipboard.writeText(tx.value); toast('Message copied') } catch (e) { tx.select(); try { document.execCommand('copy'); toast('Message copied') } catch (_) { toast('Select the message and press Ctrl+C', 'warn') } } },
      dayClose: async () => {
        const held = S.parked.filter(p => p.status === 'open').length; const onScreen = !BROWSE && S.draft.items.length;
        if (held || onScreen) { if (!await ask(`${onScreen ? 'The bill on screen is not saved yet.\n' : ''}${held ? held + ' held bill(s) are still open.\n' : ''}Go to Cash Settlement anyway?`, { ok: 'Go to Day Close', title: 'Day Close' })) return }
        CS = { date: today(), user: '', den: {}, opening: '' }; go('cash')
      },
      checkout: () => checkout(),
      dirAdd: () => { const id = $('#dCode').value; const p = byId('products', id); if (!p) { toast('Choose a product by code or name', 'bad'); $('#dCode').focus(); return } const q = num($('#dQty').value); if (!(q > 0)) { toast('Enter a quantity', 'bad'); $('#dQty').focus(); return } const rv = $('#dRate').value; if (addToCart(p, q, rv === '' ? null : num(rv)) < 0) return; NEXT_FOCUS = '#dCode'; render() },
      park: () => {
        if (BROWSE) { toast('This is a saved bill – nothing to hold. Press New to go back to billing.', 'warn'); return }
        const d = S.draft; if (!d.items.length) { toast('Nothing to hold – the bill is empty', 'warn'); return }
        const n = S.parked.filter(p => p.status === 'open').length + 1;
        const def = d.customer_id ? custName(d.customer_id) : 'Counter bill ' + n;
        openModal('Park / Hold Bill (F10)', `<form data-form="parkBill">
          <div class="bh" style="gap:8px 16px;margin-bottom:8px">
            <div class="bf"><span class="lbl">ITEMS</span><span class="pk" style="background:#fff">${d.items.length}</span></div>
            <div class="bf"><span class="lbl">AMOUNT</span><span class="pk" style="background:#fff">${amt(totals(d).total)}</span></div>
            <div class="bf"><span class="lbl">DATE</span><span class="pk" style="background:#fff">${dmy(today())}</span></div>
          </div>
          <div class="vgwrap"><table class="vg"><thead><tr><th>SNO</th><th>HELD BILL NAME</th></tr></thead><tbody>
            <tr><td class="sn">1</td><td><input id="parkLabelIn" name="label" required value="${esc(def)}" placeholder="Enter any name, table, or customer"></td></tr>
          </tbody></table></div>
          <div class="fbtns" style="justify-content:center;gap:8px;margin-top:10px">
            <button type="submit" class="qb"><u>S</u>ave / Hold</button>
            <button type="button" class="qb" data-act="close"><u>C</u>lose</button>
          </div>
        </form>`, () => { $('#modal').classList.remove('wide'); const el = $('#parkLabelIn'); if (el) { el.focus(); el.select() } });
      },
      unpark: () => {
        openModal('Held (Parked) Bills – UnPark (F11)', parkedGridHtml(true), () => {
          $('#modal').classList.add('wide');
          const sel = $('#mbody tr.pk-sel') || $('#mbody .qb');
          if (sel) sel.focus();
        });
      },
      renamePark: d => {
        const p = byId('parked', d.id); if (!p) return;
        openModal('Rename Held Bill', `<form data-form="renamePark" data-id="${p.id}">
          <div class="vgwrap"><table class="vg"><thead><tr><th>SNO</th><th>HELD BILL NAME</th></tr></thead><tbody>
            <tr><td class="sn">1</td><td><input id="parkRenIn" name="label" required value="${esc(p.label)}"></td></tr>
          </tbody></table></div>
          <div class="fbtns" style="justify-content:center;gap:8px;margin-top:10px">
            <button type="submit" class="qb"><u>S</u>ave</button>
            <button type="button" class="qb" data-act="unpark"><u>C</u>ancel</button>
          </div>
        </form>`, () => { const el = $('#parkRenIn'); if (el) { el.focus(); el.select() } });
      },
      recall: d => {
        const p = byId('parked', d.id); if (!p) return;
        if (S.draft.items.length) { const n = S.parked.filter(x => x.status === 'open').length + 1; put('parked', { id: uid(), label: S.draft.customer_id ? custName(S.draft.customer_id) : 'Counter bill ' + n, draft: JSON.parse(JSON.stringify(S.draft)), cashier: S.settings.cashier || '', status: 'open' }); toast('The open bill was held so this one could be restored', 'warn') }
        S.draft = { ...emptyDraft(), ...JSON.parse(JSON.stringify(p.draft)) }; p.status = 'closed'; put('parked', p); dirty('draft'); BROWSE = null; closeModal(); toast(`Restored “${p.label}”`); if (!isBilling()) go('pos'); else render()
      },
      dropPark: async d => { const p = byId('parked', d.id); if (!p || !await ask(`Discard held bill “${p.label}”?`)) return; p.status = 'closed'; put('parked', p); closeModal(); render() },
      viewBill: d => { const s = byId('sales', d.id); if (!s) return; openModal('Bill ' + s.bill_no, viewBillHtml(s), () => $('#mbody .qb')?.focus()) },
      prevBill: () => { const L = billOrder(); if (!L.length) { toast('No saved bills yet', 'warn'); return } const i = BROWSE ? L.findIndex(x => x.id === BROWSE) - 1 : L.length - 1; if (i < 0) { toast('This is the first bill', 'warn'); return } BROWSE = L[i].id; render() },
      nextBill: () => { const L = billOrder(); if (!BROWSE) { toast(L.length ? 'You are on the new bill. Press Before Bill to see saved bills.' : 'No saved bills yet', 'warn'); return } const i = L.findIndex(x => x.id === BROWSE) + 1; if (i >= L.length) { BROWSE = null; toast('Back to the new bill'); render(); return } BROWSE = L[i].id; render() },
      returnFromBill: d => { RET = { sale_id: d.id, qty: {}, restock: {}, mode: 'cash' }; closeModal(); go('salesreturn') },
      pmOpen: d => { PM_ID = d.id || null; go('product') },
      pmNew: () => { PM_ID = null; render() },
      pmClear: () => { render() },
      pmEdit: () => { const v = $('#pm_code').value.trim(); const p = S.products.find(x => String(x.code) === v) || S.products.find(x => x.barcode === v); if (!p) { toast(v ? `No product with code ${v} – fill the form to create it` : 'Type a product code to edit', 'warn'); return } PM_ID = p.id; NEXT_FOCUS = '#pm_name'; render() },
      pmDelete: async () => { const p = byId('products', PM_ID); if (!p) return; if (!await ask(`Mark ${p.name} as inactive? It will no longer bill, but its history stays.`)) return; p.active = false; put('products', p); audit('Product deactivated', p.code); toast(`${p.name} is now inactive`); render() },
      genBarcode: () => { const code = String($('#pm_code').value || '').replace(/\D/g, ''); if (!code) { toast('Enter a numeric product code first', 'bad'); return } const d12 = ('200' + code.padStart(9, '0')).slice(0, 12); const bc = d12 + eanCheck(d12); if (S.products.some(p => p.barcode === bc && p.id !== PM_ID)) { toast('That barcode is already used', 'bad'); return } $('#bcIn').value = bc; drawBarcode() },
      quickSupplier: () => { FILTER.amGrp = 'supplier'; AM = { type: null, id: null }; go('account') },
      amOpen: d => { FILTER.amGrp = d.grp || 'customer'; AM = { type: null, id: null }; go('account') },
      amNew: () => { AM = { type: null, id: null }; render() },
      amEdit: d => { AM = { type: d.type, id: d.id }; if (TAB !== 'account') go('account'); else { NEXT_FOCUS = '#am_name'; render() } },
      ledger: d => {
        const t = d.type; const p = byId(t === 'customer' ? 'customers' : t === 'supplier' ? 'suppliers' : 'accounts', d.id); if (!p) return; let bal = 0;
        const rows = S.ledger.filter(l => l.party_id === p.id).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(l => { bal += l.debit - l.credit; return `<tr><td>${fmtDT(l.created_at)}</td><td>${esc(l.kind)}</td><td>${esc(l.ref)}</td><td>${esc(l.mode)}</td><td class="num">${l.debit ? amt(l.debit) : ''}</td><td class="num">${l.credit ? amt(l.credit) : ''}</td><td class="num"><b>${drcr(bal)}</b></td></tr>` });
        openModal(`${p.code || ''} ${p.name} – ledger`, `<p class="muted">Dr = owes you / spent. Cr = paid / you owe. Current balance <b>${drcr(t === 'supplier' ? -num(p.balance) : num(p.balance))}</b></p>${table(['Date', 'Entry', 'Ref', 'Mode', '#Debit', '#Credit', '#Balance'], rows, 'No entries yet.')}`)
      },
      receive: d => { const c = byId('customers', d.id); if (!c) return; const st = vch('receipts'); st.rows = [{ accode: c.code, amount: num(c.balance) > 0 ? String(r2(c.balance)) : '' }]; st.focus = 0; NEXT_FOCUS = '.vin[data-f="amount"][data-i="0"]'; go('receipts') },
      billCust: d => { const c = byId('customers', d.id); if (!c) return; BROWSE = null; S.draft.customer_id = c.id; dirty('draft'); go('pos') },
      custEdit: d => { CUST_EDIT_ID = d.id; NEXT_FOCUS = '#cust_name'; render() },
      custReset: () => { CUST_EDIT_ID = null; NEXT_FOCUS = '#cust_name'; render() },
      paySupplier: d => { const s = byId('suppliers', d.id); if (!s) return; const st = vch('payments'); st.rows = [{ accode: s.code, amount: num(s.balance) > 0 ? String(r2(s.balance)) : '' }]; st.focus = 0; NEXT_FOCUS = '.vin[data-f="amount"][data-i="0"]'; go('payments') },
      vNew: () => { VCH[TAB] = { date: today(), pay_type: vch(TAB).pay_type, rows: [], focus: 0 }; render() },
      vRemove: () => { const st = vch(TAB); st.rows.splice(st.focus, 1); render() },
      vSave: d => saveVoucher(d.k),
      csSave: () => { const c = CS.calc; if (!c) return; put('settlements', { id: uid(), date: CS.date, counter_no: S.settings.counter_no, user_name: CS.user, denominations: { ...CS.den }, counted: c.grand, opening: r2(CS.opening), cash_out: c.sm.cashOut, cash_receipts: c.sm.cashIn, noncash: c.sm.noncash, total_sales: c.sm.total, difference: c.diff, summary: c.sm }); audit('Cash settlement', `${CS.date} diff ${money(c.diff)}`); toast(Math.abs(c.diff) < 0.5 ? 'Settlement saved – drawer matches' : `Settlement saved – difference ${money(c.diff)}`, Math.abs(c.diff) < 0.5 ? 'ok' : 'warn') },
      purNew: async () => { if (PUR && PUR.lines.length && !await ask('Clear this purchase entry?')) return; PUR = newPur(); render() },
      addPurLine: () => {
        const g = id => document.getElementById(id); const p = findByCode(g('plCode').value) || (() => { const m = g('plName').value.match(/\[([^\]]+)\]$/); return m ? findByCode(m[1]) : null })(); if (!p) { toast('Enter a valid product code or pick a product name', 'bad'); g('plCode').focus(); return }
        const qty = num(g('plQty').value); if (!(qty > 0)) { toast('Enter a quantity above zero', 'bad'); g('plQty').focus(); return }
        PUR.lines.push({ pid: p.id, code: p.code, name: p.name, hsn: g('plHsn').value.trim(), qty: r3(qty), cost: r2(g('plCost').value), mrp: g('plMrp').value ? r2(g('plMrp').value) : null, price: g('plPrice').value ? r2(g('plPrice').value) : null, dis: num(g('plDis').value), gst: num(g('plGst').value), cess: num(g('plCess').value), batch_no: g('plBatch').value.trim(), expiry: g('plExp').value || '' }); NEXT_FOCUS = '#plCode'; render()
      },
      rmPurLine: d => { PUR.lines.splice(+d.i, 1); render() },
      savePurchase: () => {
        const P = PUR; if (!P.lines.length) { toast('Add at least one item', 'bad'); return } const sup = byId('suppliers', P.supplier_id);
        if (P.ptype === 'credit' && !sup) { toast('Choose the supplier (Party) for a credit purchase', 'bad'); $('#pParty').focus(); return }
        const T = purTotals(P); const paid = r2(Math.min(P.received === '' ? (P.ptype === 'cash' ? T.net : 0) : num(P.received), T.net)); const due = r2(T.net - paid);
        if (due > 0 && !sup) { toast('Choose a supplier to keep the unpaid amount as due', 'bad'); return }
        const inv = P.inv_no.trim() || 'PUR-' + (S.purchases.length + 1);
        const pur = put('purchases', { id: uid(), inv_no: inv, date: P.date || today(), ptype: P.ptype, supplier_id: sup ? sup.id : null, supplier_name: sup ? sup.name : 'Cash Account', tax_mode: P.tax_mode, items: P.lines.map(l => ({ ...l, ...purLine(l, P.tax_mode) })), sub_total: T.sub, disc_amt: r2(T.dis + T.billDisc), gst_amt: T.gst, packing: r2(P.packing), total: T.net, paid, due, pay_mode: P.pay_mode });
        const factor = T.net && T.net !== num(P.packing) ? (T.net - num(P.packing)) / (T.net - num(P.packing) + T.billDisc) : 1;
        for (const l of P.lines) { const p = byId('products', l.pid); if (!p) continue; const c = purLine(l, P.tax_mode); p.cost = r2(c.amount * factor / l.qty); if (l.mrp) p.mrp = l.mrp; if (l.price) p.price = l.price; if (l.hsn) p.hsn = l.hsn; p.gst = l.gst; if (sup && !p.supplier_id) p.supplier_id = sup.id; move(p, l.qty, 'purchase', inv, sup ? sup.name : 'Cash purchase'); if (l.batch_no || l.expiry) put('batches', { id: uid(), product_id: p.id, batch_no: l.batch_no, expiry: l.expiry || null, qty: l.qty, purchase_id: pur.id }) }
        if (sup) { ledger('supplier', sup.id, 'purchase', inv, 0, T.net, '', 'Purchase bill'); if (paid > 0) ledger('supplier', sup.id, 'payment', inv, paid, 0, P.pay_mode, 'Paid with purchase'); sup.balance = r2(num(sup.balance) + due); put('suppliers', sup) }
        audit('Purchase saved', `${inv} ${money(T.net)}`); PUR = newPur(); toast(`Purchase ${inv} saved – stock updated`); render()
      },
      prevPurchase: () => { const p = [...S.purchases].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]; if (!p) { toast('No purchases saved yet', 'warn'); return } ACT.viewPurchase({ id: p.id }) },
      viewPurchase: d => { const p = byId('purchases', d.id); if (!p) return; openModal('Purchase ' + p.inv_no, `<p class="muted">${fmtD(p.date)} – ${esc(p.supplier_name)} – ${p.ptype === 'credit' ? 'Credit' : 'Cash'} purchase – tax ${esc(p.tax_mode || 'exclude')}</p>${table(['Code', 'Product', '#Qty', '#P.Rate', '#GST', '#Amount', 'Batch', 'Expiry'], p.items.map(l => `<tr><td>${esc(l.code)}</td><td>${esc(l.name)}</td><td class="num">${fq(l.qty)}</td><td class="num">${amt(l.cost)}</td><td class="num">${amt(l.gstAmt || 0)}</td><td class="num">${amt(l.amount != null ? l.amount : l.qty * l.cost)}</td><td>${esc(l.batch_no || '–')}</td><td>${l.expiry ? fmtD(l.expiry) : '–'}</td></tr>`), '')}<div style="margin-top:10px"><div class="kv strong"><span>Net amount</span><span>${money(p.total)}</span></div><div class="kv"><span>Paid</span><span>${money(p.paid)}</span></div><div class="kv strong"><span>Due</span><span>${money(p.due)}</span></div></div>`) },
      loadBill: () => { const v = ($('#retBill').value || '').trim().toLowerCase(); const L = S.sales.filter(x => String(x.bill_no).toLowerCase() === v || String(x.bill_no).toLowerCase() === (S.settings.bill_prefix + v).toLowerCase()).sort((a, b) => b.created_at.localeCompare(a.created_at)); const s = L.find(x => String(x.counter_no) === curCounter()) || L[0]; if (!s) { toast('No bill with that number', 'bad'); return } if (String(s.counter_no) !== curCounter()) toast(`Bill ${s.bill_no} found on counter ${s.counter_no}`, 'warn'); if (s.status === 'cancelled') { toast(`Bill ${s.bill_no} is cancelled`, 'bad'); return } RET = { sale_id: s.id, qty: {}, restock: {}, mode: 'cash' }; render() },
      clearRet: () => { RET = { sale_id: null, qty: {}, restock: {}, mode: 'cash' }; render() },
      saveReturn: () => {
        const s = byId('sales', RET.sale_id); if (!s) return; const f = s.subtotal ? (s.subtotal - s.discount) / s.subtotal : 1; const items = []; let total = 0;
        for (let i = 0; i < s.items.length; i++) { const l = s.items[i]; const q = num(RET.qty[i]); if (q <= 0) continue; const max = r3(l.qty - (l.returned_qty || 0)); if (q > max) { toast(`Only ${fq(max)} of ${l.name} can be returned`, 'bad'); return } const a = r2(q * l.rate * f); total += a; items.push({ i, pid: l.pid, code: l.code, name: l.name, qty: q, rate: l.rate, amount: a, restock: RET.restock[i] !== false }) }
        if (!items.length) { toast('Enter a return quantity for at least one item', 'bad'); return }
        total = r2(total); const mode = RET.mode === 'adjust' && !s.customer_id ? 'cash' : RET.mode;
        for (const it of items) { const l = s.items[it.i]; l.returned_qty = r3((l.returned_qty || 0) + it.qty); const p = byId('products', it.pid); if (p && it.restock) move(p, it.qty, 'sale-return', s.bill_no, 'Customer return') }
        s.status = s.items.every(l => (l.returned_qty || 0) >= l.qty) ? 'returned' : 'partly returned';
        if (mode === 'adjust') { const c = byId('customers', s.customer_id); c.balance = r2(num(c.balance) - total); put('customers', c); ledger('customer', c.id, 'return', s.bill_no, 0, total, 'adjust', 'Sales return'); if (s.balance_due > 0) s.balance_due = r2(Math.max(0, s.balance_due - total)) }
        put('sales', s); put('returns', { id: uid(), date: today(), kind: 'sale', ref: s.bill_no, party_id: s.customer_id, party_name: s.customer_name, items: items.map(({ i, ...r }) => r), total, refund_mode: mode });
        audit('Sales return', `${s.bill_no} ${money(total)}`); RET = { sale_id: null, qty: {}, restock: {}, mode: 'cash' }; toast(mode === 'adjust' ? `Return saved – ${money(total)} taken off the customer's balance` : `Return saved – refund ${money(total)} by ${mode}`); render()
      },
      writeOff: async d => { const b = byId('batches', d.id); const p = b && byId('products', b.product_id); if (!p) return; if (!await ask(`Remove ${fq(b.qty)} ${p.unit} of ${p.name} (batch ${b.batch_no || '–'}) from stock as expired?`)) return; const q = b.qty; b.qty = 0; put('batches', b); move(p, -q, 'expired', 'Batch ' + (b.batch_no || ''), 'Written off', true); audit('Expired write-off', `${p.name} ${q}`); toast('Written off'); render() },
      editOffer: d => { const o = d.id ? byId('promotions', d.id) : null; openModal(o ? 'Edit offer' : 'Add offer', offerForm(o)) },
      toggleOffer: d => { const o = byId('promotions', d.id); o.active = !o.active; put('promotions', o); render() },
      delOffer: async d => { if (!await ask('Delete this offer?')) return; const o = byId('promotions', d.id); if (o) { o.deleted = true; o.active = false; put('promotions', o) } closeModal(); render() },
      delExpense: async d => { if (!await ask('Delete this expense?')) return; const x = byId('expenses', d.id); if (x) { x.deleted = true; put('expenses', x) } render() },
      editEmp: d => { const e = d.id ? byId('employees', d.id) : null; const x = e || { name: '', role: 'Cashier', phone: '', active: true }; openModal(e ? 'Edit user' : 'Add user', `<form data-form="employee" data-id="${e ? e.id : ''}"><div class="formgrid"><label class="f">User name (shown at login)<input name="name" required value="${esc(x.name)}" style="text-transform:uppercase"></label><label class="f">Role<select name="role">${ROLES.map(r => opt(r, r, x.role)).join('')}</select></label><label class="f">New password${e && e.pass_hash ? ' (blank = keep)' : ' (blank = set at first login)'}<input name="pw1" type="password" autocomplete="new-password"></label><label class="f">Confirm password<input name="pw2" type="password" autocomplete="new-password"></label><label class="f">Phone<input name="phone" value="${esc(x.phone)}"></label><label class="f" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="active" ${x.active !== false ? 'checked' : ''}> Active</label></div><div class="actions"><button type="button" class="btn quiet" data-act="close">Cancel</button><button class="btn">${e ? 'Save changes' : 'Add user'}</button></div></form>`) },
      editDevice: d => { const x = d.id ? byId('devices', d.id) : null; openModal(x ? 'Edit device' : 'Add device', deviceForm(x)) },
      delDevice: async d => { if (!await ask('Remove this device from the list?')) return; S.devices = S.devices.filter(x => x.id !== d.id); dirty('devices'); closeModal(); render() },
      exportBackup: async () => {
        const data = { app: 'stms-general-stores', version: 3, exported_at: nowISO(), settings: { ...S.settings, supabase_key: '', cloud: null, pull: {} }, draft: S.draft }; COLS.forEach(c => data[c] = S[c]); const json = JSON.stringify(data); const name = `stms-backup-${today()}.json`;
        let dl = null; try { dl = window.claude && await window.claude.use('downloads') } catch (e) { }
        if (dl) { try { await dl.save({ filename: name, data: json }); toast('Backup saved'); return } catch (e) { toast('Backup was not saved', 'warn'); return } }
        try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('Backup downloaded') } catch (e) { openModal('Backup', `<p class="small muted">Copy this text into a file named ${esc(name)}.</p><textarea style="width:100%;height:260px" readonly>${esc(json)}</textarea>`) }
      },
      resetAll: async () => { if (!await ask('Erase every product, bill, account and setting on this computer? Export a backup first. This cannot be undone.')) return; if (!await ask('Last check: erase ALL data on this computer now?', { ok: 'Erase everything', cancel: 'Keep my data' })) return; S = { settings: defaultSettings(), draft: emptyDraft() }; COLS.forEach(c => S[c] = []); seed(); dirty('settings', 'draft', ...COLS); showLogin('All data erased. ADMIN creates a new password at first login.') },
      bsSaveKey: () => { const k = ($('#bsKeyIn')?.value || '').trim(); if (!k) { toast('Paste your Gemini API key', 'bad'); return } S.settings.gemini_api_key = k; dirty('settings'); toast('Gemini API key saved'); render() },
      bsRmFile: d => { BS.files.splice(+d.i, 1); if (BS.pageIdx >= BS.files.length) BS.pageIdx = Math.max(0, BS.files.length - 1); render() },
      bsClearFiles: () => { BS.files = []; BS.pageIdx = 0; BS.error = ''; render() },
      bsRead: () => bsReadWithGemini(),
      bsManual: () => { if (!BS.bill) BS.bill = bsEmptyBill(); BS.mode = 'review'; BS.pageIdx = 0; BS.rot = 0; BS.zoom = 1; render() },
      bsToReview: () => { BS.mode = 'review'; render() },
      bsBack: () => { BS.mode = 'upload'; render() },
      bsPage: d => { BS.pageIdx = +d.i; BS.rot = 0; BS.zoom = 1; render() },
      bsRot: () => { BS.rot = (BS.rot + 90) % 360; const img = $('#bsImg'); if (img) img.style.transform = `rotate(${BS.rot}deg) scale(${BS.zoom})` },
      bsZoomIn: () => { BS.zoom = Math.min(4, r2(BS.zoom + 0.25)); const img = $('#bsImg'); if (img) img.style.transform = `rotate(${BS.rot}deg) scale(${BS.zoom})` },
      bsZoomOut: () => { BS.zoom = Math.max(0.5, r2(BS.zoom - 0.25)); const img = $('#bsImg'); if (img) img.style.transform = `rotate(${BS.rot}deg) scale(${BS.zoom})` },
      bsFit: () => { BS.rot = 0; BS.zoom = 1; const img = $('#bsImg'); if (img) img.style.transform = 'rotate(0deg) scale(1)' },
      bsAddLine: () => { const b = BS.bill; if (!b) return; b.lines.push(bsEmptyLine(b.lines.length + 1)); render() },
      bsRmLine: d => { const b = BS.bill; if (!b) return; b.lines.splice(+d.i, 1); if (!b.lines.length) b.lines.push(bsEmptyLine(1)); render() },
      bsNewProd: d => {
        const i = +d.i, ln = BS.bill?.lines[i]; if (!ln) return;
        const pcs = Math.max(1, num(ln.qty_pieces) + num(ln.free_pieces));
        const cost = r2(num(ln.taxable_amount) / pcs);
        const nextCode = String(S.products.reduce((m, p) => Math.max(m, parseInt(p.code, 10) || 0), 100) + 1);
        openModal('Quick Add Product from Bill', `<form data-form="bsProd" data-i="${i}"><div class="formgrid">
          <label class="f">Code<input name="code" required value="${esc(nextCode)}"></label>
          <label class="f wide">Product Name<input name="name" required value="${esc(ln.raw_name)}"></label>
          <label class="f">HSN<input name="hsn" value="${esc(ln.hsn || '')}"></label>
          <label class="f">Unit<select name="unit">${['pcs', 'kg', 'g', 'ltr', 'ml', 'pkt', 'box', 'bottle', 'tin', 'dozen'].map(u => opt(u, u, 'pcs')).join('')}</select></label>
          <label class="f">MRP<input name="mrp" type="number" step="0.01" value="${esc(ln.mrp || '')}"></label>
          <label class="f">Sales Rate<input name="price" type="number" step="0.01" required value="${esc(ln.mrp || cost)}"></label>
          <label class="f">Cost Rate<input name="cost" type="number" step="0.01" value="${esc(cost)}"></label>
          <label class="f">GST %<select name="gst">${GSTS.map(g => opt(g, g, num(ln.gst_rate))).join('')}</select></label>
        </div><div class="actions"><button type="button" class="btn quiet" data-act="close">Cancel</button><button class="btn">Create &amp; Match</button></div></form>`);
      },
      bsToPurchase: async () => {
        const b = BS.bill; if (!b) return;
        const rep = bsValidate(b);
        if (!rep.ok && !await ask(`There are ${rep.errors.length} validation error(s):\n${rep.errors.slice(0, 3).join('\n')}\n\nLoad into Purchase Entry anyway?`, { ok: 'Load anyway', cancel: 'Stay & fix' })) return;
        const unmatched = b.lines.filter(l => !l.pid && (l.raw_name || '').trim());
        if (unmatched.length && !await ask(`${unmatched.length} item(s) are not matched to a POS product yet and will be skipped unless matched.\n\nContinue loading matched items?`, { ok: 'Continue', cancel: 'Match items first' })) return;
        const matched = b.lines.filter(l => l.pid && byId('products', l.pid));
        if (!matched.length) { toast('Match at least one line to a POS product first', 'bad'); return }
        if (PUR && PUR.lines.length && !await ask('Replace the current items in Purchase Entry with this scanned bill?')) return;
        let supId = b.supplier_id || '';
        if (!supId && b.supplier_name.trim()) {
          if (await ask(`Create new supplier "${b.supplier_name.trim()}" in Accounts?`, { ok: 'Create supplier', cancel: 'Use Cash Account' })) {
            const sup = { id: uid(), code: nextAccCode('supplier'), name: b.supplier_name.trim(), phone: '', address: '', gstin: (b.supplier_gstin || '').trim(), balance: 0 };
            put('suppliers', sup); supId = sup.id; b.supplier_id = supId;
          }
        }
        PUR = newPur();
        PUR.inv_no = b.invoice_no || '';
        PUR.date = b.invoice_date || today();
        PUR.supplier_id = supId;
        PUR.ptype = supId ? 'credit' : 'cash';
        PUR.tax_mode = 'exclude';
        PUR.packing = b.totals?.tcs || b.totals?.other_adjustments ? String(r2(num(b.totals.tcs) + num(b.totals.other_adjustments) + num(b.totals.round_off))) : '';
        PUR.lines = matched.map(l => {
          const p = byId('products', l.pid);
          const qty = r3(num(l.qty_pieces) + num(l.free_pieces));
          const cost = qty > 0 ? r2(num(l.taxable_amount) / qty) : r2(num(l.rate));
          bsLearnMapping(b.supplier_name, l.raw_name, p.id);
          return {
            pid: p.id, code: p.code, name: p.name,
            hsn: (l.hsn || p.hsn || '').trim(),
            qty, cost,
            mrp: l.mrp != null ? r2(l.mrp) : (p.mrp || null),
            price: p.price || (l.mrp != null ? r2(l.mrp) : null),
            dis: 0, gst: num(l.gst_rate), cess: 0,
            batch_no: (l.batch || '').trim(),
            expiry: bsParseExpiry(l.expiry)
          };
        });
        toast(`Loaded ${PUR.lines.length} item(s) into Purchase Entry`);
        go('purchase');
      },
      fcMakePOs: async () => {
        const need = fcAnalyze().filter(r => r.suggested > 0);
        if (!need.length) { toast('All products have enough stock or pending POs', 'warn'); return }
        const groups = {};
        need.forEach(r => { const sid = r.p.supplier_id || ''; (groups[sid] = groups[sid] || []).push(r) });
        const cnt = Object.keys(groups).length;
        if (!await ask(`Create ${cnt} draft Purchase Order(s) for ${need.length} low-stock item(s)?`)) return;
        Object.entries(groups).forEach(([sid, items]) => {
          const sup = sid ? byId('suppliers', sid) : null;
          const poNo = nextPoNo();
          S.settings.next_po = (S.settings.next_po || 1) + 1;
          put('purchase_orders', {
            id: uid(), po_no: poNo, date: today(),
            expected_date: ymd(new Date(new Date(today() + 'T00:00:00').getTime() + (num(FC.lead) || 3) * 864e5)),
            supplier_id: sup ? sup.id : '', supplier_name: sup ? sup.name : 'Unassigned Supplier',
            status: 'draft', notes: `Auto-generated from ${FC.lookback}d demand forecast`, receipts: [],
            lines: items.map(r => ({ pid: r.p.id, code: r.p.code, name: r.p.name, ordered_qty: r.suggested, received_qty: 0, cost: r2(r.p.cost), gst: num(r.p.gst) }))
          });
        });
        dirty('settings');
        PO_MODE = 'list';
        toast(`Created ${cnt} draft Purchase Order(s)`);
        go('po');
      },
      poNew: () => { PO_ED = newPO(); PO_MODE = 'edit'; render() },
      poBack: () => { PO_MODE = 'list'; PO_ED = null; render() },
      poEdit: d => { const po = byId('purchase_orders', d.id); if (!po) return; PO_ED = JSON.parse(JSON.stringify(po)); PO_MODE = 'edit'; render() },
      poAddLine: () => {
        const P = PO_ED; if (!P) return;
        const p = findByCode($('#poCode').value) || (() => { const m = $('#poName').value.match(/\[([^\]]+)\]$/); return m ? findByCode(m[1]) : null })();
        if (!p) { toast('Choose a valid product', 'bad'); $('#poCode').focus(); return }
        const q = num($('#poQty').value); if (!(q > 0)) { toast('Enter order quantity > 0', 'bad'); $('#poQty').focus(); return }
        const ex = P.lines.find(l => l.pid === p.id);
        if (ex) ex.ordered_qty = r3(num(ex.ordered_qty) + q);
        else P.lines.push({ pid: p.id, code: p.code, name: p.name, ordered_qty: r3(q), received_qty: 0, cost: r2($('#poCost').value || p.cost), gst: num($('#poGst').value) });
        render();
      },
      poRmLine: d => { if (!PO_ED) return; PO_ED.lines.splice(+d.i, 1); render() },
      poAutoFill: () => {
        const P = PO_ED; if (!P) return;
        const need = fcAnalyze().filter(r => r.suggested > 0 && (!P.supplier_id || r.p.supplier_id === P.supplier_id));
        if (!need.length) { toast('No low-stock suggestions for this supplier', 'warn'); return }
        let added = 0;
        need.forEach(r => {
          if (P.lines.some(l => l.pid === r.p.id)) return;
          P.lines.push({ pid: r.p.id, code: r.p.code, name: r.p.name, ordered_qty: r.suggested, received_qty: 0, cost: r2(r.p.cost), gst: num(r.p.gst) });
          added++;
        });
        toast(added ? `Added ${added} suggested item(s)` : 'Suggested items already in PO');
        render();
      },
      poSave: d => {
        const P = PO_ED; if (!P || !P.lines.length) { toast('Add at least one item to the PO', 'bad'); return }
        const sup = P.supplier_id ? byId('suppliers', P.supplier_id) : null;
        const isNew = !P.id;
        const rec = {
          ...(P.id ? byId('purchase_orders', P.id) : { id: uid(), receipts: [] }),
          po_no: (P.po_no || '').trim() || nextPoNo(),
          date: P.date || today(),
          expected_date: P.expected_date || '',
          supplier_id: sup ? sup.id : '',
          supplier_name: sup ? sup.name : 'Unassigned Supplier',
          notes: (P.notes || '').trim(),
          status: d.send === '1' ? 'sent' : 'draft',
          lines: P.lines.map(l => ({ ...l, received_qty: num(l.received_qty) }))
        };
        if (d.send === '1') rec.sent_at = nowISO();
        if (isNew) { S.settings.next_po = (S.settings.next_po || 1) + 1; dirty('settings') }
        put('purchase_orders', rec);
        audit(d.send === '1' ? 'PO sent' : 'PO saved', `${rec.po_no} ${rec.supplier_name}`);
        PO_MODE = 'list'; PO_ED = null;
        toast(`Purchase Order ${rec.po_no} saved`);
        if (d.send === '1') ACT.poSendModal({ id: rec.id }); else render();
      },
      poView: d => {
        const po = byId('purchase_orders', d.id); if (!po) return;
        const T = poTotals(po);
        const rows = (po.lines || []).map(l => {
          const ord = num(l.ordered_qty), rec = num(l.received_qty), pend = Math.max(0, r3(ord - rec)), diff = r3(rec - ord);
          return `<tr><td>${esc(l.code)}</td><td>${esc(l.name)}</td><td class="num">${fq(ord)}</td><td class="num">${fq(rec)}</td><td class="num"><b>${pend ? fq(pend) : '0'}</b></td><td class="num" style="color:${diff < 0 ? 'var(--warn,#b45309)' : diff > 0 ? 'var(--bad)' : 'var(--ok)'}">${diff > 0 ? '+' : ''}${fq(diff)}</td><td class="num">${money(ord * num(l.cost) * (1 + num(l.gst) / 100))}</td></tr>`;
        });
        const recs = (po.receipts || []).map(r => `<li><b>${fmtD(r.date)}</b> – Bill ${esc(r.inv_no)} (${r.items.map(x => `${esc(x.name)} ×${fq(x.qty)}`).join(', ')})</li>`).join('');
        openModal(`${po.po_no} – Ordered vs Received`, `<p class="muted">${fmtD(po.date)} · ${esc(po.supplier_name)} · ${poStatusChip(po.status)}</p>
          ${table(['Code', 'Product', '#Ordered', '#Received', '#Pending', '#Variance', '#Est. Amt'], rows, '')}
          <div class="kv strong" style="margin-top:8px"><span>Total Ordered: ${fq(T.ord)} · Received: ${fq(T.rec)}</span><span>Est. Total: ${money(T.tot)}</span></div>
          ${recs ? `<h4 style="margin:12px 0 4px">Receipt History</h4><ul class="small" style="margin:0 0 0 18px">${recs}</ul>` : ''}`, () => $('#modal').classList.add('wide'));
      },
      poSendModal: d => {
        const po = byId('purchase_orders', d.id); if (!po) return;
        const sup = po.supplier_id ? byId('suppliers', po.supplier_id) : null;
        const txt = `Purchase Order: ${po.po_no}\nDate: ${dmy(po.date)}\nTo: ${po.supplier_name}\nFrom: ${S.settings.store_name}\n\nItems:\n` + (po.lines || []).map((l, i) => `${i + 1}. ${l.name} (${l.code}) - Qty: ${fq(l.ordered_qty)}`).join('\n') + (po.expected_date ? `\n\nExpected Delivery: ${dmy(po.expected_date)}` : '') + (po.notes ? `\nNotes: ${po.notes}` : '');
        const ph = sup?.phone ? String(sup.phone).replace(/\D/g, '') : '';
        const waUrl = `https://wa.me/${ph.length === 10 ? '91' + ph : ph}?text=${encodeURIComponent(txt)}`;
        openModal(`Send ${po.po_no} to Supplier`, `<p class="small muted">Share this Purchase Order with <b>${esc(po.supplier_name)}</b> and mark it as Sent.</p>
          <textarea id="poMsgTxt" rows="9" style="width:100%;font-family:monospace;font-size:12px">${esc(txt)}</textarea>
          <div class="actions" style="gap:8px;flex-wrap:wrap">
            <a class="btn quiet" href="${waUrl}" target="_blank" rel="noopener">Open WhatsApp</a>
            <button class="btn quiet" type="button" data-act="poCopyTxt">Copy Text</button>
            <button class="btn" type="button" data-act="poMarkSent" data-id="${po.id}">Mark as Sent</button>
          </div>`);
      },
      poCopyTxt: () => { const el = $('#poMsgTxt'); if (!el) return; navigator.clipboard?.writeText(el.value).then(() => toast('PO text copied')).catch(() => { el.select(); document.execCommand('copy'); toast('PO text copied') }) },
      poMarkSent: d => { const po = byId('purchase_orders', d.id); if (!po) return; if (po.status === 'draft') po.status = 'sent'; po.sent_at = nowISO(); put('purchase_orders', po); closeModal(); toast(`${po.po_no} marked as Sent`); render() },
      poRecModal: d => {
        const po = byId('purchase_orders', d.id); if (!po) return;
        const rows = (po.lines || []).map((l, i) => {
          const pend = Math.max(0, r3(num(l.ordered_qty) - num(l.received_qty)));
          return `<tr><td>${esc(l.name)}<br><span class="small muted">${esc(l.code)}</span></td><td class="num">${fq(l.ordered_qty)}</td><td class="num">${fq(l.received_qty)}</td><td class="num">${fq(pend)}</td>
            <td><input name="qty_${i}" type="number" step="any" min="0" value="${pend}" style="width:74px;text-align:right"></td>
            <td><input name="cost_${i}" type="number" step="0.01" min="0" value="${esc(l.cost)}" style="width:78px;text-align:right"></td>
            <td><input name="batch_${i}" placeholder="Batch" style="width:80px"></td>
            <td><input name="exp_${i}" type="date" style="width:125px"></td></tr>`;
        }).join('');
        openModal(`Receive Goods – ${po.po_no}`, `<form data-form="poReceive" data-id="${po.id}">
          <div class="formgrid" style="margin-bottom:10px">
            <label class="f">Supplier Bill No<input name="inv_no" placeholder="e.g. INV-123" required></label>
            <label class="f">Receipt Date<input name="date" type="date" value="${today()}" required></label>
            <label class="f">Payment<select name="ptype">${opt('credit', 'Credit Purchase', po.supplier_id ? 'credit' : 'cash')}${opt('cash', 'Cash Purchase', po.supplier_id ? 'credit' : 'cash')}</select></label>
          </div>
          ${table(['Product', '#Ordered', '#Recvd', '#Pending', 'Receive Now', 'Cost Rate', 'Batch', 'Expiry'], rows, '')}
          <div class="actions"><button type="button" class="btn quiet" data-act="close">Cancel</button><button class="btn">Confirm Receipt &amp; Update Stock</button></div>
        </form>`, () => $('#modal').classList.add('wide'));
      },
      poCancel: async d => { const po = byId('purchase_orders', d.id); if (!po || !await ask(`Cancel Purchase Order ${po.po_no}?`)) return; po.status = 'cancelled'; put('purchase_orders', po); toast(`${po.po_no} cancelled`); render() }
    };

    /* ================= forms ================= */
    const FORM = {
      changePw: async (f) => { const u = S.employees.find(e => e.name === SESSION.user_name); if (!u) return; if (!await checkPw(u, f.cur)) { toast('Current password is wrong', 'bad'); return } if (f.pw1.length < 4) { toast('New password needs at least 4 characters', 'bad'); return } if (f.pw1 !== f.pw2) { toast('The new passwords do not match', 'bad'); return } await setPw(u, f.pw1); put('employees', u); audit('Password changed', u.name); closeModal(); toast('Password changed') },
      cloudIn: () => connectCloud(),
      parkBill: (f) => { const label = parkDraft(f.label); closeModal(); toast(`Held as “${label}”. Press F11 or UnPark to restore.`); render() },
      renamePark: (f, el) => { const p = byId('parked', el.dataset.id); if (!p) return; p.label = String(f.label || '').trim() || p.label; put('parked', p); toast('Held bill renamed'); if ($('#modal').open) ACT.unpark(); else render() },
      pmaster: (f, el) => {
        const id = el.dataset.id; const code = String(f.code).trim(); const bc = String(f.barcode || '').trim() || null;
        if (!code || !f.name.trim()) { toast('Product code and name are required', 'bad'); return }
        if (S.products.some(p => String(p.code) === code && p.id !== id)) { toast(`Code ${code} is already used – press Enter in Product Code to open it`, 'bad'); return }
        if (bc && S.products.some(p => p.barcode === bc && p.id !== id)) { toast('That barcode belongs to another product', 'bad'); return }
        if (bc && S.products.some(p => String(p.code) === bc)) { toast('Barcode cannot be the same as a product code', 'bad'); return }
        const old = id ? byId('products', id) : null;
        const p = {
          ...(old || { id: uid(), stock: 0 }), code, barcode: bc, name: f.name.trim(), name_ta: (f.name_ta || '').trim(), hsn: f.hsn.trim(), rack: f.rack.trim(), supplier_id: f.supplier_id || null, category: f.category.trim(), brand: old ? old.brand || '' : '',
          mrp: r2(f.mrp), cost: r2(f.cost), disc_pct: f.disc_pct === '' ? null : r2(f.disc_pct), price: r2(f.price), wholesale_price: f.wholesale_price === '' ? null : r2(f.wholesale_price), unit: f.unit, min_stock: num(f.min_stock),
          free_item: f.free_item.trim(), free_qty: f.free_qty === '' ? null : num(f.free_qty), gst: r2(num(f.sgst) + num(f.cgst)), sticker_size: f.sticker_size, pack_date: f.pack_date || null, exp_date: f.exp_date || null, price_per_gram: f.price_per_gram === '' ? null : num(f.price_per_gram), active: !!f.active
        };
        put('products', p); if (!old && num(f.stock)) move(p, num(f.stock), 'opening', '', 'Opening stock');
        audit(old ? 'Product edited' : 'Product added', `${code} ${p.name}`); toast(old ? `Product ${code} saved` : `Product ${code} added`);
        if (RETURN_TO_BILL) { const t = RETURN_TO_BILL; RETURN_TO_BILL = null; PM_ID = null; go(t); return }
        PM_ID = null; NEXT_FOCUS = '#pm_code'; render()
      },
      amaster: (f) => {
        const rec = AM.id; const grp = rec ? (AM.type === 'account' ? byId('accounts', AM.id).grp : AM.type) : f.grp; const code = f.code.trim();
        if (allAccounts().some(a => a.code.toLowerCase() === code.toLowerCase() && a.id !== AM.id)) { toast(`Account code ${code} is already used`, 'bad'); return }
        const ob = num(f.opening), side = f.ob_side || 'Dr'; const base = { code, name: f.name.trim(), phone: (f.phone || '').trim(), address: (f.address || '').trim(), gstin: (f.gstin || '').trim() }; let saved;
        if (grp === 'customer') { const old = rec ? byId('customers', AM.id) : null; const c = { ...(old || { id: uid(), balance: 0 }), ...base, credit_limit: num(f.credit_limit) }; put('customers', c); if (!old && ob > 0) { c.balance = side === 'Dr' ? ob : -ob; put('customers', c); ledger('customer', c.id, 'opening', '', side === 'Dr' ? ob : 0, side === 'Cr' ? ob : 0, '', 'Opening balance') } saved = c }
        else if (grp === 'supplier') { const old = rec ? byId('suppliers', AM.id) : null; const s = { ...(old || { id: uid(), balance: 0 }), ...base }; put('suppliers', s); if (!old && ob > 0) { s.balance = side === 'Cr' ? ob : -ob; put('suppliers', s); ledger('supplier', s.id, 'opening', '', side === 'Dr' ? ob : 0, side === 'Cr' ? ob : 0, '', 'Opening balance') } saved = s }
        else { const old = rec ? byId('accounts', AM.id) : null; const a = { ...(old || { id: uid(), balance: 0 }), ...base, grp }; put('accounts', a); if (!old && ob > 0) { a.balance = side === 'Dr' ? ob : -ob; put('accounts', a); ledger('account', a.id, 'opening', '', side === 'Dr' ? ob : 0, side === 'Cr' ? ob : 0, '', 'Opening balance') } saved = a }
        toast(`${saved.code} ${saved.name} saved`); if (RETURN_TO_BILL && grp === 'customer') { S.draft.customer_id = saved.id; dirty('draft'); const t = RETURN_TO_BILL; RETURN_TO_BILL = null; AM = { type: null, id: null }; go(t); return }
        AM = { type: null, id: null }; FILTER.amGrp = grp; NEXT_FOCUS = '#am_name'; render()
      },
      custSave: (f, el) => {
        const id = el.dataset.id || null; const code = f.code.trim();
        if (!code || !f.name.trim()) { toast('Customer code and name are required', 'bad'); return }
        if (allAccounts().some(a => a.code.toLowerCase() === code.toLowerCase() && a.id !== id)) { toast(`Code ${code} is already used`, 'bad'); return }
        const old = id ? byId('customers', id) : null;
        const ob = num(f.opening), side = f.ob_side || 'Dr';
        const c = { ...(old || { id: uid(), balance: 0 }), code, name: f.name.trim(), phone: (f.phone || '').trim(), address: (f.address || '').trim(), gstin: (f.gstin || '').trim(), credit_limit: num(f.credit_limit) };
        put('customers', c);
        if (!old && ob > 0) { c.balance = side === 'Dr' ? ob : -ob; put('customers', c); ledger('customer', c.id, 'opening', '', side === 'Dr' ? ob : 0, side === 'Cr' ? ob : 0, '', 'Opening balance') }
        audit(old ? 'Customer edited' : 'Customer added', `${c.code} ${c.name}`);
        toast(`${c.code} ${c.name} saved`);
        CUST_EDIT_ID = null; NEXT_FOCUS = '#cust_name'; render();
      },
      adjust: (f, el) => {
        const p = findByCode(f.code); if (!p) { toast('No product with that code', 'bad'); return } const q = num(f.qty); let delta = f.dir === 'in' ? q : f.dir === 'out' ? -q : r3(q - num(p.stock)); if (!delta) { toast('No change needed – stock already matches', 'warn'); return }
        move(p, delta, 'adjustment', f.reason, f.note, f.dir === 'set'); audit('Stock adjusted', `${p.name} ${delta > 0 ? '+' : ''}${delta} (${f.reason})`); toast(`${p.name}: stock now ${fq(p.stock)} ${p.unit}`); el.reset(); $('#adjName').textContent = '–'; $('#adjCode').focus()
      },
      purReturn: (f, el) => {
        const s = byId('suppliers', f.supplier_id); const p = findByCode(f.code); const q = num(f.qty); if (!s || !p || !(q > 0)) { toast('Choose supplier, product and quantity', 'bad'); return } const a = f.amount !== '' ? r2(f.amount) : r2(q * num(p.cost));
        move(p, -q, 'purchase-return', s.name, f.reason); s.balance = r2(num(s.balance) - a); put('suppliers', s); ledger('supplier', s.id, 'return', '', a, 0, 'adjust', f.reason);
        put('returns', { id: uid(), date: today(), kind: 'purchase', ref: f.reason, party_id: s.id, party_name: s.name, items: [{ pid: p.id, code: p.code, name: p.name, qty: q, rate: r2(a / q), amount: a, restock: false }], total: a, refund_mode: 'supplier credit' });
        audit('Purchase return', `${s.name} ${p.name} ${q}`); toast(`Returned to ${s.name} – ${money(a)} off your balance`); el.reset(); render()
      },
      expense: (f) => { put('expenses', { id: uid(), date: f.date, category: f.category.trim(), amount: r2(f.amount), mode: f.mode, note: f.note.trim() }); toast('Expense added'); render() },
      offer: (f, el) => { const id = el.dataset.id; const o = { ...(id ? byId('promotions', id) : { id: uid() }), name: f.name.trim(), type: f.type, value: num(f.value), scope: f.scope, target: f.target.trim(), starts: f.starts || null, ends: f.ends || null, active: !!f.active }; if (o.scope !== 'all' && !o.target) { toast('Enter the product code or group for this offer', 'bad'); return } put('promotions', o); closeModal(); toast('Offer saved'); render() },
      employee: async (f, el) => {
        const id = el.dataset.id; const name = f.name.trim().toUpperCase(); if (!name) { toast('Enter a user name', 'bad'); return }
        if (S.employees.some(x => x.name.toUpperCase() === name && x.id !== id)) { toast(`User ${name} already exists`, 'bad'); return }
        if (f.pw1 || f.pw2) { if (f.pw1.length < 4) { toast('Password needs at least 4 characters', 'bad'); return } if (f.pw1 !== f.pw2) { toast('The two passwords do not match', 'bad'); return } }
        const old = id ? byId('employees', id) : null; const e = { ...(old || { id: uid() }), name, role: f.role, phone: f.phone.trim(), active: !!f.active };
        const admins = S.employees.filter(x => x.id !== e.id && x.active !== false && ADMIN_ROLES.includes(x.role)).length + (e.active && ADMIN_ROLES.includes(e.role) ? 1 : 0);
        if (!admins) { toast('Keep at least one active ADMIN or MANAGER', 'bad'); return }
        if (SESSION && old && old.name === SESSION.user_name && (!e.active || !ADMIN_ROLES.includes(e.role))) { toast('You cannot remove your own admin access while logged in', 'bad'); return }
        if (old && old.name !== name && SESSION && old.name === SESSION.user_name) { toast('Log in as another admin to rename your own user', 'bad'); return }
        if (f.pw1) await setPw(e, f.pw1);
        put('employees', e); audit(old ? 'User edited' : 'User added', name + (f.pw1 ? ' (password set)' : '')); closeModal(); toast('User saved'); render()
      },
      device: (f, el) => { const id = el.dataset.id; const d = { ...(id ? byId('devices', id) : { id: uid(), config: {}, verified_at: null }), name: f.name.trim(), kind: f.kind, model: f.model.trim(), connection: f.connection, identifier: f.identifier.trim(), status: f.status, notes: f.notes.trim() }; put('devices', d); closeModal(); toast('Device saved'); render() },
      devcfg: (f, el) => { const d = byId('devices', el.dataset.id); d.config = { ...(d.config || {}), ...f }; put('devices', d); toast('Printer settings saved') },
      settings: (f) => { S.settings.next_bills[curCounter()] = Math.max(1, parseInt(f.next_bill, 10) || 1); S.settings.store_updated_at = nowISO(); Object.assign(S.settings, { store_name: f.store_name.trim() || 'STMS General Stores', phone: f.phone.trim(), gstin: f.gstin.trim(), address: f.address.trim(), counters: Math.min(20, Math.max(1, parseInt(f.counters, 10) || 3)), bill_prefix: f.bill_prefix, default_credit_limit: num(f.default_credit_limit), theme: f.theme, round_off: !!f.round_off, allow_negative: !!f.allow_negative, gemini_api_key: (f.gemini_api_key || '').trim(), gemini_model: (f.gemini_model || '').trim() || 'gemini-3.8-flash' }); dirty('settings'); toast('Settings saved'); render() },
      bsProd: (f, el) => {
        const code = String(f.code || '').trim(), name = String(f.name || '').trim();
        if (!code || !name) { toast('Code and name required', 'bad'); return }
        if (S.products.some(p => String(p.code) === code)) { toast(`Code ${code} is already used`, 'bad'); return }
        const p = { id: uid(), code, barcode: null, name, name_ta: '', hsn: (f.hsn || '').trim(), rack: '', supplier_id: BS.bill?.supplier_id || null, category: '', brand: '', mrp: r2(f.mrp), cost: r2(f.cost), disc_pct: null, price: r2(f.price), wholesale_price: null, unit: f.unit || 'pcs', min_stock: 0, free_item: '', free_qty: null, gst: num(f.gst), sticker_size: '50x25mm', pack_date: null, exp_date: null, price_per_gram: null, stock: 0, active: true };
        put('products', p);
        const i = +el.dataset.i, ln = BS.bill?.lines[i];
        if (ln) { ln.pid = p.id; bsLearnMapping(BS.bill.supplier_name, ln.raw_name, p.id) }
        closeModal(); toast(`Product ${code} ${name} created & matched`); render();
      },
      poReceive: (f, el) => {
        const po = byId('purchase_orders', el.dataset.id); if (!po) return;
        const recItems = [];
        (po.lines || []).forEach((l, i) => {
          const q = num(f['qty_' + i]);
          if (!(q > 0)) return;
          const cost = f['cost_' + i] !== '' ? r2(f['cost_' + i]) : r2(l.cost);
          const batch_no = (f['batch_' + i] || '').trim();
          const expiry = f['exp_' + i] || '';
          l.received_qty = r3(num(l.received_qty) + q);
          l.cost = cost;
          recItems.push({ pid: l.pid, code: l.code, name: l.name, qty: q, cost, gst: num(l.gst), batch_no, expiry });
        });
        if (!recItems.length) { toast('Enter a received quantity > 0 for at least one item', 'bad'); return }
        const sup = po.supplier_id ? byId('suppliers', po.supplier_id) : null;
        const ptype = sup && f.ptype === 'credit' ? 'credit' : 'cash';
        const inv = (f.inv_no || '').trim() || po.po_no;
        let sub = 0, gstAmt = 0;
        const purItems = recItems.map(l => {
          const net = r2(l.qty * l.cost), g = r2(net * l.gst / 100);
          sub += net; gstAmt += g;
          return { pid: l.pid, code: l.code, name: l.name, hsn: '', qty: l.qty, cost: l.cost, mrp: null, price: null, dis: 0, gst: l.gst, cess: 0, batch_no: l.batch_no, expiry: l.expiry, disAmt: 0, net, gstAmt: g, cessAmt: 0, amount: r2(net + g) };
        });
        const total = r2(sub + gstAmt);
        const paid = ptype === 'cash' ? total : 0, due = r2(total - paid);
        const pur = put('purchases', { id: uid(), inv_no: inv, date: f.date || today(), ptype, supplier_id: sup ? sup.id : null, supplier_name: sup ? sup.name : 'Cash Account', tax_mode: 'exclude', items: purItems, sub_total: r2(sub), disc_amt: 0, gst_amt: r2(gstAmt), packing: 0, total, paid, due, pay_mode: 'cash' });
        recItems.forEach(l => {
          const p = byId('products', l.pid); if (!p) return;
          p.cost = r2(l.cost * (1 + l.gst / 100));
          if (sup && !p.supplier_id) p.supplier_id = sup.id;
          move(p, l.qty, 'purchase', inv, `PO ${po.po_no}`);
          if (l.batch_no || l.expiry) put('batches', { id: uid(), product_id: p.id, batch_no: l.batch_no, expiry: l.expiry || null, qty: l.qty, purchase_id: pur.id });
        });
        if (sup) { ledger('supplier', sup.id, 'purchase', inv, 0, total, '', `PO ${po.po_no}`); sup.balance = r2(num(sup.balance) + due); put('suppliers', sup) }
        po.receipts = po.receipts || [];
        po.receipts.push({ date: f.date || today(), inv_no: inv, items: recItems.map(x => ({ name: x.name, qty: x.qty })) });
        const allDone = po.lines.every(l => num(l.received_qty) >= num(l.ordered_qty));
        po.status = allDone ? 'received' : 'partial';
        put('purchase_orders', po);
        audit('PO goods received', `${po.po_no} (${po.status}) bill ${inv} ${money(total)}`);
        closeModal(); toast(`Goods received for ${po.po_no} – stock updated (${po.status})`); render();
      },
    };
    let RETURN_TO_BILL = null;

    /* ================= global events ================= */
    document.addEventListener('click', e => {
      const pk = e.target.closest('tr.pk-row');
      if (pk) {
        PK_SEL = pk.dataset.pkid;
        const wrap = pk.closest('.wb, #mbody');
        if (wrap) {
          wrap.querySelectorAll('tr.pk-row').forEach(r => r.classList.toggle('pk-sel', r.dataset.pkid === PK_SEL));
          wrap.querySelectorAll('[data-act="recall"],[data-act="renamePark"],[data-act="dropPark"]').forEach(b => { b.dataset.id = PK_SEL; b.disabled = false });
        }
        return;
      }
      const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; const f = ACT[b.dataset.act]; if (f) { e.preventDefault(); f(b.dataset, b) }
    });
    document.addEventListener('dblclick', e => {
      const pk = e.target.closest('tr.pk-row');
      if (pk) { ACT.recall({ id: pk.dataset.pkid }); return }
      if (e.target.closest('.wt') && !e.target.closest('button')) ACT.maxWin();
    });
    document.addEventListener('submit', e => { const f = e.target.dataset.form; if (f && FORM[f]) { e.preventDefault(); FORM[f](Object.fromEntries(new FormData(e.target)), e.target) } });
    const LISTS = { products: ['list-products', productList], productsCat: ['list-products', productList], customers: ['list-customers', customerList], custMode: ['list-customers', customerList], stock: ['list-stock', stockList], stockMode: ['list-stock', stockList], bills: ['list-bills', billList], billsDate: ['list-bills', billList] };
    document.addEventListener('input', e => { const t = e.target; if (t.dataset.filter && !t.dataset.rerender) { FILTER[t.dataset.filter] = t.value; const l = LISTS[t.dataset.filter]; if (l) relist(l[0], l[1]) } });
    document.addEventListener('change', async e => {
      const t = e.target;
      if (t.dataset.filter) { FILTER[t.dataset.filter] = t.value; if (t.dataset.rerender) render(); else { const l = LISTS[t.dataset.filter]; if (l) relist(l[0], l[1]) } return }
      if (t.id === 'cashierSel') { S.settings.cashier = t.value; dirty('settings'); renderChrome(); return }
      if (!isBilling()) return; const d = S.draft;
      if (t.classList.contains('lq')) { applyQty(t); render() }
      else if (t.classList.contains('lr')) { if (d.items[+t.dataset.i]) d.items[+t.dataset.i].rate = r2(t.value); dirty('draft'); render() }
      else if (t.id === 'disc') { d.discount = t.value; dirty('draft'); render() }
      else if (t.id === 'recv') { d.received = t.value; dirty('draft'); NEXT_FOCUS = '#entry'; render() }
      else if (t.id === 'pm') { d.pay_mode = t.value; if (t.value === 'credit') d.received = ''; dirty('draft'); render() }
      else if (t.id === 'igstChk') { d.igst = t.checked; dirty('draft'); render() }
      else if (t.id === 'netprint') { S.settings.netprint = t.checked; dirty('settings') }
      else if (t.id === 'sendsms') { S.settings.send_sms = t.checked; dirty('settings') }
      else if (t.id === 'custpick') { const v = t.value.trim(); if (!v) { d.customer_id = null } else { const c = S.customers.find(c => custLabel(c) === v) || S.customers.find(c => c.phone === v || (c.code || '').toLowerCase() === v.toLowerCase() || c.name.toLowerCase() === v.toLowerCase()); if (!c) { if (await ask(`No customer “${v}”. Create a new customer account?`)) { RETURN_TO_BILL = TAB; FILTER.amGrp = 'customer'; AM = { type: null, id: null }; go('account'); setTimeout(() => { const n = $('#am_name'); if (n) { n.value = v; n.focus() } }, 50) } return } d.customer_id = c.id } dirty('draft'); render() }
    });
    function applyQty(t) { const d = S.draft; const i = +t.dataset.i; if (!d.items[i]) return; const v = num(t.value); if (v <= 0) d.items.splice(i, 1); else d.items[i].qty = r3(v); dirty('draft') }
    document.addEventListener('keydown', e => {
      const k = e.key; const t = e.target;
      if (e.key === 'Escape') closeMenus();
      if (document.body.classList.contains('locked')) return;
      if (k === 'F4' && !$('#ask').open) { e.preventDefault(); toggleFull(); return }
      if ($('#modal').open || $('#ask').open) return;
      if (TAB === 'purchase' && k === 'F1') { e.preventDefault(); ACT.quickSupplier(); return }
      if (TAB === 'purchase' && k === 'F5') { e.preventDefault(); ACT.savePurchase(); return }
      if (!isBilling()) return;
      if (t.matches && t.matches('.lq,.lr') && k === 'Enter') { e.preventDefault(); if (t.classList.contains('lq')) applyQty(t); else { const d = S.draft; if (d.items[+t.dataset.i]) d.items[+t.dataset.i].rate = r2(t.value); dirty('draft') } NEXT_FOCUS = TAB === 'dir' ? '#dCode' : '#entry'; render(); return }
      if ((k === 'PageUp' || k === 'PageDown') && t.matches && t.matches('input,select,textarea') && t.id !== 'entry') return;
      if (t.id === 'recv' && k === 'Enter') { e.preventDefault(); S.draft.received = t.value; dirty('draft'); checkout(); return }
      const fk = { F1: () => openPicker('code'), F2: () => openPicker('name'), F3: () => { RETURN_TO_BILL = TAB; PM_ID = null; go('product') }, F5: () => commitAndSave(), F6: () => $('#custpick')?.focus(), F7: () => { const lb = BROWSE ? byId('sales', BROWSE) : (S.settings.last_bill && byId('sales', S.settings.last_bill.id)); if (lb) doPrint('receipt', lb); else toast('No bill saved yet', 'warn') }, PageUp: () => ACT.prevBill(), PageDown: () => ACT.nextBill(), F10: () => ACT.park(), F11: () => ACT.unpark() };
      if (fk[k]) { e.preventDefault(); fk[k]() }
    });
    function commitAndSave() { const a = document.activeElement; if (a && a.matches && a.matches('.lq')) applyQty(a); else if (a && a.id === 'recv') { S.draft.received = a.value } else if (a && a.id === 'disc') { S.draft.discount = a.value } setTimeout(checkout, 0) }
    function netStatus() { const on = navigator.onLine; $('#netDot').className = 'dot' + (on ? '' : ' off'); $('#netTxt').textContent = on ? 'Online' : 'Offline – billing continues' }
    window.addEventListener('online', netStatus); window.addEventListener('offline', netStatus);
    document.addEventListener('visibilitychange', () => { if (document.hidden && DIRTY.size) flush() });
    window.addEventListener('pagehide', () => { if (DIRTY.size) flush() });
    function tick() { const tm = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }).toUpperCase(); $('#clock').textContent = tm; const b = $('#btime'); if (b && !b.dataset.fixed) b.textContent = tm }
    setInterval(tick, 1000);

    /* ================= seed ================= */
    function seed() {
      if (!S.devices.length) [['barcode_scanner', 'Counter barcode scanner', 'pending'], ['receipt_printer', 'Bill / receipt printer', 'pending'], ['label_printer', 'Product sticker printer', 'pending'], ['keyboard', 'Counter keyboard', 'untested'], ['mouse', 'Counter mouse', 'untested']]
        .forEach(([kind, name, status]) => put('devices', { id: uid(), kind, name, model: '', connection: 'USB', identifier: '', status, notes: '', verified_at: null, config: kind === 'receipt_printer' ? { paper_width: '80mm', chars_per_line: '48' } : kind === 'label_printer' ? { label_size: '50x25mm', dpi: '203', labels_per_row: '2' } : {} }));
      ensureUsers();
      if (!S.accounts.length) DEFAULT_HEADS.forEach(([name, grp], i) => seedRow('accounts', { id: '5a5a0000-0000-4000-8001-' + String(i + 1).padStart(12, '0'), code: 'A' + String(i + 1).padStart(3, '0'), name, grp, phone: '', address: '', gstin: '', balance: 0 }));
    }

    /* ================= boot ================= */
    (async function boot() {
      $('#printCss').textContent = PRINT_CSS; await initStore(); await loadAll(); seed(); setSaveStatus(true); netStatus(); deskArt();
      $('#lgForm').addEventListener('submit', doLogin); $('#lgUser').addEventListener('change', lgUserChanged);
      $('#lgClear').addEventListener('click', () => { ['lgPass', 'lgNew1', 'lgNew2'].forEach(i => $('#' + i).value = ''); $('#lgUser').value = ''; lgUserChanged(); $('#lgUser').focus() });
      $('#login').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'SELECT') { e.preventDefault(); const f = [...document.querySelectorAll('#lgForm input:not([hidden]),#lgForm select')]; const i = f.indexOf(e.target); if (f[i + 1]) f[i + 1].focus() } });
      if (!location.hash) history.replaceState(null, '', '#pos');
      if (resumeOrLogin()) route(); else route(); syncFull();
      setCloud(cloudReady() ? 'ok' : 'off'); if (cloudReady()) syncNow({ silent: true });
      if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude\.ai|claudeusercontent/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => { });
    })();
