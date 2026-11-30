"use strict";
    /* ================= ACCOUNT MASTER ================= */
    let AM = { type: null, id: null };
    const GROUPS = [['customer', 'Customer (Sundry Debtor)'], ['supplier', 'Supplier (Sundry Creditor)'], ['expense', 'Expense'], ['income', 'Income'], ['bank', 'Bank / UPI'], ['capital', 'Capital / Owner'], ['other', 'Other']];
    function allAccounts() { return [...S.customers.map(c => ({ t: 'customer', id: c.id, code: c.code || '', name: c.name, bal: num(c.balance), grp: 'customer', phone: c.phone })), ...S.suppliers.map(s => ({ t: 'supplier', id: s.id, code: s.code || '', name: s.name, bal: -num(s.balance), grp: 'supplier', phone: s.phone })), ...S.accounts.map(a => ({ t: 'account', id: a.id, code: a.code, name: a.name, bal: num(a.balance), grp: a.grp, phone: a.phone }))] }
    function findAcc(v) { v = String(v || '').trim().toLowerCase(); if (!v) return null; const all = allAccounts(); return all.find(a => a.code.toLowerCase() === v) || all.find(a => a.name.toLowerCase() === v) || null }
    function nextAccCode(grp) { const pre = grp === 'customer' ? 'C' : grp === 'supplier' ? 'S' : 'A'; const list = grp === 'customer' ? S.customers : grp === 'supplier' ? S.suppliers : S.accounts; const n = list.map(x => parseInt(String(x.code || '').replace(/\D/g, ''), 10)).filter(isFinite); return pre + String((n.length ? Math.max(...n) : 0) + 1).padStart(3, '0') }
    function amView() {
      const rec = AM.id ? (AM.type === 'customer' ? byId('customers', AM.id) : AM.type === 'supplier' ? byId('suppliers', AM.id) : byId('accounts', AM.id)) : null;
      const grp = AM.id ? (AM.type === 'account' ? rec.grp : AM.type) : (FILTER.amGrp || 'customer');
      const x = rec || { code: nextAccCode(grp), name: '', phone: '', address: '', gstin: '', credit_limit: S.settings.default_credit_limit };
      const q = (FILTER.am || '').toLowerCase(); const fg = FILTER.amList || '';
      const list = allAccounts().filter(a => (!fg || a.grp === fg) && (!q || a.name.toLowerCase().includes(q) || a.code.toLowerCase().includes(q) || (a.phone || '').includes(q))).sort((a, b) => a.code.localeCompare(b.code));
      return `<form data-form="amaster" autocomplete="off"><div class="fgrid">
   <label for="am_grp">Group</label><select id="am_grp" name="grp" ${rec ? 'disabled' : ''} style="max-width:320px">${GROUPS.map(([k, l]) => opt(k, l, grp)).join('')}</select>
   <label for="am_code">Account Code</label><input id="am_code" name="code" required value="${esc(x.code)}" style="width:160px;font-weight:700">
   <label for="am_name">Account Name</label><input id="am_name" name="name" required value="${esc(x.name)}" style="max-width:520px;font-weight:700">
   <label for="am_ph">Phone</label><input id="am_ph" name="phone" value="${esc(x.phone || '')}" style="width:200px" inputmode="tel">
   <label for="am_ad">Address</label><input id="am_ad" name="address" value="${esc(x.address || '')}" style="max-width:520px">
   <label for="am_gst">GSTIN</label><input id="am_gst" name="gstin" value="${esc(x.gstin || '')}" style="width:220px">
   ${grp === 'customer' ? `<label for="am_cl">Credit Limit (₹)</label><input id="am_cl" name="credit_limit" type="number" min="0" value="${esc(x.credit_limit)}" style="width:160px">` : ''}
   ${rec ? `<label>Current Balance</label><span class="pk" style="width:200px">${drcr(AM.type === 'supplier' ? -num(rec.balance) : num(rec.balance))}</span>` : `<label for="am_ob">Opening Balance</label><div class="inl"><input id="am_ob" name="opening" type="number" step="0.01" min="0" value="0" style="width:160px"><select name="ob_side">${opt('Dr', 'Dr', grp === 'supplier' ? 'Cr' : 'Dr')}${opt('Cr', 'Cr', grp === 'supplier' ? 'Cr' : 'Dr')}</select><span class="small muted">Dr = they owe you, Cr = you owe them</span></div>`}
  </div>
  <div class="fbtns">${qb('amNew', u('New'))}${qb('', u('Edit'), { dis: 1, title: 'Click Edit in the list below' })}<button class="qb"><u>S</u>ave</button>${qb('amNew', 'C<u>l</u>ear')}${qb('exitWin', u('Close'))}${rec ? qb('ledger', 'Ledger', { data: `data-type="${AM.type}" data-id="${rec.id}"` }) : ''}</div></form>
  <div class="row" style="margin:12px 0 8px"><label class="f" style="flex:1">Search code, name or phone<input data-filter="am" data-rerender="1" value="${esc(FILTER.am || '')}"></label><label class="f">Group<select data-filter="amList" data-rerender="1"><option value="">All groups</option>${GROUPS.map(([k, l]) => opt(k, l, fg)).join('')}</select></label></div>
  ${table(['Code', 'Account name', 'Group', 'Phone', '#Balance', ''], list.map(a => `<tr><td><b>${esc(a.code)}</b></td><td>${esc(a.name)}</td><td>${esc((GROUPS.find(g => g[0] === a.grp) || ['', a.grp])[1])}</td><td>${esc(a.phone || '')}</td><td class="num">${drcr(a.bal)}</td><td><button class="btn ghost sm" data-act="amEdit" data-type="${a.t}" data-id="${a.id}">Edit</button><button class="btn ghost sm" data-act="ledger" data-type="${a.t}" data-id="${a.id}">Ledger</button></td></tr>`), 'No accounts yet. Customers, suppliers and expense heads all live here.')}`;
    }
    function amAfter() { const g = $('#am_grp'); if (g) g.addEventListener('change', () => { FILTER.amGrp = g.value; render() }); if (!NEXT_FOCUS) $('#am_name')?.focus() }
    const DEFAULT_HEADS = [['Rent', 'expense'], ['Electricity (EB)', 'expense'], ['Salary', 'expense'], ['Transport', 'expense'], ['Tea & Snacks', 'expense'], ['Repairs', 'expense'], ['Packing Material', 'expense'], ['Bank Charges', 'expense'], ['Other Income', 'income'], ['Bank Account', 'bank'], ['Owner Capital', 'capital']];


    /* ================= RECEIPTS / PAYMENTS ================= */
    const VCH = {}; const VPAY = ['Cash', 'Bank', 'GPay', 'PhonePe', 'Paytm', 'Card', 'Cheque'];
    function vch(kind) { if (!VCH[kind]) VCH[kind] = { date: today(), pay_type: 'Cash', rows: [], focus: 0 }; return VCH[kind] }
    function vchView(kind) {
      const st = vch(kind); const isR = kind === 'receipts'; const n = Math.max(14, st.rows.length + 1);
      const vno = isR ? S.settings.next_receipt : S.settings.next_payment;
      const fr = st.rows[st.focus]; const facc = fr && findAcc(fr.accode);
      const total = st.rows.reduce((a, r) => a + num(r.amount), 0);
      let rows = ''; for (let i = 0; i < n; i++) {
        const r = st.rows[i] || {}; const a = findAcc(r.accode);
        rows += `<tr data-vr="${i}"><td class="sn">${i + 1}</td><td><input class="vin" data-f="accode" data-i="${i}" list="acclist" value="${esc(r.accode || '')}" aria-label="Account code row ${i + 1}"></td><td class="pt">${a ? esc(a.name) : ''}</td><td class="pt" style="min-width:60px">${a ? (isR ? 'Cr' : 'Dr') : ''}</td><td><input class="vin" data-f="amount" data-i="${i}" type="number" step="0.01" min="0" value="${esc(r.amount || '')}" style="text-align:right" aria-label="Amount row ${i + 1}"></td><td><input class="vin" data-f="cheque" data-i="${i}" value="${esc(r.cheque || '')}" aria-label="Cheque number row ${i + 1}"></td><td><input class="vin" data-f="narr" data-i="${i}" value="${esc(r.narr || '')}" aria-label="Narration row ${i + 1}"></td></tr>`
      }
      return `<div class="bh" style="gap:8px 20px">
   <div class="bf"><span class="lbl">VOCH CODE</span><span class="pk" style="background:#fff;min-width:110px">${vno}</span></div>
   <div class="bf"><label class="lbl" for="vDate">DATE</label><input id="vDate" type="date" value="${esc(st.date)}" style="font-weight:700;font-size:16px"></div>
   <div class="bf"><span class="lbl">Current Balance</span><output id="vBal" class="pk" style="background:#e3e7ec;border-color:#bbb;min-width:170px">${facc ? drcr(facc.bal) : ''}</output></div>
  </div>
  <div class="bh"><div class="bf grow"><label class="lbl" for="vPay">PAY TYPE</label><select id="vPay" style="flex:1;max-width:420px;font-weight:700">${VPAY.map(p => opt(p, p, st.pay_type)).join('')}</select></div><span class="lbl">${isR ? 'Dr' : 'Cr'}</span><span class="small muted">${isR ? 'Money received from customers or other income' : 'Money paid to suppliers, expenses or refunds'}</span></div>
  <datalist id="acclist">${allAccounts().map(a => `<option value="${esc(a.code)}">${esc(a.name)} – ${esc(a.grp)}</option>`).join('')}</datalist>
  <div class="vgwrap"><table class="vg"><thead><tr><th>SNO</th><th style="width:150px">ACCODE.</th><th>PARTICULARS</th><th>TYPE</th><th style="width:150px">AMOUNT</th><th style="width:150px">CHEQUE NO</th><th>NARRATION</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="row" style="justify-content:center;margin:8px 0"><span class="lbl">TOTAL AMOUNT</span><output id="vTot" class="pk" style="background:#eef0b5;border-color:#bbb;min-width:170px;justify-content:flex-end">${amt(total)}</output></div>
  <div class="row" style="justify-content:center;background:#f6f6b0;padding:8px;gap:6px">${qb('vNew', u('Add'), { cls: 'yel' })}${qb('', u('Edit'), { cls: 'yel', dis: 1 })}${qb('', u('Delete'), { cls: 'yel', dis: 1 })}${qb('vSave', u('Save'), { cls: 'yel', data: `data-k="${kind}"` })}${qb('vNew', u('Clear'), { cls: 'yel' })}${qb('exitWin', u('Close'), { cls: 'yel' })}${qb('vRemove', u('Remove'), { cls: 'yel' })}${qb('', u('Print'), { cls: 'yel', dis: 1, title: 'Printing comes in a later phase' })}<label class="chk" style="background:var(--vBtn);color:#d01515;padding:4px 10px"><input type="checkbox" checked disabled> Save &amp; Print</label></div>
  <p class="small muted">Account codes: customers C001…, suppliers S001…, expense and other heads A001…. Add heads in Account Master. Press Enter to move to the next box.</p>
  ${recentVouchers(kind)}`;
    }
    function recentVouchers(kind) { const k = kind === 'receipts' ? 'receipt' : 'payment'; const l = S.vouchers.filter(v => v.kind === k).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8); if (!l.length) return ''; return `<h3 style="margin:12px 0 6px;font-size:15px">Recent ${kind}</h3>` + table(['Voch', 'Date', 'Pay type', 'Accounts', '#Total'], l.map(v => `<tr><td>${v.voucher_no}</td><td>${fmtD(v.date)}</td><td>${esc(v.pay_type)}</td><td class="wrap">${v.lines.map(x => esc(x.particulars) + ' ' + amt(x.amount)).join(', ')}</td><td class="num">${amt(v.total)}</td></tr>`), '') }
    function vchAfter() {
      const kind = TAB; const st = vch(kind);
      $('#vDate').addEventListener('change', e => st.date = e.target.value);
      $('#vPay').addEventListener('change', e => st.pay_type = e.target.value);
      const ins = [...document.querySelectorAll('.vin')];
      ins.forEach((el, k) => {
        el.addEventListener('focus', () => { st.focus = +el.dataset.i; const r = st.rows[st.focus]; const a = r && findAcc(r.accode); $('#vBal').value = a ? drcr(a.bal) : '' });
        el.addEventListener('input', () => {
          const i = +el.dataset.i; st.rows[i] = st.rows[i] || {}; st.rows[i][el.dataset.f] = el.value;
          if (el.dataset.f === 'amount') $('#vTot').value = amt(st.rows.reduce((a, r) => a + num(r && r.amount), 0));
          if (el.dataset.f === 'accode') { const a = findAcc(el.value); const tr = el.closest('tr'); tr.children[2].textContent = a ? a.name : ''; tr.children[3].textContent = a ? (kind === 'receipts' ? 'Cr' : 'Dr') : ''; $('#vBal').value = a ? drcr(a.bal) : '' }
        });
        el.addEventListener('keydown', e => {
          if (e.key === 'Enter') {
            e.preventDefault(); if (el.dataset.f === 'accode' && el.value && !findAcc(el.value)) { toast(`No account with code "${el.value}"`, 'bad'); return }
            if (el.dataset.f === 'narr' && +el.dataset.i >= st.rows.length - 1 && +el.dataset.i >= 13) { st.rows.push({}); NEXT_FOCUS = `.vin[data-f="accode"][data-i="${+el.dataset.i + 1}"]`; render(); return }
            const nx = ins[k + 1]; if (nx) nx.focus()
          }
        });
      });
      for (let i = st.rows.length - 1; i >= 0; i--)if (!st.rows[i]) st.rows[i] = {};
      if (!NEXT_FOCUS) { const f = document.querySelector(`.vin[data-f="accode"][data-i="${st.focus || 0}"]`); if (f) f.focus() }
    }
    function saveVoucher(kind) {
      const st = vch(kind); const isR = kind === 'receipts'; const lines = [];
      for (let i = 0; i < st.rows.length; i++) {
        const r = st.rows[i]; if (!r || (!String(r.accode || '').trim() && !num(r.amount))) continue; const a = findAcc(r.accode);
        if (!a) { toast(`Row ${i + 1}: enter a valid account code`, 'bad'); return } const v = r2(r.amount); if (!(v > 0)) { toast(`Row ${i + 1}: enter an amount`, 'bad'); return }
        lines.push({ accode: a.code, account_type: a.t, account_id: a.id, particulars: a.name, type: isR ? 'Cr' : 'Dr', amount: v, cheque_no: r.cheque || '', narration: r.narr || '' })
      }
      if (!lines.length) { toast('Enter at least one account and amount', 'bad'); return }
      const vno = isR ? S.settings.next_receipt++ : S.settings.next_payment++; const ref = (isR ? 'R' : 'P') + vno; const mode = st.pay_type.toLowerCase();
      for (const l of lines) {
        if (l.account_type === 'customer') { const c = byId('customers', l.account_id); if (isR) { c.balance = r2(num(c.balance) - l.amount); ledger('customer', c.id, 'payment', ref, 0, l.amount, mode, l.narration); allocate(c.id, l.amount) } else { c.balance = r2(num(c.balance) + l.amount); ledger('customer', c.id, 'refund', ref, l.amount, 0, mode, l.narration) } put('customers', c) }
        else if (l.account_type === 'supplier') { const s = byId('suppliers', l.account_id); if (isR) { s.balance = r2(num(s.balance) + l.amount); ledger('supplier', s.id, 'receipt', ref, 0, l.amount, mode, l.narration) } else { s.balance = r2(num(s.balance) - l.amount); ledger('supplier', s.id, 'payment', ref, l.amount, 0, mode, l.narration) } put('suppliers', s) }
        else { const a = byId('accounts', l.account_id); if (isR) { a.balance = r2(num(a.balance) - l.amount); ledger('account', a.id, 'receipt', ref, 0, l.amount, mode, l.narration) } else { a.balance = r2(num(a.balance) + l.amount); ledger('account', a.id, 'payment', ref, l.amount, 0, mode, l.narration); if (a.grp === 'expense') put('expenses', { id: uid(), date: st.date, category: a.name, amount: l.amount, mode, note: (l.narration + ' ' + ref).trim() }) } put('accounts', a) }
      }
      const total = r2(lines.reduce((x, l) => x + l.amount, 0));
      put('vouchers', { id: uid(), voucher_no: vno, kind: isR ? 'receipt' : 'payment', date: st.date, pay_type: st.pay_type, lines, total, user_name: S.settings.cashier || '' });
      dirty('settings'); audit(isR ? 'Receipt saved' : 'Payment saved', `${ref} ${money(total)}`);
      VCH[kind] = { date: today(), pay_type: st.pay_type, rows: [], focus: 0 }; toast(`${isR ? 'Receipt' : 'Payment'} voucher ${vno} saved – ${money(total)}`); render();
    }

    /* ================= CASH SETTLEMENT ================= */
    const DEN = [2000, 500, 200, 100, 50, 20, 10, 5]; let CS = { date: today(), user: '', den: {}, opening: '' };
    function settleSummary(date, user) {
      const ss = liveSales().filter(s => s.date === date && (!user || s.cashier === user)); const m = { cash: 0, card: 0, coupon: 0, cheque: 0, credit: 0, gpay: 0, paytm: 0, phonepe: 0, loyalty: 0, discount: 0 };
      ss.forEach(s => { const b = baseMode(s.pay_mode); if (b !== 'credit' && m[b] != null) m[b] += s.paid_at_sale; m.credit += s.total - s.paid_at_sale; m.discount += num(s.discount) });
      const collected = ss.reduce((a, s) => a + s.paid_at_sale, 0); const cb = cashBook(date);
      const cashSales = cb.ins.filter(r => r[0] === 'Cash sales').reduce((a, r) => a + r[1], 0);
      return { ...m, total: r2(collected), noncash: r2(collected - m.cash), cashOut: r2(cb.tout), cashIn: r2(cb.tin - cashSales), bills: ss.length };
    }
    function csView() {
      const sm = settleSummary(CS.date, CS.user); const emps = S.employees.filter(e => e.active !== false);
      return `<div class="row" style="gap:28px;align-items:flex-start;flex-wrap:wrap">
  <div>
   <div class="bh"><div class="bf"><label class="lbl" for="csDate">Settlement Date</label><input id="csDate" type="date" value="${esc(CS.date)}" style="font-size:17px"></div>
   <div class="bf"><label class="lbl" for="csUser">User</label><select id="csUser" style="background:#e6f07a;min-width:180px;color:#111">${opt('', 'All users', CS.user)}${emps.map(e => opt(e.name, e.name, CS.user)).join('')}</select></div></div>
   <table class="cs"><thead><tr><th>Denomination</th><th>Nos.</th><th>Total</th></tr></thead><tbody>
    ${DEN.map(d => `<tr><td style="text-align:right">${d} X</td><td><input class="den" data-d="${d}" type="number" min="0" step="1" value="${esc(CS.den[d] || '')}" aria-label="Number of ${d} rupee notes"></td><td style="text-align:right" id="dt${d}">${amt(d * num(CS.den[d]))}</td></tr>`).join('')}
    <tr><td style="text-align:right">Coins X</td><td><input class="den" data-d="coins" type="number" min="0" step="0.5" value="${esc(CS.den.coins || '')}" aria-label="Coins total in rupees"></td><td style="text-align:right" id="dtcoins">${amt(num(CS.den.coins))}</td></tr>
    <tr><td style="color:#c4161c;font-size:22px;background:#c9ced6">Grand Total</td><td style="background:#c9ced6"></td><td id="csGrand" style="text-align:right;color:#c4161c;background:#c9ced6">0.00</td></tr>
    <tr><td>Expense / Cash Paid Out</td><td colspan="2" style="text-align:right" id="csOut">${amt(sm.cashOut)}</td></tr>
    <tr><td>Cash Receipts (credit collected)</td><td colspan="2" style="text-align:right" id="csIn">${amt(sm.cashIn)}</td></tr>
    <tr><td>Total Card / UPI Sales</td><td colspan="2" style="text-align:right">${amt(sm.noncash)}</td></tr>
    <tr><td>Opening Balance</td><td colspan="2"><input id="csOpen" type="number" step="0.01" min="0" value="${esc(CS.opening)}" style="width:100%" aria-label="Opening cash balance"></td></tr>
    <tr><td>Total Amount</td><td colspan="2" style="text-align:right" id="csTA"></td></tr>
    <tr><td>Total Sales</td><td colspan="2" style="text-align:right;color:#c4161c">${amt(sm.total)}</td></tr>
    <tr><td>Difference</td><td colspan="2" style="text-align:right;color:#c4161c" id="csDiff"></td></tr>
   </tbody></table>
   <div class="row" style="justify-content:center;margin-top:10px">${qb('csSave', u('Save'))}${qb('', u('Print'), { dis: 1, title: 'Printing comes in a later phase' })}${qb('exitWin', u('Cancel'))}</div>
  </div>
  <div style="min-width:330px">
   <div style="margin:10px 0 18px"><span class="counter">COUNTER NO</span> <span class="pk" style="background:#fff;color:#c4161c;font-size:24px">${esc(S.settings.counter_no)}</span></div>
   <div class="tsum" style="margin-bottom:12px">TOTAL SUMMARY</div>
   <div class="csum">${[['CASH', sm.cash], ['CARD', sm.card], ['COUPON', sm.coupon], ['CHEQUE', sm.cheque], ['CREDIT', sm.credit], ['GPAY', sm.gpay], ['PAYTM', sm.paytm], ['PHONEPE', sm.phonepe], ['LOYALITY', sm.loyalty], ['DISCOUNT', sm.discount]].map(([k, v]) => `<span${k === 'DISCOUNT' ? ' style="color:#c4161c"' : ''}>${k}</span><output>${v ? amt(v) : ''}</output>`).join('')}<span>TOTAL</span><output>${amt(sm.total + sm.credit)}</output></div>
   <p class="small muted" style="max-width:330px">${sm.bills} bills. Total Sales counts money received at the counter; credit is shown separately. Difference should be 0.00 when the drawer matches.</p>
  </div></div>`;
    }
    function csAfter() {
      const sm = settleSummary(CS.date, CS.user);
      const recalc = () => {
        let g = 0; DEN.forEach(d => { const v = d * num(CS.den[d]); g += v; $('#dt' + d).textContent = amt(v) }); g += num(CS.den.coins); $('#dtcoins').textContent = amt(num(CS.den.coins)); $('#csGrand').textContent = amt(g);
        const ta = g + sm.cashOut + sm.noncash - num(CS.opening) - sm.cashIn; $('#csTA').textContent = amt(ta); $('#csDiff').textContent = amt(ta - sm.total); CS.calc = { grand: r2(g), ta: r2(ta), diff: r2(ta - sm.total), sm }
      };
      document.querySelectorAll('.den').forEach((el, k, all) => { el.addEventListener('input', () => { CS.den[el.dataset.d] = el.value; recalc() }); el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); (all[k + 1] || $('#csOpen')).focus() } }) });
      $('#csOpen').addEventListener('input', e => { CS.opening = e.target.value; recalc() });
      $('#csDate').addEventListener('change', e => { CS.date = e.target.value; render() });
      $('#csUser').addEventListener('change', e => { CS.user = e.target.value; render() });
      recalc(); if (!NEXT_FOCUS) document.querySelector('.den')?.focus();
    }

