"use strict";
    /* ================= PRODUCT MASTER ================= */
    let PM_ID = null;
    function pmView() {
      const p = PM_ID ? byId('products', PM_ID) : null; const isNew = !p;
      const x = p || { code: nextCode(), barcode: '', name: '', name_ta: '', hsn: '', rack: '', supplier_id: '', category: '', mrp: '', cost: '', disc_pct: '', price: '', wholesale_price: '', unit: 'pcs', min_stock: 5, free_item: '', free_qty: '', gst: 5, sticker_size: '50x25', pack_date: '', exp_date: '', price_per_gram: '', active: true, stock: 0 };
      const half = r2(num(x.gst) / 2); const cats = [...new Set(S.products.map(q => q.category).filter(Boolean))];
      const prof = (s, c) => num(c) > 0 && num(s) > 0 ? r2((num(s) - num(c)) / num(c) * 100) : '';
      return `<form data-form="pmaster" data-id="${isNew ? '' : x.id}" autocomplete="off">
  <div class="fgrid">
   <label for="pm_code">Product Code</label><div class="inl"><input id="pm_code" name="code" required value="${esc(x.code)}" style="width:200px;font-weight:700" title="Type an existing code and press Enter to load it"><input name="barcode" id="bcIn" class="pinkro" value="${esc(x.barcode || '')}" placeholder="Barcode" style="width:190px" aria-label="Barcode"><button type="button" class="qb sm" data-act="genBarcode">Generate</button><span class="lbl">Date</span><span class="pk">${dmy(p ? p.created_at.slice(0, 10) : today())}</span></div>
   <label class="cr" for="pm_hsn">HSN/SAC Code</label><div class="inl"><input id="pm_hsn" name="hsn" value="${esc(x.hsn || '')}" style="width:200px"><label class="lbl cr" for="pm_rack">Rack</label><input id="pm_rack" name="rack" value="${esc(x.rack || '')}" placeholder="Shelf" style="width:130px;color:#d01515;font-weight:700"></div>
   <label for="pm_name">Product Name</label><div class="inl"><input id="pm_name" name="name" required value="${esc(x.name)}" style="flex:1;min-width:240px;font-weight:700"><span class="lbl">Stock</span><span class="pk" style="min-width:110px">${isNew ? '–' : fq(x.stock) + ' ' + esc(x.unit)}</span></div>
   <label for="pm_ta">Tamil Name</label><input id="pm_ta" name="name_ta" value="${esc(x.name_ta || '')}" lang="ta" style="max-width:520px">
   <label for="pm_sup">Supplier.Name</label><div class="inl"><select id="pm_sup" name="supplier_id" style="min-width:300px"><option value="">–</option>${S.suppliers.map(s => opt(s.id, s.name, x.supplier_id)).join('')}</select><button type="button" class="qb sm" data-act="quickSupplier" aria-label="Add supplier">›</button></div>
   <label for="pm_grp">Group Name</label><div class="inl"><input id="pm_grp" name="category" list="catlist" value="${esc(x.category || '')}" style="min-width:300px"><datalist id="catlist">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
   <label for="pm_mrp">M.R.P Rate</label><input id="pm_mrp" name="mrp" type="number" step="0.01" min="0" value="${esc(x.mrp)}" style="width:150px">
   <label for="pm_cost">Purchase Rate</label><div class="inl"><input id="pm_cost" name="cost" type="number" step="0.01" min="0" value="${esc(x.cost)}" style="width:150px">
     <div class="boxy"><div class="inl"><label class="lbl cb" for="pm_disc" style="width:90px">Disc%</label><input id="pm_disc" name="disc_pct" type="number" step="0.01" value="${esc(x.disc_pct ?? '')}" style="width:100px"></div>
     <div class="inl"><span class="lbl cr" style="width:90px">SProfit%</span><output id="pm_sp" class="pk" style="width:100px;font-size:14px">${prof(x.price, x.cost)}</output></div>
     <div class="inl"><span class="lbl cm" style="width:90px">WProfit%</span><output id="pm_wp" class="pk" style="width:100px;font-size:14px">${prof(x.wholesale_price, x.cost)}</output></div></div></div>
   <label for="pm_price">Sales Rate (Piece)</label><input id="pm_price" name="price" type="number" step="0.01" min="0" required value="${esc(x.price)}" style="width:150px">
   <label for="pm_wprice">WSale Rate (Box)</label><input id="pm_wprice" name="wholesale_price" type="number" step="0.01" min="0" value="${esc(x.wholesale_price ?? '')}" style="width:150px">
   <label for="pm_unit">Units</label><select id="pm_unit" name="unit" style="width:150px">${UNITS.map(q => opt(q, q, x.unit)).join('')}</select>
   <label for="pm_open">Opening Stock</label>${isNew ? `<input id="pm_open" name="stock" type="number" step="any" value="0" style="width:150px">` : `<span class="small muted">Change stock from Transaction › Stock Adjustment or Purchase.</span>`}
   <label for="pm_re">Reorder Qty</label><input id="pm_re" name="min_stock" type="number" step="any" min="0" value="${esc(x.min_stock)}" style="width:150px">
   <label for="pm_free">Free Item Name</label><input id="pm_free" name="free_item" value="${esc(x.free_item || '')}" style="max-width:360px">
   <label class="cb" for="pm_fq">Free Qty/Qty Limit</label><input id="pm_fq" name="free_qty" type="number" step="any" min="0" value="${esc(x.free_qty ?? '')}" style="width:150px" title="Billing shows the free item when this quantity is reached">
   <label class="cr" for="pm_sgst">SGST %</label><div class="inl"><div class="boxc"><input id="pm_sgst" name="sgst" type="number" step="0.01" min="0" value="${half}" style="width:140px"><input id="pm_cgst" name="cgst" type="number" step="0.01" min="0" value="${half}" style="width:140px" aria-label="CGST %"></div>
     <label class="f">Sticker Size<select name="sticker_size">${['50x25', '35x25', '35x22', '33x25'].map(s => opt(s, s + ' mm', x.sticker_size)).join('')}</select></label>
     <label class="f"><span class="cb">Pack Date</span><input type="month" name="pack_date" value="${esc(x.pack_date || '')}"></label>
     <label class="f"><span class="cr">Exp Date</span><input type="month" name="exp_date" value="${esc(x.exp_date || '')}"></label>
     <label class="f"><span class="cm">Price Per [Gram]</span><input name="price_per_gram" type="number" step="0.0001" min="0" value="${esc(x.price_per_gram ?? '')}" style="width:120px"></label>
     <label class="f">No. Of Print<input type="number" min="1" value="1" style="width:80px" disabled title="Sticker printing comes in a later phase"></label></div>
   <span class="cm small" style="font-weight:700">CGST %</span><div class="inl"><label class="chk"><input type="checkbox" name="active" ${x.active !== false ? 'checked' : ''}> Active (can be billed)</label><div id="bcPrev"></div></div>
  </div>
  <div class="fbtns">${qb('pmNew', u('New'))}${qb('pmEdit', u('Edit'))}${qb('pmDelete', u('Delete'), { dis: isNew })}<button class="qb"><u>S</u>ave</button>${qb('pmClear', 'C<u>l</u>ear')}${qb('exitWin', u('Close'))}${qb('goTab', u('List'), { data: 'data-t="products"' })}${qb('', '<u>B</u>arcode Print', { dis: 1, title: 'Sticker printing comes in a later phase' })}</div></form>`;
    }
    function pmAfter() {
      const g = id => document.getElementById(id); drawBarcode(); g('bcIn').addEventListener('input', drawBarcode);
      const prof = () => { const c = num(g('pm_cost').value); const f = v => c > 0 && num(v) > 0 ? r2((num(v) - c) / c * 100) : ''; g('pm_sp').value = f(g('pm_price').value); g('pm_wp').value = f(g('pm_wprice').value) };
      g('pm_disc').addEventListener('input', () => { const m = num(g('pm_mrp').value), d = g('pm_disc').value; if (m > 0 && d !== '') g('pm_price').value = r2(m * (1 - num(d) / 100)); prof() });
      g('pm_mrp').addEventListener('input', () => { const m = num(g('pm_mrp').value), d = g('pm_disc').value; if (m > 0 && d !== '') g('pm_price').value = r2(m * (1 - num(d) / 100)); else if (!g('pm_price').value) g('pm_price').value = m || ''; prof() });
      g('pm_price').addEventListener('input', () => { const m = num(g('pm_mrp').value); if (m > 0) g('pm_disc').value = r2((1 - num(g('pm_price').value) / m) * 100); prof() });
      ['pm_cost', 'pm_wprice'].forEach(i => g(i).addEventListener('input', prof));
      g('pm_sgst').addEventListener('input', () => { g('pm_cgst').value = g('pm_sgst').value });
      g('pm_code').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT.pmEdit() } });
      const f = document.querySelector('form[data-form="pmaster"]'); f.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.id !== 'pm_code') { e.preventDefault(); const els = [...f.querySelectorAll('input:not([disabled]),select')]; const i = els.indexOf(e.target); if (els[i + 1]) els[i + 1].focus() } });
      if (!NEXT_FOCUS) g(PM_ID ? 'pm_name' : 'pm_code').focus();
    }
    function nextCode() { const n = S.products.map(p => parseInt(p.code, 10)).filter(isFinite); return String(n.length ? Math.max(...n) + 1 : 101) }
    const EAN = { L: ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], G: ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'], R: ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'], P: ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'] };
    const eanCheck = d12 => { let s = 0; for (let i = 0; i < 12; i++)s += (+d12[i]) * (i % 2 ? 3 : 1); return (10 - s % 10) % 10 };
    function eanSvg(code) {
      if (!/^\d{13}$/.test(code) || eanCheck(code.slice(0, 12)) !== +code[12]) return null;
      let bits = '101'; const par = EAN.P[+code[0]]; for (let i = 1; i <= 6; i++)bits += EAN[par[i - 1]][+code[i]]; bits += '01010'; for (let i = 7; i <= 12; i++)bits += EAN.R[+code[i]]; bits += '101';
      const w = 2, h = 50; let x = 10, rects = ''; for (const b of bits) { if (b === '1') rects += `<rect x="${x}" y="4" width="${w}" height="${h}"/>`; x += w }
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${x + 10}" height="${h + 20}" viewBox="0 0 ${x + 10} ${h + 20}" role="img" aria-label="Barcode ${code}"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${rects}</g><text x="${(x + 10) / 2}" y="${h + 16}" font-size="12" text-anchor="middle" font-family="monospace" fill="#000">${code}</text></svg>`;
    }
    function drawBarcode() { const v = ($('#bcIn') || {}).value || ''; const el = $('#bcPrev'); if (!el) return; const svg = eanSvg(v.trim()); el.innerHTML = svg ? `<div class="barcode">${svg}</div>` : `<span class="small muted">${v ? 'Preview shows for 13-digit EAN barcodes.' : 'Sticker barcode preview appears here.'}</span>` }

