"use strict";
    /* ================= domain logic ================= */
    const UNITS = ['pcs', 'kg', 'g', 'l', 'ml', 'pack', 'box', 'dozen', 'bag'];
    const GSTS = [0, 5, 12, 18, 28];
    const PAYMODES = [['cash', 'Cash'], ['card', 'Card'], ['gpay', 'GPay'], ['phonepe', 'PhonePe'], ['paytm', 'Paytm'], ['cheque', 'Cheque'], ['coupon', 'Coupon'], ['credit', 'Credit']];
    function findByCode(v) { v = String(v).trim(); if (!v) return null; return S.products.find(p => p.active !== false && String(p.code) === v) || S.products.find(p => p.active !== false && p.barcode && p.barcode === v) || null }
    function promoRate(p) {
      const d = today(); let best = num(p.price), promo = null;
      for (const o of S.promotions.filter(o => !o.deleted)) {
        if (!o.active) continue; if (o.starts && d < o.starts) continue; if (o.ends && d > o.ends) continue;
        const hit = o.scope === 'all' || (o.scope === 'category' && (p.category || '').toLowerCase() === (o.target || '').toLowerCase()) || (o.scope === 'product' && String(p.code) === String(o.target));
        if (!hit) continue; const r = o.type === 'percent' ? num(p.price) * (1 - num(o.value) / 100) : num(p.price) - num(o.value);
        if (r < best && r >= 0) { best = r; promo = o }
      }
      return { rate: r2(best), promo };
    }
    function parseDisc(s, sub) { s = String(s || '').trim(); if (!s) return 0; if (s.endsWith('%')) return r2(sub * num(s) / 100); return r2(num(s)) }
    function totals(d) {
      const sub = r2(d.items.reduce((a, l) => a + l.qty * l.rate, 0));
      const mrp = r2(d.items.reduce((a, l) => a + l.qty * (l.mrp || l.rate), 0));
      const disc = Math.min(Math.max(parseDisc(d.discount, sub), 0), sub);
      const net = r2(sub - disc); const ro = S.settings.round_off ? r2(Math.round(net) - net) : 0; const total = r2(net + ro);
      const f = sub ? (sub - disc) / sub : 0;
      const tax = r2(d.items.reduce((a, l) => a + l.qty * l.rate * f * (l.gst / (100 + l.gst)), 0));
      const qty = r3(d.items.reduce((a, l) => a + +l.qty, 0));
      return { sub, mrp, disc, ro, total, tax, taxable: r2(net - tax), save: r2(mrp - sub + disc), qty };
    }
    function addToCart(p, q, rateOverride) {
      q = num(q) || 1; const d = S.draft; const pr = promoRate(p); const rate = rateOverride != null ? r2(rateOverride) : pr.rate;
      const inCart = d.items.filter(l => l.pid === p.id).reduce((a, l) => a + +l.qty, 0);
      const back = d.edit_id ? ((byId('sales', d.edit_id) || { items: [] }).items.filter(l => l.pid === p.id).reduce((a, l) => a + +l.qty, 0)) : 0;
      if (num(p.stock) + back - inCart < q) {
        if (!S.settings.allow_negative) { toast(`Only ${fq(num(p.stock) - inCart)} ${p.unit} of ${p.name} left in stock`, 'bad'); return -1 }
        toast(`${p.name}: stock will go below zero`, 'warn');
      }
      let i = d.items.findIndex(l => l.pid === p.id && l.rate === rate);
      if (i >= 0) d.items[i].qty = r3(+d.items[i].qty + q);
      else { d.items.push({ pid: p.id, code: p.code, name: p.name, name_ta: p.name_ta || '', hsn: p.hsn || '', unit: p.unit, qty: q, rate, mrp: num(p.mrp) || rate, gst: num(p.gst), cost: num(p.cost), promo: pr.promo && rateOverride == null ? pr.promo.name : '' }); i = d.items.length - 1 }
      const l = d.items[i]; if (p.free_item && num(p.free_qty) > 0 && l.qty >= num(p.free_qty)) toast(`Free with ${p.name}: ${p.free_item}`, 'warn');
      dirty('draft'); return i;
    }
    function consumeBatches(pid, q) { let left = q; const bs = S.batches.filter(b => b.product_id === pid && b.qty > 0).sort((a, b) => (a.expiry || '9999').localeCompare(b.expiry || '9999')); for (const b of bs) { if (left <= 0) break; const t = Math.min(b.qty, left); b.qty = r3(b.qty - t); left = r3(left - t); put('batches', b) } }
    function move(p, qty, kind, ref, note, skipBatch) { p.stock = r3(num(p.stock) + qty); put('products', p); put('moves', { id: uid(), date: today(), product_id: p.id, product_name: p.name, qty: r3(qty), kind, ref: ref || '', note: note || '' }); if (qty < 0 && !skipBatch) consumeBatches(p.id, -qty) }
    function ledger(party_type, party_id, kind, ref, debit, credit, mode, note) { put('ledger', { id: uid(), date: today(), party_type, party_id, kind, ref: ref || '', debit: r2(debit), credit: r2(credit), mode: mode || '', note: note || '' }) }
    function allocate(cid, a) { let left = a; const bills = S.sales.filter(s => s.customer_id === cid && s.balance_due > 0).sort((x, y) => x.created_at.localeCompare(y.created_at)); for (const s of bills) { if (left <= 0) break; const t = Math.min(s.balance_due, left); s.balance_due = r2(s.balance_due - t); s.paid = r2(s.paid + t); left = r2(left - t); put('sales', s) } }
    const baseMode = m => String(m || '').split('+')[0];
    const BILL_TABS = ['pos', 'dir', 'gst', 'tamil'];
    const isBilling = () => BILL_TABS.includes(TAB);
    const curCounter = () => String(SESSION ? SESSION.counter_no : (S.settings.counter_no || 1));
    function nextBillNum(c) { c = String(c || curCounter()); const nb = S.settings.next_bills || (S.settings.next_bills = {}); if (!nb[c]) nb[c] = num(S.settings.next_bill) || 1001; return nb[c] }
    const nextBillNo = c => String((S.settings.bill_prefix || '') + nextBillNum(c));
    function bumpBillNumbers() { const nb = S.settings.next_bills || (S.settings.next_bills = {}); const mx = {}; S.sales.forEach(x => { const m = String(x.bill_no).match(/(\d+)$/); if (m) { const c = String(x.counter_no || 1); mx[c] = Math.max(mx[c] || 0, +m[1]) } }); Object.entries(mx).forEach(([c, v]) => { if (nextBillNum(c) <= v) nb[c] = v + 1 }) }

    function canModify(s, act) {
      if (s.status === 'cancelled') { toast(`Bill ${s.bill_no} is already cancelled`, 'bad'); return false }
      if (s.items.some(l => (l.returned_qty || 0) > 0)) { toast(`Bill ${s.bill_no} has returned items, so it can't be ${act}. Use Sales Return instead.`, 'bad'); return false }
      if (r2(s.paid) > r2(s.paid_at_sale) + 0.001) { toast(`Credit was already collected against bill ${s.bill_no}, so it can't be ${act}.`, 'bad'); return false }
      return true;
    }
    function reverseSale(s, kind) {
      for (const l of s.items) { const p = byId('products', l.pid); if (p) move(p, +l.qty, kind, s.bill_no, kind === 'bill-edit' ? 'Bill edited' : 'Bill cancelled') }
      if (s.customer_id && s.balance_due > 0) { const c = byId('customers', s.customer_id); if (c) { c.balance = r2(num(c.balance) - s.balance_due); put('customers', c); ledger('customer', c.id, 'reversal', s.bill_no, 0, s.balance_due, '', kind === 'bill-edit' ? 'Bill edited' : 'Bill cancelled') } }
    }
    async function checkout(opts = {}) {
      if (BROWSE) { toast('This bill is already saved. Press Edit to change it, or New for a new bill.', 'warn'); return null }
      const d = S.draft; if (!d.items.length) { toast('Add at least one item before saving the bill', 'bad'); focusEntry(); return null }
      if (d.items.some(l => !(l.qty > 0))) { toast('Every line needs a quantity above zero', 'bad'); return null }
      const editing = d.edit_id ? byId('sales', d.edit_id) : null; if (d.edit_id && !editing) delete d.edit_id;
      if (editing && !canModify(editing, 'edited')) return null;
      const t = totals(d); const cust = d.customer_id ? byId('customers', d.customer_id) : null;
      let paid; const rec = String(d.received).trim();
      if (d.pay_mode === 'credit') paid = 0; else paid = rec === '' ? t.total : Math.min(num(rec), t.total);
      paid = r2(Math.max(paid, 0));
      const change = (d.pay_mode === 'cash' && rec !== '') ? r2(Math.max(0, num(rec) - t.total)) : 0;
      const due = r2(t.total - paid);
      if (due > 0 && !cust) { toast('Select a customer (F6) to keep the unpaid amount on credit', 'bad'); $('#custpick')?.focus(); return null }
      const oldDue = editing && cust && editing.customer_id === cust.id ? editing.balance_due : 0;
      if (due > 0 && cust && num(cust.credit_limit) > 0 && num(cust.balance) - oldDue + due > num(cust.credit_limit)) {
        if (!await ask(`${cust.name} will owe ${money(num(cust.balance) - oldDue + due)}, above the credit limit of ${money(cust.credit_limit)}.\nSave the bill anyway?`, { ok: 'Save anyway' })) return null;
      }
      if (!opts.print && !opts.noConfirm) {
        const act = await ask(`Bill total: ${money(t.total)}${due > 0 ? `\nBalance due: ${money(due)}` : ''}\n\nDo you want to save or print this bill?`, {
          title: editing ? `Save Edited Bill ${editing.bill_no}` : 'Save / Print Bill',
          buttons: [['Cancel', null], ['Save Only', 'save'], ['Save & Print', 'print']]
        });
        if (!act) return null;
        if (act === 'print') opts = { ...opts, print: TAB === 'gst' ? 'a4' : 'receipt' };
      }
      if (editing) reverseSale(editing, 'bill-edit');
      const bill_no = editing ? editing.bill_no : nextBillNo();
      const sale = {
        id: editing ? editing.id : uid(), bill_no, date: editing ? editing.date : today(), invoice_type: editing ? editing.invoice_type : (isBilling() ? TAB : 'pos'), igst: !!d.igst, counter_no: editing ? editing.counter_no : S.settings.counter_no, customer_id: cust ? cust.id : null, customer_name: cust ? cust.name : 'Walk-in',
        items: d.items.map(l => ({ ...l, returned_qty: 0 })), subtotal: t.sub, discount: t.disc, round_off: t.ro, tax: t.tax, total: t.total,
        paid, paid_at_sale: paid, balance_due: due, pay_mode: due > 0 && paid > 0 ? d.pay_mode + '+credit' : d.pay_mode, cashier: editing ? editing.cashier : (S.settings.cashier || ''), status: editing ? 'edited' : 'completed'
      };
      if (editing) sale.created_at = editing.created_at;
      put('sales', sale);
      for (const l of d.items) { const p = byId('products', l.pid); if (p) move(p, -l.qty, 'sale', bill_no) }
      if (cust && due > 0) { cust.balance = r2(num(cust.balance) + due); put('customers', cust); ledger('customer', cust.id, 'sale', bill_no, due, 0, 'credit', 'Credit bill') }
      if (!editing) { S.settings.next_bills[curCounter()] = nextBillNum() + 1; }
      S.settings.last_bill = { id: sale.id, change };
      const keepMode = d.pay_mode; S.draft = emptyDraft(); S.draft.pay_mode = keepMode === 'credit' ? 'cash' : keepMode;
      dirty('settings', 'draft'); audit(editing ? 'Bill edited' : 'Bill saved', `${bill_no} ${money(t.total)}`);
      toast(`Bill ${bill_no} ${editing ? 'updated' : 'saved'} – ${money(t.total)}${change ? ` – give change ${money(change)}` : ''}`);
      render();
      const pk = opts.print || (S.settings.netprint ? 'receipt' : null);
      if (pk) doPrint(pk, sale, { auto: true }); else if (S.settings.send_sms) openSms(sale);
      return sale;
    }


    /* ================= BILLING WINDOWS ================= */
    function billingView(mode) {
      const sv = BROWSE ? byId('sales', BROWSE) : null; if (BROWSE && !sv) BROWSE = null; const ro = !!sv;
      const d = ro ? { items: sv.items, customer_id: sv.customer_id, discount: sv.discount ? String(sv.discount) : '', pay_mode: baseMode(sv.pay_mode), received: String(sv.paid_at_sale), igst: !!sv.igst } : S.draft;
      const t = ro ? saleTotals(sv) : totals(d), cust = d.customer_id ? byId('customers', d.customer_id) : null;
      const editing = !ro && d.edit_id ? byId('sales', d.edit_id) : null;
      const billNo = ro ? sv.bill_no : editing ? editing.bill_no : nextBillNo();
      const dis = ro ? 'disabled' : '';
      const lastL = d.items[d.items.length - 1]; const lp = lastL && byId('products', lastL.pid);
      const inCart = ro ? 0 : lp ? d.items.filter(l => l.pid === lp.id).reduce((a, l) => a + +l.qty, 0) - (editing ? editing.items.filter(l => l.pid === lp.id).reduce((a, l) => a + +l.qty, 0) : 0) : 0;
      const isGst = mode === 'gst', isDir = mode === 'dir', isTa = mode === 'tamil';
      const emps = S.employees.filter(e => e.active !== false);
      const heads = isGst ? ['S No.', 'Item Code', 'Description', 'HSN', 'Qty', 'Rate', 'Taxable', 'GST%', 'GST Amt', 'Amount', ''] : ['S No.', 'Item Code', 'Description', 'Qty', 'Sales Rate', 'MRP', 'Amount', 'Save', ''];
      const rows = d.items.map((l, i) => {
        const a = l.qty * l.rate, name = isTa ? (l.name_ta || l.name) : l.name;
        const qi = ro ? `<span class="ro">${fq(l.qty)}</span>` : `<input class="lq" data-i="${i}" type="number" step="any" min="0" value="${l.qty}" aria-label="Quantity for ${esc(l.name)}">`;
        const ri = ro ? `<span class="ro">${amt(l.rate)}</span>` : `<input class="lr" data-i="${i}" type="number" step="0.01" min="0" value="${l.rate}" aria-label="Rate for ${esc(l.name)}">`;
        const rm = ro ? '' : `<button class="rmx" data-act="rmLine" data-i="${i}" aria-label="Remove ${esc(l.name)}">✕</button>`;
        const nm = `${esc(name)}${l.promo ? ` <span class="chip ok">${esc(l.promo)}</span>` : ''}`;
        if (isGst) { const tx = a * 100 / (100 + l.gst); return `<tr><td class="c">${i + 1}</td><td>${esc(l.code)}</td><td class="desc">${nm}</td><td>${esc(l.hsn || '')}</td><td>${qi}</td><td>${ri}</td><td class="num">${amt(tx)}</td><td class="num">${l.gst}%</td><td class="num">${amt(a - tx)}</td><td class="num"><b>${amt(a)}</b></td><td>${rm}</td></tr>` }
        return `<tr><td class="c">${i + 1}</td><td>${esc(l.code)}</td><td class="desc">${nm}</td><td>${qi}</td><td>${ri}</td><td class="num">${amt(l.mrp)}</td><td class="num"><b>${amt(a)}</b></td><td class="num">${amt(Math.max(0, (l.mrp - l.rate) * l.qty))}</td><td>${rm}</td></tr>`;
      });
      const banner = ro ? `<tr class="banner"><td class="c">–</td><td colspan="${heads.length - 1}" class="desc">${sv.status === 'cancelled' ? '<span class="chip bad">CANCELLED</span> ' : sv.status === 'edited' ? '<span class="chip warn">EDITED</span> ' : ''}<b>Saved bill ${esc(sv.bill_no)}</b> – ${fmtDT(sv.created_at)} – ${esc(sv.pay_mode)}. Edit to change it, Delete to cancel it, Print / A4Print to print, Next Bill or New to go back.</td></tr>` : '';
      const entry = ro ? banner : isDir ? '' : `<tr class="entryrow"><td class="c">${d.items.length + 1}</td><td class="codecell"><label for="entry" class="sr">Item code or barcode</label><input id="entry" autocomplete="off" spellcheck="false"></td><td colspan="${heads.length - 2}" class="desc" id="entryHint">Type item code and press Enter, scan a barcode, or press F1 / F2 to search${isTa ? ' – Tamil names show when entered in Product Master' : ''}</td></tr>`;
      const sorted = [...S.products].filter(p => p.active !== false).sort((a, b) => (+a.code || 0) - (+b.code || 0));
      const dirRow = isDir && !ro ? `<div class="direntry">
    <label>PCode<select id="dCode"><option value="">–</option>${sorted.map(p => opt(p.id, p.code)).join('')}</select></label>
    <label class="grow">Product Name<input id="dName" list="dNames" autocomplete="off"><datalist id="dNames">${sorted.map(p => `<option value="${esc(p.name)} [${esc(p.code)}]">`).join('')}</datalist></label>
    <label>Qty<input id="dQty" type="number" step="any" min="0" value="1" style="width:90px"></label>
    <label>Rate<input id="dRate" type="number" step="0.01" min="0" style="width:110px"></label>
    <label>Amount<output id="dAmt" style="width:120px;display:block;text-align:right">0.00</output></label>
    <button class="qb" data-act="dirAdd" style="min-height:34px">Add</button></div>`: '';
      const recv = String(d.received).trim(); const bal = ro ? r2(sv.paid_at_sale - sv.total) : recv === '' ? 0 : num(recv) - t.total;
      return `<div class="bh">
   <div class="bf"><span class="lbl">Bill No.</span><span class="pk" style="min-width:110px">${esc(billNo)}</span>${editing ? '<span class="chip warn billtag">EDITING</span>' : ro ? `<span class="chip ${sv.status === 'cancelled' ? 'bad' : ''} billtag">${sv.status === 'cancelled' ? 'CANCELLED' : 'SAVED'}</span>` : ''}</div>
   <div class="bf"><span class="lbl">Date</span><span class="pk">${dmy(ro ? sv.date : editing ? editing.date : today())}</span></div>
   <div class="bf grow"><input id="custpick" class="pk" list="custlist" placeholder="Customer (F6) – blank for walk-in" value="${ro ? esc(sv.customer_id ? sv.customer_name : '') : cust ? esc(custLabel(cust)) : ''}" ${dis} aria-label="Customer" style="font-size:15px"><datalist id="custlist">${S.customers.map(c => `<option value="${esc(custLabel(c))}">`).join('')}</datalist></div>
   <div class="bf"><span class="lbl">User:</span><span class="pk" style="min-width:150px" title="${ro ? 'Billed by' : 'Logged-in user'}">${esc(((ro ? sv.cashier : S.settings.cashier) || '').toUpperCase())}</span></div>
   <div class="bf"><span class="lbl">Time :</span><span class="pk" id="btime" ${ro ? 'data-fixed="1"' : ''}>${ro ? timeOf(sv.created_at) : ''}</span></div>
   <div class="bf"><span class="lbl">Counter:</span><span class="pk">${esc(ro ? sv.counter_no || 1 : S.settings.counter_no)}</span></div>
  </div>
  <div class="bh2">
   <div class="btnbar">${qb('newBill', u('New'), { title: 'Start a new bill (or leave the saved bill you are viewing)' })}${qb('editBill', u('Edit'), { title: 'Change a saved bill' })}${qb('deleteBill', u('Delete'), { title: 'Cancel a saved bill and put stock back' })}${qb('checkout', u('Save'), { title: 'Save bill (/ or F5)' })}${qb('viewBills', u('View'), { title: 'Find and open saved bills' })}${qb('clearBill', u('Clear'), { title: 'Clear the screen' })}${qb('exitWin', 'E<u>X</u>it')}</div>
   <div class="btnbar">${qb('printBill', 'A4Print', { data: 'data-k="a4"', title: 'A4 tax invoice' })}${isGst && !ro ? `<label class="chk qb org"><input type="checkbox" id="igstChk" ${d.igst ? 'checked' : ''}> IGST bill</label>` : ''}${qb('printBill', 'IGST Print', { cls: 'org', data: 'data-k="igst"', title: 'A4 invoice with IGST (inter-state)' })}${qb('prevBill', 'Before Bill', { cls: 'pinkb', title: 'Previous saved bill (Page Up)' })}${qb('nextBill', 'Next Bill', { cls: 'org', title: 'Next saved bill (Page Down)' })}${qb('unpark', 'UnPark', { title: 'Restore a held bill (F11)' })}${qb('printBill', u('Print'), { data: 'data-k="receipt"', title: 'Save and print receipt; reprints when the screen is empty' })}</div>
   <label class="chk" title="Print the receipt automatically every time a bill is saved"><input type="checkbox" id="netprint" ${S.settings.netprint ? 'checked' : ''}> NETPRINT</label><label class="chk" title="Offer to send the bill by SMS / WhatsApp after saving"><input type="checkbox" id="sendsms" ${S.settings.send_sms ? 'checked' : ''}> Send SMS</label>
   <div class="mini"><span class="lbl">Net Stock</span><span class="pk">${lp ? fq(lp.stock) : ''}</span><span class="lbl">ARO Stock</span><span class="pk" title="Stock after this bill">${lp ? fq(num(lp.stock) - inCart) : ''}</span></div>
   <div class="mini"><span class="lbl">Mrp</span><span class="pk">${lp ? amt(lp.mrp) : ''}</span></div>
  </div>
  ${dirRow}
  <div class="qgrid"><table class="qg"><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}${entry}</tbody></table></div>
  <div class="bbot">
   <div class="bb-left">
     <div class="sv">Total Saving's <b class="red">${amt(t.save)}</b> Total MRP: <b class="mag">${amt(t.mrp)}</b></div>
     <div class="payrow"><label class="lbl" for="pm">Pay Mode</label><select id="pm" ${dis}>${PAYMODES.map(([k, l]) => opt(k, l, d.pay_mode)).join('')}</select>
       <label class="lbl" for="disc">Disc</label><input id="disc" ${dis} value="${esc(d.discount)}" placeholder="₹ or %" style="width:90px"></div>
     ${isGst ? `<div class="sv" style="font-size:14px">Taxable ${amt(t.taxable)} &nbsp; ${d.igst ? `IGST ${amt(t.tax)}` : `CGST ${amt(t.tax / 2)} &nbsp; SGST ${amt(t.tax / 2)}`} ${cust && cust.gstin ? `&nbsp; GSTIN ${esc(cust.gstin)}` : ''}</div>` : ''}
     ${cust ? `<div class="sv" style="font-size:14px">${esc(cust.name)} – old balance <span class="${num(cust.balance) > 0 ? 'red' : ''}">${money(cust.balance)}</span></div>` : ''}
     <div style="margin-top:auto"><button class="qb green" data-act="dayClose">Day Close</button></div>
   </div>
   <div class="bigtotal" aria-live="polite">${amt(t.total)}</div>
   <div class="bb-right">
     <div class="two"><div class="box"><small>Qty</small>${fq(t.qty)}</div><div class="box"><small>Items</small>${d.items.length}</div></div>
     <div class="rr"><b>Received</b><input id="recv" type="number" step="0.01" min="0" value="${esc(d.received)}" placeholder="0.00" ${d.pay_mode === 'credit' || ro ? 'disabled' : ''}></div>
     <div class="rr"><b>Balance</b><output class="blue" style="${bal < 0 ? 'color:var(--red)' : ''}">${amt(bal)}</output></div>
     <div class="rr"><b>Net Amount</b><output class="red">${amt(t.total)}</output></div>
     ${ro && sv.balance_due > 0 ? `<div class="small" style="color:#7a0000;font-weight:700;text-align:right">${money(sv.balance_due)} still on credit</div>` : ''}${!ro && bal < 0 && recv !== '' ? `<div class="small" style="color:#7a0000;font-weight:700;text-align:right">${cust ? `${money(-bal)} goes to ${esc(cust.name)}'s credit` : 'Select a customer to put the rest on credit'}</div>` : ''}
   </div>
  </div>
  <div class="bstatus">Press (F1-Codewise) (F2-Namewise) (F3-New Item Creation) (/ or F5-Save Bill) (F6-Customer) (F7-Reprint) (F10-Hold) (F11-Restore) (PgUp/PgDn-Before/Next Bill)</div>`;
    }
    function focusEntry() { const e = $('#entry') || $('#dCode'); if (e) e.focus() }
    function afterBilling() {
      tick();
      if (BROWSE) { if (!NEXT_FOCUS) document.querySelector('[data-act="nextBill"]')?.focus(); return }
      if (TAB === 'dir') bindDir(); else bindEntry();
      if (!NEXT_FOCUS) focusEntry();
    }
    let SUGG = [], SI = -1;
    function bindEntry() {
      const el = $('#entry'); if (!el) return; let times = [];
      el.addEventListener('keydown', e => {
        times.push(performance.now()); if (times.length > 40) times.shift();
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && SUGG.length) { e.preventDefault(); SI = (SI + (e.key === 'ArrowDown' ? 1 : -1) + SUGG.length) % SUGG.length; drawSugg(); return }
        if (e.key === 'Escape') { el.value = ''; hideSugg(); return }
        if (e.key === 'Enter') {
          e.preventDefault(); const fast = isScannerBurst(times); times = [];
          if (SI >= 0 && SUGG[SI] && !$('#sugg').hidden) { const p = SUGG[SI]; hideSugg(); pickProduct(p, 1, false); return }
          handleEntry(el.value, fast);
        }
      });
      el.addEventListener('input', () => showSugg(el.value));
    }
    function bindDir() {
      const c = $('#dCode'), n = $('#dName'), q = $('#dQty'), r = $('#dRate'), a = $('#dAmt'); if (!c) return;
      const calc = () => { a.value = amt(num(q.value) * num(r.value)) };
      const setP = p => { if (!p) return; c.value = p.id; n.value = `${p.name} [${p.code}]`; r.value = promoRate(p).rate; calc() };
      c.addEventListener('change', () => { setP(byId('products', c.value)); q.focus(); q.select() });
      c.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (c.value) { q.focus(); q.select() } } });
      n.addEventListener('change', () => { const m = n.value.match(/\[([^\]]+)\]$/); const p = m ? findByCode(m[1]) : S.products.find(x => x.name.toLowerCase() === n.value.trim().toLowerCase()); if (p) { setP(p); q.focus(); q.select() } });
      [q, r].forEach(x => { x.addEventListener('input', calc); x.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (x === q) { r.focus(); r.select() } else ACT.dirAdd() } }) });
    }
    function isScannerBurst(t) { if (t.length < 5) return false; let s = 0; for (let i = 1; i < t.length; i++)s += t[i] - t[i - 1]; return s / (t.length - 1) < 35 }
    function parseEntry(v) {
      let m = v.match(/^(\d+(?:\.\d+)?)\s*[*xX]\s*(\S+)$/); if (m) return { qty: num(m[1]), code: m[2] };
      m = v.match(/^(\S+?)\s*\*\s*(\d+(?:\.\d+)?)$/); if (m) return { qty: num(m[2]), code: m[1] };
      return { qty: 1, code: v };
    }
    function pickProduct(p, qty, fast, stay) {
      const i = addToCart(p, qty); if (i < 0) return;
      if (fast || stay) { if (fast) markScanner(); NEXT_FOCUS = '#entry'; render(); const h = $('#entryHint'); if (h) h.innerHTML = `${fast ? '<span class="scanflag">Scanned</span> ' : 'Added '}${esc(p.name)} × ${fq(qty)}`; }
      else { NEXT_FOCUS = `.lq[data-i="${i}"]`; render() }
    }
    function handleEntry(raw, fast) {
      const v = raw.trim(); if (!v) return;
      if (v === '/') { $('#entry').value = ''; hideSugg(); checkout(); return }
      const { qty, code } = parseEntry(v); const p = findByCode(code);
      if (!p) { toast(`No product with code or barcode "${v}". Press F3 to create it.`, 'bad'); $('#entry').select(); return }
      hideSugg(); pickProduct(p, qty, fast, qty !== 1);
    }
    function markScanner() { const s = S.devices.find(d => d.kind === 'barcode_scanner'); if (s) { s.status = 'working'; s.verified_at = nowISO(); put('devices', s) } }
    function showSugg(v) {
      v = v.trim().toLowerCase(); SI = -1;
      if (!v || /^[\d*.xX\s]+$/.test(v)) { hideSugg(); return }
      SUGG = S.products.filter(p => p.active !== false && (p.name.toLowerCase().includes(v) || (p.name_ta || '').includes(v) || (p.category || '').toLowerCase().includes(v))).slice(0, 10);
      if (SUGG.length) SI = 0; drawSugg();
    }
    function drawSugg() { const box = $('#sugg'), el = $('#entry'); if (!box || !el || !SUGG.length) { hideSugg(); return } const r = el.getBoundingClientRect(); box.style.left = r.left + 'px'; box.style.top = (r.bottom + 2) + 'px'; box.hidden = false; box.innerHTML = SUGG.map((p, i) => `<div role="option" aria-selected="${i === SI}" class="${i === SI ? 'on' : ''}" data-act="pickSugg" data-i="${i}"><b>${esc(p.code)}</b><span style="flex:1">${esc(p.name)}</span><span>${amt(promoRate(p).rate)}</span><span>${fq(p.stock)} ${esc(p.unit)}</span></div>`).join('') }
    function hideSugg() { SUGG = []; SI = -1; const b = $('#sugg'); if (b) { b.hidden = true; b.innerHTML = '' } }
    let PK = { by: 'code', i: 0, list: [] };
    function openPicker(by) {
      PK = { by, i: 0, list: [] };
      openModal(by === 'code' ? 'Item list – codewise (F1)' : 'Item list – namewise (F2)', `<input id="pk" style="width:100%;font-size:17px;font-weight:700" placeholder="${by === 'code' ? 'Type code or barcode' : 'Type product name'}" autocomplete="off"><div class="tbl" style="max-height:55vh;margin-top:8px"><table><thead><tr><th>Code</th><th>Product</th><th class="num">Rate</th><th class="num">MRP</th><th class="num">Stock</th></tr></thead><tbody id="pkList"></tbody></table></div><p class="small muted">↑ ↓ to move, Enter to add, Esc to close.</p>`, () => {
        const inp = $('#pk'); const draw = () => {
          const q = inp.value.trim().toLowerCase(); PK.list = S.products.filter(p => p.active !== false && (!q || (by === 'code' ? (String(p.code).startsWith(q) || (p.barcode || '').includes(q)) : (p.name.toLowerCase().includes(q) || (p.name_ta || '').includes(q))))).sort(by === 'code' ? (a, b) => (+a.code || 0) - (+b.code || 0) : (a, b) => a.name.localeCompare(b.name)).slice(0, 200); if (PK.i >= PK.list.length) PK.i = 0;
          $('#pkList').innerHTML = PK.list.map((p, i) => `<tr data-act="pkPick" data-i="${i}" style="cursor:pointer;${i === PK.i ? 'background:#316ac5;color:#fff' : ''}"><td style="color:inherit">${esc(p.code)}</td><td style="color:inherit">${esc(p.name)}</td><td class="num" style="color:inherit">${amt(promoRate(p).rate)}</td><td class="num" style="color:inherit">${amt(p.mrp)}</td><td class="num" style="color:inherit">${fq(p.stock)}</td></tr>`).join('') || '<tr><td colspan="5"><div class="empty">No matching products.</div></td></tr>';
          const on = $('#pkList tr[style*="316ac5"]'); if (on) on.scrollIntoView({ block: 'nearest' })
        };
        inp.addEventListener('input', () => { PK.i = 0; draw() });
        inp.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!PK.list.length) return; PK.i = (PK.i + (e.key === 'ArrowDown' ? 1 : -1) + PK.list.length) % PK.list.length; draw() } else if (e.key === 'Enter') { e.preventDefault(); ACT.pkPick({ i: PK.i }) } });
        draw(); inp.focus();
      });
    }

