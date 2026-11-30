"use strict";
    /* ================= PURCHASE ENTRY ================= */
    let PUR = null; const newPur = () => ({ ptype: 'cash', supplier_id: '', inv_no: '', date: today(), tax_mode: 'exclude', disc_pct: '', packing: '', received: '', pay_mode: 'cash', lines: [] });
    function purLine(l, taxMode) {
      const gross = l.qty * l.cost; const disAmt = gross * num(l.dis) / 100; const net = gross - disAmt; let gstAmt, cessAmt, amount;
      if (taxMode === 'include') { const base = net / (1 + (num(l.gst) + num(l.cess)) / 100); gstAmt = base * num(l.gst) / 100; cessAmt = base * num(l.cess) / 100; amount = net } else { gstAmt = net * num(l.gst) / 100; cessAmt = net * num(l.cess) / 100; amount = net + gstAmt + cessAmt }
      return { disAmt: r2(disAmt), net: r2(net), gstAmt: r2(gstAmt), cessAmt: r2(cessAmt), amount: r2(amount) }
    }
    function purTotals(P) { let sub = 0, dis = 0, gst = 0, cess = 0, lines = 0; P.lines.forEach(l => { const c = purLine(l, P.tax_mode); dis += c.disAmt; gst += c.gstAmt; cess += c.cessAmt; lines += c.amount; sub += c.net }); const billDisc = r2(lines * num(P.disc_pct) / 100); const net = r2(lines - billDisc + num(P.packing)); return { sub: r2(sub), dis: r2(dis), gst: r2(gst + cess), billDisc, net } }
    function purView() {
      const P = PUR || (PUR = newPur()); const T = purTotals(P); const sup = byId('suppliers', P.supplier_id);
      const recv = P.received === '' ? (P.ptype === 'cash' ? T.net : 0) : num(P.received);
      const heads = ['SNo.', 'Item Code', 'Description', 'Qty', 'MRP', 'SRate', 'P.Rate', 'Dis%', 'DisAmt', 'GST%', 'GST Amt', 'Cess%', 'Cess Amt', 'Batch', 'Expiry', 'HSNCode', 'Amount', ''];
      const rows = P.lines.map((l, i) => { const c = purLine(l, P.tax_mode); return `<tr><td class="c">${i + 1}</td><td>${esc(l.code)}</td><td class="desc">${esc(l.name)}</td><td class="num">${fq(l.qty)}</td><td class="num">${l.mrp != null ? amt(l.mrp) : ''}</td><td class="num">${l.price != null ? amt(l.price) : ''}</td><td class="num">${amt(l.cost)}</td><td class="num">${num(l.dis) || ''}</td><td class="num">${amt(c.disAmt)}</td><td class="num">${l.gst}</td><td class="num">${amt(c.gstAmt)}</td><td class="num">${num(l.cess) || ''}</td><td class="num">${amt(c.cessAmt)}</td><td>${esc(l.batch_no || '')}</td><td>${l.expiry ? fmtD(l.expiry) : ''}</td><td>${esc(l.hsn || '')}</td><td class="num"><b>${amt(c.amount)}</b></td><td><button class="rmx" data-act="rmPurLine" data-i="${i}" aria-label="Remove line">✕</button></td></tr>` });
      return `<div class="bh" style="gap:8px 12px">
   <div class="bf"><span class="lbl">Bill Id</span><span class="pk" style="background:#f2f23a;border-color:#9a9a20">${S.purchases.length + 1}</span></div>
   <div class="bf"><label class="lbl" for="pDate">Date</label><input id="pDate" type="date" data-p="date" value="${esc(P.date)}"></div>
   <div class="bf"><label class="lbl" for="pInv">Bill No</label><input id="pInv" data-p="inv_no" value="${esc(P.inv_no)}" style="width:140px" placeholder="Supplier bill no."></div>
   <div class="bf"><label class="lbl" for="pType">PType</label><select id="pType" data-p="ptype" data-rr="1">${opt('cash', 'Cash Purchase', P.ptype)}${opt('credit', 'Credit Purchase', P.ptype)}</select></div>
   <div class="bf"><label class="lbl" for="pParty">Party</label><select id="pParty" data-p="supplier_id" data-rr="1" style="min-width:220px">${opt('', 'Cash Account', P.supplier_id)}${S.suppliers.map(s => opt(s.id, s.name, P.supplier_id)).join('')}</select></div>
   <div class="bf"><span class="lbl">User</span><span class="pk" style="background:#f2f23a;border-color:#9a9a20">${esc((S.settings.cashier || '').toUpperCase())}</span></div>
   <div class="bf"><span class="lbl">Cno</span><span class="pk" style="background:#fff">${esc(S.settings.counter_no)}</span></div>
  </div>
  <div class="bh2">
   <div class="btnbar">${qb('purNew', u('New'))}${qb('', u('Edit'), { dis: 1 })}${qb('', u('Delete'), { dis: 1 })}${qb('savePurchase', u('Save'))}${qb('goTab', u('View'), { data: 'data-t="purchases"' })}${qb('purNew', u('Clear'))}${qb('exitWin', 'E<u>X</u>it')}${qb('', 'Label Print', { dis: 1, title: 'Sticker printing comes in a later phase' })}</div>
   <div class="bf"><span class="lbl">Amt</span><span class="pk" style="background:#fff;color:var(--red);min-width:120px;justify-content:flex-end">${amt(T.net)}</span></div>
   <div class="bf"><label class="lbl" for="pTax">Tax</label><select id="pTax" data-p="tax_mode" data-rr="1">${opt('exclude', 'Exclude', P.tax_mode)}${opt('include', 'Include', P.tax_mode)}</select></div>
   <button type="button" class="btn ghost" data-act="quickSupplier" style="color:#1f2fd8;font-weight:700">Press F1 Create Supplier</button>
   ${qb('prevPurchase', 'Before Bill', { cls: 'pinkb' })}${qb('goTab', 'Next Bill', { cls: 'org', data: 'data-t="purchases"' })}
   <div class="bf"><span class="lbl">Stock</span><output id="plStock" class="pk" style="background:#f2f23a;border-color:#9a9a20;min-width:90px"></output></div>
  </div>
  <div class="pentry">
   <label>PCode<input id="plCode" placeholder="Code / barcode"></label>
   <label class="wide2">Product Name<input id="plName" list="plNames" autocomplete="off"><datalist id="plNames">${S.products.map(p => `<option value="${esc(p.name)} [${esc(p.code)}]">`).join('')}</datalist></label>
   <label>HSN Code<input id="plHsn"></label><label>Units<output id="plUnit" style="padding:5px;display:block;background:var(--purField);border:1px solid #9aa03a;min-height:30px"></output></label>
   <label>Qty<input id="plQty" type="number" step="any" min="0"></label><label>MRP<input id="plMrp" type="number" step="0.01" min="0"></label>
   <label>Sales Rate<input id="plPrice" type="number" step="0.01" min="0"></label><label>Cost Rate<input id="plCost" type="number" step="0.01" min="0"></label>
   <label>Dis%<input id="plDis" type="number" step="0.01" min="0"></label><label>GST%<select id="plGst">${GSTS.map(g => opt(g, g, 5)).join('')}</select></label>
   <label>Cess%<input id="plCess" type="number" step="0.01" min="0"></label><label>Batch No<input id="plBatch"></label><label>Exp Date<input id="plExp" type="date"></label>
   <label>Amount<output id="plAmt" style="padding:5px;display:block;background:#fff;border:1px solid #9aa03a;min-height:30px;text-align:right;font-weight:700">0.00</output></label>
   <label>&nbsp;<button type="button" class="qb" data-act="addPurLine">Add</button></label>
  </div>
  <div class="qgrid"><table class="qg"><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${heads.length}" class="desc" style="background:transparent;border:0;color:#555">Enter the supplier invoice items above. Press Enter to move between boxes.</td></tr>`}</tbody></table></div>
  <div class="pfoot">
   <div class="panel" style="background:#f6fbcf;margin:0;color:#111">
     <div class="row"><label class="f" style="color:#111">Curr Bal.<output class="pk" style="background:#fff;color:var(--red);min-width:130px;justify-content:flex-end">${sup ? amt(sup.balance) : '0.00'}</output></label>
     <label class="f" style="color:#111">Paid by<select data-p="pay_mode">${['cash', 'upi', 'bank', 'cheque'].map(m => opt(m, m === 'upi' ? 'UPI' : m[0].toUpperCase() + m.slice(1), P.pay_mode)).join('')}</select></label>
     <label class="f" style="color:#111">Discount %<input data-p="disc_pct" data-rr="1" type="number" step="0.01" min="0" value="${esc(P.disc_pct)}" style="width:90px"></label>
     <label class="f" style="color:#111">Packing Charge ₹<input data-p="packing" data-rr="1" type="number" step="0.01" min="0" value="${esc(P.packing)}" style="width:110px"></label></div>
     <div class="kv" style="margin-top:8px"><span>Sub Total (after item discount, before tax)</span><b>${amt(T.sub)}</b></div>
     <div class="kv"><span>Item discount</span><b>${amt(T.dis)}</b></div><div class="kv"><span>GST + Cess</span><b style="color:var(--magenta)">${amt(T.gst)}</b></div><div class="kv"><span>Bill discount</span><b>${amt(T.billDisc)}</b></div>
   </div>
   <div>
     <div class="rr"><b>Received</b><input data-p="received" data-rr="1" type="number" step="0.01" min="0" value="${esc(P.received)}" placeholder="${amt(P.ptype === 'cash' ? T.net : 0)}" aria-label="Amount paid now"></div>
     <div class="rr"><b>Balance</b><output class="blue">${amt(T.net - recv)}</output></div>
     <div class="rr"><b>Net Amt</b><output class="red">${amt(T.net)}</output></div>
     <p class="small" style="color:#333">Saving adds stock, updates cost, MRP and sales rate, records batches and expiry, and adds any unpaid amount to the supplier's balance.</p>
   </div>
  </div>
  <div class="bstatus" style="background:transparent">Press (F1-Create Supplier) (Enter-Next box) (F5-Save Bill)</div>`;
    }
    function purAfter() {
      document.querySelectorAll('[data-p]').forEach(el => { el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { PUR[el.dataset.p] = el.value; if (el.dataset.rr && el.tagName === 'SELECT') render() }); if (el.dataset.rr && el.tagName === 'INPUT') el.addEventListener('change', () => { NEXT_FOCUS = null; render() }) });
      const g = id => document.getElementById(id); const c = g('plCode'); if (!c) return;
      const calc = () => { const l = { qty: num(g('plQty').value), cost: num(g('plCost').value), dis: g('plDis').value, gst: g('plGst').value, cess: g('plCess').value }; g('plAmt').value = amt(purLine(l, PUR.tax_mode).amount) };
      const setP = p => { if (!p) { g('plStock').value = ''; return } c.value = p.code; g('plName').value = `${p.name} [${p.code}]`; g('plHsn').value = p.hsn || ''; g('plUnit').value = p.unit; g('plMrp').value = p.mrp || ''; g('plPrice').value = p.price || ''; if (!g('plCost').value) g('plCost').value = p.cost || ''; g('plGst').value = String(num(p.gst)); g('plStock').value = fq(p.stock); calc() };
      c.addEventListener('change', () => setP(findByCode(c.value)));
      g('plName').addEventListener('change', () => { const m = g('plName').value.match(/\[([^\]]+)\]$/); setP(m ? findByCode(m[1]) : null) });
      ['plQty', 'plCost', 'plDis', 'plGst', 'plCess'].forEach(i => g(i).addEventListener('input', calc));
      const order = ['plCode', 'plName', 'plHsn', 'plQty', 'plMrp', 'plPrice', 'plCost', 'plDis', 'plGst', 'plCess', 'plBatch', 'plExp'];
      order.forEach((id, k) => g(id).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (id === 'plCode') setP(findByCode(c.value)); if (k === order.length - 1) ACT.addPurLine(); else g(order[k + 1]).focus() } }));
      if (!NEXT_FOCUS) c.focus();
    }

