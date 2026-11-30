"use strict";
    /* ================= ui helpers ================= */
    function toast(msg, kind = 'ok') { const d = document.createElement('div'); d.className = 'toast ' + kind; d.textContent = msg; $('#toasts').appendChild(d); setTimeout(() => d.remove(), kind === 'bad' ? 6000 : 3500) }
    function openModal(title, html, after) { $('#modal').classList.remove('wide'); $('#mtitle').textContent = title; $('#mbody').innerHTML = html; const m = $('#modal'); if (!m.open) m.showModal(); if (after) after(); else { const f = m.querySelector('#mbody input:not([type=hidden]):not([readonly]),#mbody select'); if (f) f.focus() } }
    function closeModal() { const m = $('#modal'); if (m.open) m.close() }
    function ask(msg, o = {}) {
      return new Promise(res => {
        const d = $('#ask'); const btns = o.buttons || [[o.cancel || 'Cancel', false], [o.ok || 'OK', true]];
        $('#askT').textContent = o.title || 'STMS POS'; $('#askB').innerHTML = `<p style="white-space:pre-line;margin:0 0 6px;font-size:15px">${esc(msg)}</p><div class="actions">${btns.map((b, i) => `<button type="button" class="qb ${i === btns.length - 1 ? 'pinkb' : ''}" data-ask="${i}">${esc(b[0])}</button>`).join('')}</div>`;
        let done = false; const fin = v => { if (done) return; done = true; if (d.open) d.close(); res(v) };
        d.querySelectorAll('[data-ask]').forEach(b => b.addEventListener('click', () => fin(btns[+b.dataset.ask][1])));
        d.oncancel = e => { e.preventDefault(); fin(btns[0][1]) }; d.showModal(); const bs = d.querySelectorAll('[data-ask]'); bs[bs.length - 1].focus()
      })
    }
    $('#ask').addEventListener('close', () => { if (isBilling() && !$('#modal').open) setTimeout(() => { const a = document.activeElement; if (!a || a === document.body) focusEntry() }, 30) });
    const liveSales = () => S.sales.filter(s => s.status !== 'cancelled');
    const liveExp = () => S.expenses.filter(x => !x.deleted);
    const timeOf = iso => iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }).toUpperCase() : '';
    $('#modal').addEventListener('close', () => { if (isBilling()) setTimeout(() => { const a = document.activeElement; if (!a || a === document.body) focusEntry() }, 30) });
    const table = (heads, rows, empty) => `<div class="tbl"><table><thead><tr>${heads.map(h => `<th class="${h.startsWith('#') ? 'num' : ''}">${esc(h.replace(/^#/, ''))}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.join('') : `<tr><td colspan="${heads.length}"><div class="empty">${empty}</div></td></tr>`}</tbody></table></div>`;
    const opt = (v, l, sel) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`;

    /* ================= bill actions: browse, edit, cancel, print, SMS ================= */
    let BROWSE = null;
    const billOrder = () => [...S.sales].sort((a, b) => a.created_at.localeCompare(b.created_at));
    function saleTotals(s) { const mrp = r2(s.items.reduce((a, l) => a + l.qty * (l.mrp || l.rate), 0)); const net = r2(s.subtotal - s.discount); return { sub: s.subtotal, mrp, disc: s.discount, ro: s.round_off, total: s.total, tax: s.tax, taxable: r2(net - s.tax), save: r2(mrp - s.subtotal + s.discount), qty: r3(s.items.reduce((a, l) => a + +l.qty, 0)) } }
    function parkDraft(customLabel) { const d = S.draft; const n = S.parked.filter(p => p.status === 'open').length + 1; const label = (customLabel && String(customLabel).trim()) || (d.customer_id ? custName(d.customer_id) : 'Counter bill ' + n); put('parked', { id: uid(), label, draft: JSON.parse(JSON.stringify(d)), cashier: S.settings.cashier || '', status: 'open' }); audit('Bill held', label); S.draft = emptyDraft(); dirty('draft'); return label }
    async function startEdit(s) {
      if (!canModify(s, 'edited')) return; const d = S.draft;
      if (d.edit_id === s.id) { BROWSE = null; closeModal(); render(); return }
      if (d.items.length) { if (!await ask(d.edit_id ? 'You are editing another bill. Hold it and edit this one instead?' : 'The bill on screen will be held (parked) so you can edit the saved bill.', { ok: 'Hold and edit' })) return; parkDraft() }
      const credit = s.balance_due > 0 && s.paid_at_sale === 0;
      S.draft = { ...emptyDraft(), items: s.items.map(({ returned_qty, ...l }) => ({ ...l })), customer_id: s.customer_id, discount: s.discount ? String(s.discount) : '', pay_mode: credit ? 'credit' : baseMode(s.pay_mode), received: s.balance_due > 0 && s.paid_at_sale > 0 ? String(s.paid_at_sale) : '', igst: !!s.igst, edit_id: s.id };
      BROWSE = null; closeModal(); dirty('draft'); toast(`Editing bill ${s.bill_no}. Change items, then press Save.`, 'warn'); if (!isBilling()) go('pos'); else render();
    }
    async function cancelBill(s) {
      if (!s || !canModify(s, 'cancelled')) return;
      if (!await ask(`Cancel bill ${s.bill_no} – ${money(s.total)} – ${s.customer_name}?\n\nItems go back into stock${s.balance_due > 0 ? ` and ${money(s.balance_due)} comes off ${s.customer_name}'s credit` : ''}. The bill stays in history marked CANCELLED.${s.paid_at_sale > 0 ? `\nReturn ${money(s.paid_at_sale)} to the customer if they paid.` : ''}`, { ok: 'Cancel bill', cancel: 'Keep bill', title: 'Delete bill' })) return;
      reverseSale(s, 'bill-cancel'); s.status = 'cancelled'; s.balance_due = 0; put('sales', s); audit('Bill cancelled', `${s.bill_no} ${money(s.total)}`);
      if (S.draft.edit_id === s.id) { S.draft = emptyDraft(); dirty('draft') }
      closeModal(); toast(`Bill ${s.bill_no} cancelled – stock restored`); render();
    }
    let PB = { mode: 'view', q: '', date: '' };
    function pickBill(mode) {
      PB = { mode, q: '', date: mode === 'view' ? today() : '' };
      const title = { view: 'View saved bills', edit: 'Choose a bill to edit', delete: 'Choose a bill to cancel' }[mode];
      openModal(title, `<div class="row"><label class="f" style="flex:1">Bill no. or customer<input id="pbQ" autocomplete="off"></label><label class="f">Date<input id="pbD" type="date" value="${PB.date}"></label><button class="qb sm" type="button" data-act="pbAllDates">All dates</button></div><div id="pbList" style="margin-top:8px;max-height:56vh;overflow:auto"></div>`, () => {
        const draw = () => {
          const q = PB.q.toLowerCase(); const L = billOrder().reverse().filter(x => (!q || String(x.bill_no).toLowerCase().includes(q) || (x.customer_name || '').toLowerCase().includes(q)) && (!PB.date || x.date === PB.date)).slice(0, 200); PB.list = L;
          $('#pbList').innerHTML = table(['Bill', 'Counter', 'Time', 'Customer', 'Mode', '#Net', 'Status', ''], L.map(x => `<tr><td><b>${esc(x.bill_no)}</b></td><td>${esc(x.counter_no || 1)}</td><td>${fmtDT(x.created_at)}</td><td>${esc(x.customer_name)}</td><td>${esc(x.pay_mode)}</td><td class="num">${amt(x.total)}</td><td>${statusChip(x)}</td><td>${mode === 'edit' ? `<button class="qb sm" data-act="pbEdit" data-id="${x.id}">Edit</button>` : mode === 'delete' ? `<button class="qb sm pinkb" data-act="pbDel" data-id="${x.id}">Cancel bill</button>` :
            `<button class="qb sm" data-act="pbOpen" data-id="${x.id}">Open</button> <button class="qb sm" data-act="pbEdit" data-id="${x.id}">Edit</button> <button class="qb sm" data-act="printSale" data-k="receipt" data-id="${x.id}">Print</button>`}</td></tr>`), PB.date ? 'No bills on this date. Press All dates.' : 'No bills match.')
        };
        $('#pbQ').addEventListener('input', e => { PB.q = e.target.value; draw() });
        $('#pbQ').addEventListener('keydown', e => { if (e.key === 'Enter' && PB.list && PB.list[0]) { e.preventDefault(); const x = PB.list[0]; if (mode === 'edit') startEdit(x); else if (mode === 'delete') cancelBill(x); else ACT.pbOpen({ id: x.id }) } });
        $('#pbD').addEventListener('change', e => { PB.date = e.target.value; draw() });
        PB.draw = draw; draw(); $('#pbQ').focus()
      });
    }
    function devCfg(kind) { const d = S.devices.find(x => x.kind === kind); return (d && d.config) || {} }
    function gstBreak(s) { const f = s.subtotal ? (s.subtotal - s.discount) / s.subtotal : 1; const g = {}; s.items.forEach(l => { const a = l.qty * l.rate * f; const tx = a * 100 / (100 + l.gst); g[l.gst] = g[l.gst] || { taxable: 0, tax: 0 }; g[l.gst].taxable += tx; g[l.gst].tax += a - tx }); return g }
    function inWords(n) {
      const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
      const two = x => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : ''); const three = x => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
      n = Math.abs(r2(n)); let r = Math.floor(n); const p = Math.round((n - r) * 100); let o = ''; const cr = Math.floor(r / 1e7); r %= 1e7; const lk = Math.floor(r / 1e5); r %= 1e5; const th = Math.floor(r / 1000); r %= 1000;
      if (cr) o += three(cr) + ' Crore '; if (lk) o += two(lk) + ' Lakh '; if (th) o += two(th) + ' Thousand '; if (r) o += three(r); return 'Rupees ' + (o.trim() || 'Zero') + (p ? ' and ' + two(p) + ' Paise' : '') + ' Only'
    }
    const PRINT_CSS = `.rc{font:12px/1.35 "Courier New",Courier,monospace;color:#000;background:#fff;padding:2mm;box-sizing:border-box}.rc table{width:100%;border-collapse:collapse}.rc th,.rc td{padding:0 1px;font-size:12px;text-align:left;color:#000;border:0;background:#fff}.rc .r{text-align:right}.rc-h{text-align:center}.rc-l{border-top:1px dashed #000;margin:3px 0}.rc-r{display:flex;justify-content:space-between;gap:6px}.rc-big{font-weight:700;font-size:15px;margin:3px 0}.rc-c{text-align:center;font-weight:700;font-size:14px}.rc-s{text-align:center;font-weight:700;margin-top:3px}
.inv{font:12px/1.4 Arial,Helvetica,sans-serif;color:#000;background:#fff;width:190mm;padding:2mm;position:relative;box-sizing:border-box}.inv *{color:#000}.inv .hd{display:flex;justify-content:space-between;border:1px solid #000;padding:6px 8px}.inv .st{font-size:20px;font-weight:700}.inv .ti{text-align:center;font-size:16px;font-weight:700;border:1px solid #000;border-top:0;padding:3px;letter-spacing:1px}.inv .pt{display:grid;grid-template-columns:1fr 1fr;border:1px solid #000;border-top:0}.inv .pt>div{padding:5px 8px}.inv .pt>div+div{border-left:1px solid #000}.inv table.it{width:100%;border-collapse:collapse;margin-top:-1px}.inv .it th,.inv .it td{border:1px solid #000;padding:3px 4px;font-size:11.5px;background:#fff}.inv .it th{background:#eee}.inv .r{text-align:right}.inv .c{text-align:center}.inv .tot{display:grid;grid-template-columns:1fr 260px;border:1px solid #000;border-top:0}.inv .tot>div{padding:5px 8px}.inv .tot>div+div{border-left:1px solid #000}.inv .kv{display:flex;justify-content:space-between;padding:1px 0}.inv .big{font-size:15px;font-weight:700}.inv .sg{display:flex;justify-content:space-between;border:1px solid #000;border-top:0;padding:24px 8px 6px}.inv .wm{position:absolute;top:40%;left:0;right:0;text-align:center;font-size:72px;font-weight:700;color:rgba(200,0,0,.25);transform:rotate(-20deg);pointer-events:none}`;
    function receiptHtml(s) {
      const st = S.settings; const w = devCfg('receipt_printer').paper_width || '80mm'; const t = saleTotals(s); const g = gstBreak(s);
      const ch = S.settings.last_bill && S.settings.last_bill.id === s.id ? S.settings.last_bill.change : 0;
      return `<div class="rc" style="width:${w === '58mm' ? '56mm' : '76mm'}">${s.status === 'cancelled' ? '<div class="rc-c">*** CANCELLED ***</div>' : ''}
  <div class="rc-h"><b style="font-size:15px">${esc((st.store_name || '').toUpperCase())}</b>${st.address ? '<br>' + esc(st.address) : ''}${st.phone ? '<br>Ph: ' + esc(st.phone) : ''}${st.gstin ? '<br>GSTIN: ' + esc(st.gstin) : ''}</div><div class="rc-l"></div>
  <div class="rc-r"><span>Bill No: <b>${esc(s.bill_no)}</b></span><span>${dmy(s.date)} ${timeOf(s.created_at)}</span></div>
  <div class="rc-r"><span>Counter: ${esc(s.counter_no || 1)}</span><span>User: ${esc(s.cashier || '')}</span></div>
  ${s.customer_id ? `<div>Customer: ${esc(s.customer_name)}</div>` : ''}<div class="rc-l"></div>
  <table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>${s.items.map(l => `<tr><td colspan="4">${esc(l.name)}</td></tr><tr><td>${l.mrp > l.rate ? 'MRP ' + amt(l.mrp) : ''}</td><td class="r">${fq(l.qty)}</td><td class="r">${amt(l.rate)}</td><td class="r">${amt(l.qty * l.rate)}</td></tr>`).join('')}</tbody></table><div class="rc-l"></div>
  <div class="rc-r"><span>Items ${s.items.length}  Qty ${fq(t.qty)}</span><span>${amt(t.sub)}</span></div>
  ${t.disc ? `<div class="rc-r"><span>Discount</span><span>-${amt(t.disc)}</span></div>` : ''}${t.ro ? `<div class="rc-r"><span>Round off</span><span>${amt(t.ro)}</span></div>` : ''}
  <div class="rc-r rc-big"><span>NET AMOUNT</span><span>${amt(s.total)}</span></div>
  <div class="rc-r"><span>Paid (${esc(s.pay_mode)})</span><span>${amt(s.paid_at_sale)}</span></div>${ch ? `<div class="rc-r"><span>Change</span><span>${amt(ch)}</span></div>` : ''}${s.balance_due > 0 ? `<div class="rc-r"><b>Balance due</b><b>${amt(s.balance_due)}</b></div>` : ''}
  ${t.save > 0 ? `<div class="rc-s">You saved Rs ${amt(t.save)} on MRP</div>` : ''}<div class="rc-l"></div>
  <table><thead><tr><th>GST%</th><th class="r">Taxable</th>${s.igst ? '<th class="r">IGST</th>' : '<th class="r">CGST</th><th class="r">SGST</th>'}</tr></thead><tbody>${Object.keys(g).sort((a, b) => a - b).map(k => `<tr><td>${k}%</td><td class="r">${amt(g[k].taxable)}</td>${s.igst ? `<td class="r">${amt(g[k].tax)}</td>` : `<td class="r">${amt(g[k].tax / 2)}</td><td class="r">${amt(g[k].tax / 2)}</td>`}</tr>`).join('')}</tbody></table>
  <div class="rc-l"></div><div class="rc-h">Thank you! Visit again</div></div>`;
    }
    function a4Html(s, igst) {
      const st = S.settings; const c = s.customer_id && byId('customers', s.customer_id); const f = s.subtotal ? (s.subtotal - s.discount) / s.subtotal : 1; const t = saleTotals(s); let tx = 0, tt = 0;
      const rows = s.items.map((l, i) => { const a = l.qty * l.rate * f; const tb = a * 100 / (100 + l.gst); const tax = a - tb; tx += tb; tt += tax; return `<tr><td class="c">${i + 1}</td><td>${esc(l.name)}</td><td>${esc(l.hsn || '')}</td><td class="r">${fq(l.qty)} ${esc(l.unit || '')}</td><td class="r">${amt(l.rate)}</td><td class="r">${amt(tb)}</td><td class="c">${l.gst}%</td>${igst ? `<td class="r">${amt(tax)}</td>` : `<td class="r">${amt(tax / 2)}</td><td class="r">${amt(tax / 2)}</td>`}<td class="r">${amt(a)}</td></tr>` }).join('');
      return `<div class="inv">${s.status === 'cancelled' ? '<div class="wm">CANCELLED</div>' : ''}
  <div class="hd"><div><div class="st">${esc((st.store_name || '').toUpperCase())}</div>${esc(st.address || '')}${st.phone ? '<br>Phone: ' + esc(st.phone) : ''}</div><div style="text-align:right">${st.gstin ? 'GSTIN: <b>' + esc(st.gstin) + '</b><br>' : ''}State: Tamil Nadu (33)</div></div>
  <div class="ti">TAX INVOICE${igst ? ' – IGST' : ''}</div>
  <div class="pt"><div><b>Bill to</b><br>${esc(s.customer_name)}${c && c.address ? '<br>' + esc(c.address) : ''}${c && c.phone ? '<br>Phone: ' + esc(c.phone) : ''}${c && c.gstin ? '<br>GSTIN: ' + esc(c.gstin) : ''}<br>Place of supply: ${igst ? 'Outside Tamil Nadu (inter-state)' : 'Tamil Nadu (33)'}</div>
  <div>Invoice No: <b>${esc(s.bill_no)}</b><br>Date: ${dmy(s.date)}  Time: ${timeOf(s.created_at)}<br>Counter: ${esc(s.counter_no || 1)}  User: ${esc(s.cashier || '')}<br>Payment: ${esc(s.pay_mode)}</div></div>
  <table class="it"><thead><tr><th>#</th><th>Description</th><th>HSN</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Taxable</th><th>GST</th>${igst ? '<th class="r">IGST</th>' : '<th class="r">CGST</th><th class="r">SGST</th>'}<th class="r">Amount</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="tot"><div>${inWords(s.total)}${t.save > 0 ? `<br><br>You saved ₹${amt(t.save)} on MRP.` : ''}${s.balance_due > 0 ? `<br><br><b>Balance due on this bill: ₹${amt(s.balance_due)}</b>` : ''}</div>
   <div><div class="kv"><span>Taxable value</span><span>${amt(tx)}</span></div>${igst ? `<div class="kv"><span>IGST</span><span>${amt(tt)}</span></div>` : `<div class="kv"><span>CGST</span><span>${amt(tt / 2)}</span></div><div class="kv"><span>SGST</span><span>${amt(tt / 2)}</span></div>`}
   <div class="kv"><span>Gross (incl. GST)</span><span>${amt(s.subtotal)}</span></div>${s.discount ? `<div class="kv"><span>Discount</span><span>-${amt(s.discount)}</span></div>` : ''}${s.round_off ? `<div class="kv"><span>Round off</span><span>${amt(s.round_off)}</span></div>` : ''}
   <div class="kv big"><span>Net amount</span><span>₹${amt(s.total)}</span></div><div class="kv"><span>Paid</span><span>${amt(s.paid_at_sale)}</span></div></div></div>
  <div class="sg"><span>Customer signature</span><span>For ${esc((st.store_name || '').toUpperCase())}<br><br>Authorised signatory</span></div></div>`;
    }
    let PRINTJOB = null;
    function doPrint(kind, s, opts = {}) {
      if (!s) return; const igst = kind === 'igst' || (kind === 'a4' && !!s.igst); const w = devCfg('receipt_printer').paper_width || '80mm';
      const html = kind === 'receipt' ? receiptHtml(s) : a4Html(s, igst); const page = kind === 'receipt' ? `@page{size:${w} auto;margin:2mm}` : '@page{size:A4;margin:10mm}';
      const label = kind === 'receipt' ? 'Receipt' : igst ? 'IGST tax invoice (A4)' : 'Tax invoice (A4)';
      $('#pageStyle').textContent = page; $('#printArea').innerHTML = html; PRINTJOB = { s, html, page, label }; audit('Bill printed', `${s.bill_no} ${label}`);
      openModal(`${label} – Bill ${s.bill_no}`, `<div class="pprev">${html}</div><div class="actions">${S.settings.send_sms ? `<button class="qb" data-act="smsBill" data-id="${s.id}">Send SMS / WhatsApp</button>` : ''}<button class="qb" data-act="saveFile">Save as file</button><button class="qb" data-act="close">Close</button><button class="qb green" data-act="printNow">Print now</button></div><p class="small muted">${kind === 'receipt' ? `Receipt printer paper: ${w} (change in Master › Hardware).` : 'Prints on A4 paper.'} If the print window does not open, press Save as file and open the file – it prints straight away.</p>`, () => { $('#modal').classList.toggle('wide', kind !== 'receipt'); $('#modal [data-act="printNow"]').focus() });
      if (opts.auto) setTimeout(tryPrint, 350);
    }
    function tryPrint() { if (PRINTJOB) { $('#pageStyle').textContent = PRINTJOB.page; $('#printArea').innerHTML = PRINTJOB.html } try { window.print() } catch (e) { toast('Printing is blocked here. Press Save as file, then open the file to print.', 'warn') } }
    function smsText(s) { const t = saleTotals(s); return `${S.settings.store_name}\nBill ${s.bill_no}  ${dmy(s.date)} ${timeOf(s.created_at)}\n${s.items.map(l => `${l.name} x${fq(l.qty)} = ${amt(l.qty * l.rate)}`).join('\n')}\nNet amount: Rs ${amt(s.total)}${s.balance_due > 0 ? `\nBalance due: Rs ${amt(s.balance_due)}` : ''}${t.save > 0 ? `\nYou saved Rs ${amt(t.save)}` : ''}\nThank you!` }
    function openSms(s) {
      if (!s) return; const c = s.customer_id && byId('customers', s.customer_id); const ph = String(c && c.phone || '').replace(/\D/g, '');
      openModal('Send bill ' + s.bill_no, `<label class="f">Mobile number<input id="smsPh" inputmode="tel" value="${esc(ph)}" placeholder="10-digit mobile number"></label><label class="f" style="margin-top:8px">Message<textarea id="smsTx" rows="9" style="width:100%">${esc(smsText(s))}</textarea></label>
  <div class="actions"><button class="qb" data-act="smsCopy">Copy message</button><a class="qb" id="smsSms" target="_blank" rel="noopener">Open SMS app</a><a class="qb green" id="smsWa" target="_blank" rel="noopener">Open WhatsApp</a><button class="qb" data-act="close">Close</button></div>
  <p class="small muted">Opens the message ready to send from this computer or phone. Fully automatic SMS needs an SMS gateway account, which can be connected with the backend.</p>`, () => {
        const upd = () => { const p = $('#smsPh').value.replace(/\D/g, ''); const full = p.length === 10 ? '91' + p : p; const tx = encodeURIComponent($('#smsTx').value); $('#smsWa').href = `https://wa.me/${full}?text=${tx}`; $('#smsSms').href = `sms:+${full}?body=${tx}` };
        $('#smsPh').addEventListener('input', upd); $('#smsTx').addEventListener('input', upd); upd(); $('#smsPh').focus()
      });
    }

