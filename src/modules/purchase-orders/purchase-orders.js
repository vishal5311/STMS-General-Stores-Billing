"use strict";
    /* ================= PURCHASE ORDER MANAGEMENT ================= */
    let PO_MODE = 'list', PO_ED = null;
    const nextPoNo = () => {
      let n = num(S.settings.next_po) || 1;
      (S.purchase_orders || []).forEach(p => { const m = String(p.po_no || '').match(/(\d+)$/); if (m && +m[1] >= n) n = +m[1] + 1 });
      return 'PO-' + String(n).padStart(4, '0');
    };
    const newPO = () => ({ id: null, po_no: nextPoNo(), date: today(), expected_date: ymd(new Date(new Date(today() + 'T00:00:00').getTime() + 3 * 864e5)), supplier_id: '', notes: '', lines: [] });
    const poTotals = po => (po.lines || []).reduce((a, l) => { const ord = num(l.ordered_qty), rec = num(l.received_qty), sub = ord * num(l.cost), gst = sub * num(l.gst) / 100; a.ord += ord; a.rec += rec; a.tot += sub + gst; return a }, { ord: 0, rec: 0, tot: 0 });
    const poStatusChip = st => st === 'received' ? '<span class="chip ok">Received</span>' : st === 'partial' ? '<span class="chip warn">Partial</span>' : st === 'sent' ? '<span class="chip">Sent</span>' : st === 'cancelled' ? '<span class="chip bad">Cancelled</span>' : '<span class="chip">Draft</span>';

    function poEditView() {
      const P = PO_ED || (PO_ED = newPO());
      const T = poTotals(P);
      return `<div class="panel">
        <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:10px">
          <div class="row" style="gap:8px"><button class="btn quiet sm" type="button" data-act="poBack">← Back to PO List</button><b>${P.id ? 'Edit ' + esc(P.po_no) : 'New Purchase Order'}</b></div>
          <div class="row" style="gap:6px"><button class="btn quiet sm" type="button" data-act="poAutoFill">Auto-Fill Low Stock</button><button class="btn sm" type="button" data-act="poSave" data-send="0">Save Draft</button><button class="btn sm" type="button" data-act="poSave" data-send="1">Save &amp; Send</button></div>
        </div>
        <div class="formgrid">
          <label class="f">PO Number<input data-po="po_no" value="${esc(P.po_no)}"></label>
          <label class="f">PO Date<input data-po="date" type="date" value="${esc(P.date)}"></label>
          <label class="f">Expected Delivery<input data-po="expected_date" type="date" value="${esc(P.expected_date)}"></label>
          <label class="f">Supplier<select data-po="supplier_id">${opt('', '-- Choose Supplier --', P.supplier_id)}${S.suppliers.map(s => opt(s.id, s.name, P.supplier_id)).join('')}</select></label>
          <label class="f wide">Notes<input data-po="notes" value="${esc(P.notes || '')}" placeholder="Delivery instructions or remarks"></label>
        </div>
      </div>
      <div class="panel">
        <div class="formgrid" style="align-items:end">
          <label class="f">Product Code<input id="poCode" placeholder="Code / barcode"></label>
          <label class="f wide">Product Name<input id="poName" list="poNames" autocomplete="off"><datalist id="poNames">${S.products.filter(p => p.active !== false).map(p => `<option value="${esc(p.name)} [${esc(p.code)}]">`).join('')}</datalist></label>
          <label class="f">Order Qty<input id="poQty" type="number" step="any" min="0"></label>
          <label class="f">Est. Cost<input id="poCost" type="number" step="0.01" min="0"></label>
          <label class="f">GST %<select id="poGst">${GSTS.map(g => opt(g, g, 5)).join('')}</select></label>
          <div class="f"><button class="btn" type="button" data-act="poAddLine">+ Add Line</button></div>
        </div>
      </div>
      ${table(['Code', 'Product', '#Ordered', '#Cost', '#GST%', '#Est. Amount', ''], P.lines.map((l, i) => `<tr>
        <td>${esc(l.code)}</td><td>${esc(l.name)}</td>
        <td class="num"><input class="po-lq" data-i="${i}" type="number" step="any" min="0" value="${esc(l.ordered_qty)}" style="width:76px;text-align:right"></td>
        <td class="num"><input class="po-lc" data-i="${i}" type="number" step="0.01" min="0" value="${esc(l.cost)}" style="width:82px;text-align:right"></td>
        <td class="num">${num(l.gst)}%</td><td class="num"><b>${money(num(l.ordered_qty) * num(l.cost) * (1 + num(l.gst) / 100))}</b></td>
        <td><button type="button" class="rmx" data-act="poRmLine" data-i="${i}">✕</button></td>
      </tr>`), 'No items in this purchase order yet. Add items above or click Auto-Fill Low Stock.')}
      <div class="row" style="justify-content:flex-end;margin-top:8px"><b>Total Ordered Qty: ${fq(T.ord)} &nbsp;|&nbsp; Estimated Total: ${money(T.tot)}</b></div>`;
    }

    V.po = () => {
      if (PO_MODE === 'edit') return poEditView();
      const st = FILTER.poStatus || '';
      const list = [...(S.purchase_orders || [])].filter(po => !st || po.status === st).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
      return `<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap">
        <div class="row" style="gap:8px"><button class="btn" type="button" data-act="poNew">+ New Purchase Order</button><button class="btn quiet" type="button" data-act="fcMakePOs">Auto-Generate from Low Stock</button></div>
        <label class="f">Status<select data-filter="poStatus" data-rerender="1">${opt('', 'All statuses', st)}${['draft', 'sent', 'partial', 'received', 'cancelled'].map(x => opt(x, x[0].toUpperCase() + x.slice(1), st)).join('')}</select></label>
      </div>
      ${table(['PO No', 'Date', 'Expected', 'Supplier', '#Ordered', '#Received', '#Pending', '#Est. Total', 'Status', ''], list.map(po => {
        const T = poTotals(po);
        const pend = Math.max(0, r3(T.ord - T.rec));
        const canRec = ['draft', 'sent', 'partial'].includes(po.status);
        return `<tr>
          <td><b>${esc(po.po_no)}</b></td><td>${fmtD(po.date)}</td><td>${po.expected_date ? fmtD(po.expected_date) : '–'}</td><td>${esc(po.supplier_name || 'Unassigned')}</td>
          <td class="num">${fq(T.ord)}</td><td class="num">${fq(T.rec)}</td><td class="num">${pend > 0 ? `<b>${fq(pend)}</b>` : '–'}</td>
          <td class="num">${money(T.tot)}</td><td>${poStatusChip(po.status)}</td>
          <td style="white-space:nowrap">
            <button class="btn ghost sm" data-act="poView" data-id="${po.id}">Compare</button>
            ${po.status === 'draft' ? `<button class="btn ghost sm" data-act="poEdit" data-id="${po.id}">Edit</button>` : ''}
            ${['draft', 'sent'].includes(po.status) ? `<button class="btn ghost sm" data-act="poSendModal" data-id="${po.id}">Send</button>` : ''}
            ${canRec ? `<button class="btn sm" data-act="poRecModal" data-id="${po.id}">Receive</button>` : ''}
            ${po.status === 'draft' || po.status === 'sent' ? `<button class="btn ghost sm" data-act="poCancel" data-id="${po.id}">Cancel</button>` : ''}
          </td>
        </tr>`;
      }), 'No purchase orders yet. Click "+ New Purchase Order" or "Auto-Generate from Low Stock".')}`;
    };

    function poAfter() {
      if (PO_MODE !== 'edit' || !PO_ED) return;
      document.querySelectorAll('[data-po]').forEach(el => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { PO_ED[el.dataset.po] = el.value }));
      document.querySelectorAll('.po-lq').forEach(el => el.addEventListener('change', () => { PO_ED.lines[+el.dataset.i].ordered_qty = Math.max(0, r3(el.value)); render() }));
      document.querySelectorAll('.po-lc').forEach(el => el.addEventListener('change', () => { PO_ED.lines[+el.dataset.i].cost = Math.max(0, r2(el.value)); render() }));
      const c = $('#poCode'), n = $('#poName');
      const setP = p => { if (!p) return; c.value = p.code; n.value = `${p.name} [${p.code}]`; $('#poCost').value = p.cost || 0; $('#poGst').value = String(num(p.gst)); $('#poQty').focus() };
      if (c) c.addEventListener('change', () => setP(findByCode(c.value)));
      if (n) n.addEventListener('change', () => { const m = n.value.match(/\[([^\]]+)\]$/); setP(m ? findByCode(m[1]) : null) });
      ['poCode', 'poName', 'poQty', 'poCost', 'poGst'].forEach((id, k, arr) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('keydown', e => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          if (id === 'poCode') setP(findByCode(c.value));
          if (k === arr.length - 1) ACT.poAddLine();
          else document.getElementById(arr[k + 1])?.focus();
        });
      });
    }

