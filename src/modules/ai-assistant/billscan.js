"use strict";
    /* ================= AI INVOICE SCANNER (STMS BILL SCAN) ================= */
    const BS = { mode: 'upload', files: [], pageIdx: 0, rot: 0, zoom: 1, reading: false, error: '', bill: null, ocrText: '' };
    const BS_GST_RATES = new Set([0, 0.25, 3, 5, 12, 18, 28, 40]);
    const BS_GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
    const bsNorm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const bsEmptyLine = (sl = 1) => ({ sl, raw_name: '', hsn: '', batch: '', expiry: '', mfg_month: '', mrp: null, old_mrp: null, billed_qty: 1, billed_unit: 'PCS', units_per_billed_unit: 1, qty_pieces: 1, free_pieces: 0, rate: 0, rate_basis: 'PER_PIECE', gross_amount: null, discount_amount: 0, taxable_amount: 0, gst_rate: 5, cgst: 0, sgst: 0, igst: 0, line_total: 0, uncertain_fields: [], pid: null });
    const bsEmptyBill = () => ({ supplier_name: '', supplier_gstin: '', buyer_gstin: '', invoice_no: '', invoice_date: today(), supplier_id: null, lines: [bsEmptyLine(1)], totals: { taxable_total: 0, cgst_total: 0, sgst_total: 0, igst_total: 0, tcs: 0, other_adjustments: 0, round_off: 0, net_payable: 0 }, outstanding_balance: null, notes: [] });

    function bsMatchSupplier(name, gstin) {
      const g = String(gstin || '').trim().toUpperCase();
      if (g) { const byG = S.suppliers.find(s => (s.gstin || '').trim().toUpperCase() === g); if (byG) return byG.id }
      const n = bsNorm(name); if (!n) return null;
      const exact = S.suppliers.find(s => bsNorm(s.name) === n); if (exact) return exact.id;
      const part = S.suppliers.find(s => { const sn = bsNorm(s.name); return sn && (sn.includes(n) || n.includes(sn)) });
      return part ? part.id : null;
    }

    function bsMatchProduct(rawName, supName) {
      const maps = S.settings.billscan_mappings || {};
      const rk = bsNorm(rawName); if (!rk) return null;
      const sk = bsNorm(supName);
      const pid = (sk && maps[sk + '::' + rk]) || maps['*::' + rk];
      if (pid && byId('products', pid)) return pid;
      const exact = S.products.find(p => p.active !== false && (bsNorm(p.name) === rk || String(p.code).toLowerCase() === rk));
      if (exact) return exact.id;
      const tokens = rk.split(' ').filter(t => t.length > 1);
      if (tokens.length >= 2) {
        let best = null, bestScore = 0;
        for (const p of S.products) {
          if (p.active === false) continue;
          const pt = new Set(bsNorm(p.name).split(' '));
          const hits = tokens.filter(t => pt.has(t)).length;
          const score = hits / Math.max(tokens.length, pt.size);
          if (hits >= 2 && score >= 0.55 && score > bestScore) { bestScore = score; best = p.id }
        }
        if (best) return best;
      }
      return null;
    }

    function bsLearnMapping(supName, rawName, pid) {
      const rk = bsNorm(rawName); if (!rk || !pid) return;
      if (!S.settings.billscan_mappings) S.settings.billscan_mappings = {};
      const sk = bsNorm(supName);
      if (sk) S.settings.billscan_mappings[sk + '::' + rk] = pid;
      S.settings.billscan_mappings['*::' + rk] = pid;
      dirty('settings');
    }

    function bsParseExpiry(exp) {
      const s = String(exp || '').trim(); if (!s) return '';
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      let m = s.match(/^(\d{1,2})[\/\-](\d{2,4})$/);
      if (m) { let yr = +m[2]; if (yr < 100) yr += 2000; const mo = String(Math.min(12, Math.max(1, +m[1]))).padStart(2, '0'); return `${yr}-${mo}-01` }
      m = s.match(/^(\d{4})[\/\-](\d{1,2})$/);
      if (m) return `${m[1]}-${String(Math.min(12, Math.max(1, +m[2]))).padStart(2, '0')}-01`;
      return '';
    }

    function bsValidate(bill) {
      const errors = [], warnings = [], lineErrs = new Set();
      const close = (a, b, tol) => Math.abs(num(a) - num(b)) <= tol;
      if (bill.supplier_gstin && !BS_GSTIN_RE.test(bill.supplier_gstin.trim().toUpperCase())) warnings.push(`Supplier GSTIN '${bill.supplier_gstin}' is not a valid 15-char format`);
      if (bill.invoice_no) {
        const inv = bill.invoice_no.trim().toLowerCase();
        const dup = S.purchases.find(p => String(p.inv_no || '').trim().toLowerCase() === inv && (!bill.supplier_id || !p.supplier_id || p.supplier_id === bill.supplier_id));
        if (dup) errors.push(`Duplicate invoice: Bill No '${bill.invoice_no}' already exists in Purchase History (${fmtD(dup.date)}).`);
      }
      (bill.lines || []).forEach((ln, idx) => {
        const w = `Line ${idx + 1} (${(ln.raw_name || 'unnamed').slice(0, 28)})`;
        let hasErr = false;
        const err = msg => { errors.push(`${w}: ${msg}`); hasErr = true };
        const bq = num(ln.billed_qty), upb = Math.max(1, Math.round(num(ln.units_per_billed_unit) || 1)), pcs = num(ln.qty_pieces), free = num(ln.free_pieces);
        if (Math.abs(pcs - bq * upb) > 0.001) err(`pieces ${pcs} != qty ${bq} × ${upb}`);
        const rate = ln.rate != null && ln.rate !== '' ? num(ln.rate) : null;
        const tax = num(ln.cgst) + num(ln.sgst) + num(ln.igst);
        const taxable = num(ln.taxable_amount), disc = num(ln.discount_amount), ltot = num(ln.line_total);
        if (rate !== null && rate > 0) {
          const q = ln.rate_basis === 'PER_BILLED_UNIT' ? bq : pcs;
          const comp = rate * q;
          const gross = ln.gross_amount != null && ln.gross_amount !== '' ? num(ln.gross_amount) : taxable + disc;
          if (!close(comp, gross, 0.05 + 0.005 * q)) err(`rate ${rate} × qty ${q} = ${comp.toFixed(2)}, but gross is ${gross.toFixed(2)}`);
        }
        if (ln.gross_amount != null && ln.gross_amount !== '' && !close(num(ln.gross_amount) - disc, taxable, 0.05)) err(`gross ${ln.gross_amount} - disc ${disc} != taxable ${taxable}`);
        const gr = num(ln.gst_rate);
        const expTax = taxable * gr / 100;
        if (!close(tax, expTax, 0.10)) err(`tax ${tax.toFixed(2)} != taxable ${taxable.toFixed(2)} × ${gr}% (${expTax.toFixed(2)})`);
        if (num(ln.igst) === 0 && Math.abs(num(ln.cgst) - num(ln.sgst)) > 0.02) warnings.push(`${w}: CGST ${ln.cgst} and SGST ${ln.sgst} differ`);
        if (!close(taxable + tax, ltot, 0.10)) err(`taxable ${taxable.toFixed(2)} + tax ${tax.toFixed(2)} != total ${ltot.toFixed(2)}`);
        const mrp = num(ln.mrp);
        if (mrp > 0 && (pcs + free) > 0) {
          const costIncl = ltot / (pcs + free);
          if (costIncl > mrp + 0.01) err(`cost/pc incl. GST ₹${costIncl.toFixed(2)} > MRP ₹${mrp.toFixed(2)} (check pack size)`);
        }
        if (!BS_GST_RATES.has(gr)) warnings.push(`${w}: unusual GST rate ${gr}%`);
        if (Array.isArray(ln.uncertain_fields) && ln.uncertain_fields.length) warnings.push(`${w}: AI unsure about ${ln.uncertain_fields.join(', ')}`);
        if (hasErr) lineErrs.add(idx);
      });
      const t = bill.totals || {};
      const lines = bill.lines || [];
      const tol = Math.max(0.15, 0.02 * lines.length);
      const sumTaxable = lines.reduce((a, l) => a + num(l.taxable_amount), 0);
      const sumCgst = lines.reduce((a, l) => a + num(l.cgst), 0);
      const sumSgst = lines.reduce((a, l) => a + num(l.sgst), 0);
      const sumIgst = lines.reduce((a, l) => a + num(l.igst), 0);
      if (!close(sumTaxable, t.taxable_total, tol)) errors.push(`Bill totals: lines taxable ${sumTaxable.toFixed(2)} != bill ${num(t.taxable_total).toFixed(2)}`);
      if (!close(sumCgst, t.cgst_total, tol)) errors.push(`Bill totals: lines CGST ${sumCgst.toFixed(2)} != bill ${num(t.cgst_total).toFixed(2)}`);
      if (!close(sumSgst, t.sgst_total, tol)) errors.push(`Bill totals: lines SGST ${sumSgst.toFixed(2)} != bill ${num(t.sgst_total).toFixed(2)}`);
      if (!close(sumIgst, t.igst_total, tol)) errors.push(`Bill totals: lines IGST ${sumIgst.toFixed(2)} != bill ${num(t.igst_total).toFixed(2)}`);
      const compNet = num(t.taxable_total) + num(t.cgst_total) + num(t.sgst_total) + num(t.igst_total) + num(t.tcs) + num(t.other_adjustments) + num(t.round_off);
      if (!close(compNet, t.net_payable, 0.10)) errors.push(`Bill totals: taxable + taxes + adj + round off = ${compNet.toFixed(2)}, net payable is ${num(t.net_payable).toFixed(2)}`);
      if (Math.abs(num(t.round_off)) > 1) warnings.push(`Round off ${t.round_off} is more than ₹1`);
      return { ok: errors.length === 0, errors, warnings, lineErrs };
    }

    function bsPrompt(ocrText) {
      const store = S.settings.store_name || 'STMS General Stores';
      const gstin = S.settings.gstin || '33AHYPS1680D1Z0';
      let p = `You are reading a supplier purchase bill (GST tax invoice) received by ${store} (buyer GSTIN ${gstin}). The photo(s) may be rotated, folded, faint, or have stamps, ticks and handwriting on it.
Return ONLY a JSON object matching the schema below. No explanation, no markdown.

Rules:
1. Copy every product line across all pages in order. Never skip a line, never invent one. Keep raw_name exactly as printed.
2. Ignore everything handwritten: ticks, circles, scribbles, signatures, "received" stamps, handwritten numbers. If a printed number is covered by a tick or scribble, work it out from other columns and add that field name to uncertain_fields.
3. QUANTITY IS THE MOST IMPORTANT FIELD. Convert everything to pieces:
   - billed_qty + billed_unit ("PCS", "BOX", "CASE", or "OUTER").
   - units_per_billed_unit = pieces in one box/case/outer (1 when billed in PCS). Take from UPC/PACK column or name.
   - qty_pieces = billed_qty * units_per_billed_unit.
   - Pack-size text in a name is NOT always the billed unit. Only use the name's pack size when quantity is under Box/Case/Outer.
4. Known supplier layouts:
   - ARA Traders (HUL): UPC = pieces per case, Total Units = total pieces, Base Rate is per piece, PKM = mfg_month.
   - Sri Gurunath Stores (Amul): separate Box and Pcs columns; Rate is per piece; GST column is CGST+SGST combined (split equally).
   - KM Agencies (ITC): two printed lines per item; second line holds HSN, taxable_amount, CGST, SGST.
   - Judah Associates (Britannia): PKT = pieces; PACK = case size.
   - Sri Meenakshi Green Enterprises: QTY in Outer, rate per piece, pieces per outer in name.
   - Sri Vignesh Traders: put New MRP in mrp, Old MRP in old_mrp.
5. rate = rate as printed before tax; rate_basis = "PER_PIECE" or "PER_BILLED_UNIT".
6. discount_amount = all line discounts in rupees.
7. gst_rate = total GST % (CGST% + SGST%, e.g. 5 or 18).
8. "Total amount payable as on date" goes in outstanding_balance, NOT totals.net_payable.
9. invoice_date in YYYY-MM-DD (Indian bills are dd/mm/yyyy).

JSON schema:
{
  "supplier_name": "string",
  "supplier_gstin": "string or null",
  "buyer_gstin": "string or null",
  "invoice_no": "string",
  "invoice_date": "YYYY-MM-DD",
  "lines": [{
    "sl": 1, "raw_name": "string", "hsn": "string or null", "batch": "string or null", "expiry": "string or null",
    "mfg_month": "string or null", "mrp": 0, "old_mrp": null,
    "billed_qty": 1, "billed_unit": "PCS|BOX|CASE|OUTER", "units_per_billed_unit": 1, "qty_pieces": 1, "free_pieces": 0,
    "rate": 0, "rate_basis": "PER_PIECE|PER_BILLED_UNIT",
    "gross_amount": 0, "discount_amount": 0, "taxable_amount": 0, "gst_rate": 5, "cgst": 0, "sgst": 0, "igst": 0, "line_total": 0,
    "uncertain_fields": []
  }],
  "totals": { "taxable_total": 0, "cgst_total": 0, "sgst_total": 0, "igst_total": 0, "tcs": 0, "other_adjustments": 0, "round_off": 0, "net_payable": 0 },
  "outstanding_balance": null,
  "notes": []
}`;
      if (ocrText && ocrText.trim()) {
        p += `\n\n## OCR text of this image (rows, cells separated by ' | ', '?' = low confidence). Use it to read numbers precisely, but trust the image for which column a number is in.\n` + ocrText.trim();
      }
      return p;
    }

    async function bsReadWithGemini() {
      const key = (S.settings.gemini_api_key || '').trim();
      if (!key) { toast('Enter your Gemini API key first', 'bad'); return }
      if (!BS.files.length) { toast('Add at least one bill photo or PDF', 'bad'); return }
      BS.reading = true; BS.error = ''; render();
      try {
        let model = (S.settings.gemini_model || 'gemini-3.8-flash').trim();
        if (model === 'gemini-2.5-flash') { model = 'gemini-3.8-flash'; S.settings.gemini_model = model; dirty('settings') }
        const parts = BS.files.map(f => ({ inlineData: { mimeType: f.mime, data: f.base64 } }));
        parts.push({ text: bsPrompt(BS.ocrText) });
        const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data.error?.message || `Gemini API error (${resp.status})`);
        let rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        rawText = rawText.trim().replace(/^```json\s*/i, '').replace(/```$/, '').trim();
        const parsed = JSON.parse(rawText);
        const supName = parsed.supplier_name || '';
        const bill = {
          supplier_name: supName,
          supplier_gstin: parsed.supplier_gstin || '',
          buyer_gstin: parsed.buyer_gstin || '',
          invoice_no: parsed.invoice_no || '',
          invoice_date: /^\d{4}-\d{2}-\d{2}$/.test(parsed.invoice_date || '') ? parsed.invoice_date : today(),
          supplier_id: bsMatchSupplier(supName, parsed.supplier_gstin),
          lines: (parsed.lines || []).map((l, i) => ({
            sl: l.sl || i + 1,
            raw_name: l.raw_name || '',
            hsn: l.hsn || '',
            batch: l.batch || '',
            expiry: l.expiry || '',
            mfg_month: l.mfg_month || '',
            mrp: l.mrp != null ? r2(l.mrp) : null,
            old_mrp: l.old_mrp != null ? r2(l.old_mrp) : null,
            billed_qty: num(l.billed_qty) || 1,
            billed_unit: ['PCS', 'BOX', 'CASE', 'OUTER'].includes(l.billed_unit) ? l.billed_unit : 'PCS',
            units_per_billed_unit: Math.max(1, Math.round(num(l.units_per_billed_unit) || 1)),
            qty_pieces: num(l.qty_pieces) || (num(l.billed_qty) || 1) * Math.max(1, Math.round(num(l.units_per_billed_unit) || 1)),
            free_pieces: num(l.free_pieces),
            rate: l.rate != null ? r2(l.rate) : 0,
            rate_basis: l.rate_basis === 'PER_BILLED_UNIT' ? 'PER_BILLED_UNIT' : 'PER_PIECE',
            gross_amount: l.gross_amount != null ? r2(l.gross_amount) : null,
            discount_amount: r2(l.discount_amount),
            taxable_amount: r2(l.taxable_amount),
            gst_rate: num(l.gst_rate),
            cgst: r2(l.cgst),
            sgst: r2(l.sgst),
            igst: r2(l.igst),
            line_total: r2(l.line_total),
            uncertain_fields: Array.isArray(l.uncertain_fields) ? l.uncertain_fields : [],
            pid: bsMatchProduct(l.raw_name, supName)
          })),
          totals: {
            taxable_total: r2(parsed.totals?.taxable_total),
            cgst_total: r2(parsed.totals?.cgst_total),
            sgst_total: r2(parsed.totals?.sgst_total),
            igst_total: r2(parsed.totals?.igst_total),
            tcs: r2(parsed.totals?.tcs),
            other_adjustments: r2(parsed.totals?.other_adjustments),
            round_off: r2(parsed.totals?.round_off),
            net_payable: r2(parsed.totals?.net_payable)
          },
          outstanding_balance: parsed.outstanding_balance != null ? r2(parsed.outstanding_balance) : null,
          notes: Array.isArray(parsed.notes) ? parsed.notes : []
        };
        if (!bill.lines.length) bill.lines.push(bsEmptyLine(1));
        BS.bill = bill;
        BS.mode = 'review';
        BS.pageIdx = 0; BS.rot = 0; BS.zoom = 1;
        toast(`Extracted ${bill.lines.length} line(s) from bill`);
      } catch (err) {
        BS.error = err.message || String(err);
        toast('Could not read bill: ' + BS.error, 'bad');
      } finally {
        BS.reading = false;
        render();
      }
    }

    function bsUploadView() {
      const hasKey = !!(S.settings.gemini_api_key || '').trim();
      const thumbs = BS.files.map((f, i) => `<div class="bs-thumb">${f.mime === 'application/pdf' ? '<span style="position:static;background:#1f4fa3">PDF</span>' : `<img src="${f.dataUrl}" alt="Page ${i + 1}">`}<span>P${i + 1}</span><button type="button" data-act="bsRmFile" data-i="${i}" title="Remove">×</button></div>`).join('');
      return `<div class="panel" style="max-width:780px;margin:0 auto">
        <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px">
          <div><h3 style="margin:0">Scan Supplier Bill</h3><p class="small muted" style="margin:2px 0 0">Take or upload photos (multi-page supported) → AI reads &amp; checks the maths → load into Purchase Entry.</p></div>
          ${BS.bill ? `<button class="btn quiet sm" data-act="bsToReview">Resume Current Review</button>` : ''}
        </div>
        ${!hasKey ? `<div class="bs-rep warn" style="margin-bottom:10px"><b>Gemini API Key not set.</b> Paste your key from <a href="https://aistudio.google.com" target="_blank" rel="noopener">aistudio.google.com</a> to enable AI reading, or use Manual Entry with Photo below.
          <div class="row" style="margin-top:6px;gap:6px"><input id="bsKeyIn" type="password" placeholder="AIza..." style="flex:1;min-width:200px"><button class="btn sm" type="button" data-act="bsSaveKey">Save Key</button></div></div>` : ''}
        ${BS.error ? `<div class="bs-rep err"><b>Error:</b> ${esc(BS.error)}</div>` : ''}
        <label class="bs-upload" id="bsDrop" style="display:block">
          <input id="bsPick" type="file" accept="image/*,application/pdf" capture="environment" multiple hidden>
          <div style="font-size:15px;font-weight:700;color:#1f2fd8">📷 Take photo or choose bill pages (${BS.files.length} added)</div>
          <div class="small muted" style="margin-top:4px">JPG, PNG, WEBP or PDF. Add all pages in order before reading.</div>
        </label>
        ${BS.files.length ? `<div class="bs-thumbs">${thumbs}</div>` : ''}
        <div class="actions" style="justify-content:flex-start;gap:8px;margin-top:12px">
          <button class="btn" type="button" data-act="bsRead" ${!BS.files.length || !hasKey || BS.reading ? 'disabled' : ''}>${BS.reading ? 'Reading bill with Gemini…' : (BS.files.length > 1 ? `Read ${BS.files.length}-page bill with AI` : 'Read bill with AI')}</button>
          <button class="btn quiet" type="button" data-act="bsManual" ${BS.reading ? 'disabled' : ''}>Manual Entry with Photo</button>
          ${BS.files.length ? `<button class="btn quiet" type="button" data-act="bsClearFiles" ${BS.reading ? 'disabled' : ''}>Clear Pages</button>` : ''}
        </div>
        <details style="margin-top:14px" class="small muted"><summary>Optional: Paste OCR text (from PaddleOCR) to improve number accuracy</summary>
          <textarea id="bsOcrIn" rows="4" style="width:100%;margin-top:6px;font-family:monospace;font-size:12px" placeholder="Rows with cells separated by ' | ', '?' = low confidence">${esc(BS.ocrText || '')}</textarea>
        </details>
        <details style="margin-top:10px" class="small muted"><summary>Tips for accurate reading &amp; API settings</summary>
          <ul style="margin:6px 0 0 18px">
            <li>Lay the bill flat in good light before writing ticks or signatures over the numbers.</li>
            <li>Model: <b>${esc(S.settings.gemini_model || 'gemini-3.8-flash')}</b> (change in Master › Settings &amp; Backup).</li>
          </ul>
        </details>
      </div>`;
    }

    function bsRepHtml(rep) {
      if (!rep.errors.length && !rep.warnings.length) return `<div class="bs-rep ok"><b>All arithmetic &amp; GST checks passed.</b> Ready to load into Purchase Entry.</div>`;
      const cls = rep.errors.length ? 'err' : 'warn';
      return `<div class="bs-rep ${cls}"><b>${rep.errors.length} error(s), ${rep.warnings.length} warning(s)</b><ul style="margin:4px 0 0 18px;padding:0">${rep.errors.map(e => `<li><b>[ERROR]</b> ${esc(e)}</li>`).join('')}${rep.warnings.map(w => `<li>[WARN] ${esc(w)}</li>`).join('')}</ul></div>`;
    }

    function bsReviewView() {
      const b = BS.bill || (BS.bill = bsEmptyBill());
      const rep = bsValidate(b);
      const curFile = BS.files[BS.pageIdx];
      const viewer = BS.files.length ? `<section class="bs-viewer">
        <div class="bs-vbar"><span>Page ${BS.pageIdx + 1} of ${BS.files.length}</span><div class="row" style="gap:4px">
          <button type="button" class="btn sm quiet" data-act="bsRot" title="Rotate 90°">↻</button>
          <button type="button" class="btn sm quiet" data-act="bsZoomIn">+</button>
          <button type="button" class="btn sm quiet" data-act="bsZoomOut">−</button>
          <button type="button" class="btn sm quiet" data-act="bsFit">Fit</button>
        </div></div>
        <div class="bs-vimg">${curFile.mime === 'application/pdf' ? `<iframe src="${curFile.dataUrl}" style="width:100%;height:100%;border:0;background:#fff"></iframe>` : `<img id="bsImg" src="${curFile.dataUrl}" style="transform:rotate(${BS.rot}deg) scale(${BS.zoom})" alt="Bill page">`}</div>
        ${BS.files.length > 1 ? `<div class="bs-vthumbs">${BS.files.map((f, i) => `<button type="button" class="${i === BS.pageIdx ? 'on' : ''}" data-act="bsPage" data-i="${i}">${f.mime === 'application/pdf' ? 'PDF' : `<img src="${f.dataUrl}" alt="P${i + 1}">`}</button>`).join('')}</div>` : ''}
      </section>` : `<section class="panel"><p class="muted small">No bill photo attached. You can still verify or enter lines and load into Purchase Entry.</p></section>`;

      const unc = (l, f) => Array.isArray(l.uncertain_fields) && l.uncertain_fields.includes(f) ? 'bs-unc' : '';
      const prodOpts = S.products.filter(p => p.active !== false).map(p => `<option value="${esc(p.name)} [${esc(p.code)}]">`).join('');
      const rows = b.lines.map((l, i) => {
        const mp = l.pid ? byId('products', l.pid) : null;
        const mVal = mp ? `${mp.name} [${mp.code}]` : '';
        return `<tr class="${rep.lineErrs.has(i) ? 'bs-err' : ''}" data-bsi="${i}">
          <td>${i + 1}</td>
          <td class="bs-w-name ${unc(l, 'raw_name')}"><input data-bsl="raw_name" data-i="${i}" value="${esc(l.raw_name)}"></td>
          <td class="bs-w-match"><div style="display:flex;gap:2px"><input data-bsm="${i}" list="bsProdList" value="${esc(mVal)}" placeholder="Match POS product…" style="${mp ? 'border-color:#2e7d32;background:#f3fbf4' : 'border-color:#d32f2f'}"><button type="button" class="btn sm quiet" data-act="bsNewProd" data-i="${i}" title="Create new product in POS">+</button></div></td>
          <td class="bs-w-s"><input data-bsl="hsn" data-i="${i}" value="${esc(l.hsn || '')}"></td>
          <td class="bs-w-s ${unc(l, 'billed_qty')}"><input data-bsl="billed_qty" data-i="${i}" type="number" step="any" value="${esc(l.billed_qty)}"></td>
          <td class="bs-w-m"><select data-bsl="billed_unit" data-i="${i}">${['PCS', 'BOX', 'CASE', 'OUTER'].map(u => opt(u, u, l.billed_unit)).join('')}</select></td>
          <td class="bs-w-s ${unc(l, 'units_per_billed_unit')}"><input data-bsl="units_per_billed_unit" data-i="${i}" type="number" min="1" value="${esc(l.units_per_billed_unit)}"></td>
          <td class="num bs-w-s"><b data-bspcs="${i}">${fq(l.qty_pieces)}</b></td>
          <td class="bs-w-s"><input data-bsl="free_pieces" data-i="${i}" type="number" step="any" value="${esc(l.free_pieces || '')}"></td>
          <td class="bs-w-m ${unc(l, 'mrp')}"><input data-bsl="mrp" data-i="${i}" type="number" step="0.01" value="${l.mrp != null ? esc(l.mrp) : ''}"></td>
          <td class="bs-w-m ${unc(l, 'rate')}"><input data-bsl="rate" data-i="${i}" type="number" step="0.01" value="${l.rate != null ? esc(l.rate) : ''}"></td>
          <td class="bs-w-m"><select data-bsl="rate_basis" data-i="${i}">${opt('PER_PIECE', 'piece', l.rate_basis)}${opt('PER_BILLED_UNIT', 'unit', l.rate_basis)}</select></td>
          <td class="bs-w-m ${unc(l, 'discount_amount')}"><input data-bsl="discount_amount" data-i="${i}" type="number" step="0.01" value="${esc(l.discount_amount || '')}"></td>
          <td class="bs-w-m ${unc(l, 'taxable_amount')}"><input data-bsl="taxable_amount" data-i="${i}" type="number" step="0.01" value="${esc(l.taxable_amount)}"></td>
          <td class="bs-w-s ${unc(l, 'gst_rate')}"><input data-bsl="gst_rate" data-i="${i}" type="number" step="0.01" value="${esc(l.gst_rate)}"></td>
          <td class="bs-w-m"><input data-bstax="${i}" type="number" step="0.01" value="${r2(num(l.cgst) + num(l.sgst) + num(l.igst))}"></td>
          <td class="bs-w-m ${unc(l, 'line_total')}"><input data-bsl="line_total" data-i="${i}" type="number" step="0.01" value="${esc(l.line_total)}"></td>
          <td class="bs-w-m"><input data-bsl="batch" data-i="${i}" value="${esc(l.batch || '')}"></td>
          <td class="bs-w-m"><input data-bsl="expiry" data-i="${i}" value="${esc(l.expiry || '')}" placeholder="mm/yy"></td>
          <td><button type="button" class="rmx" data-act="bsRmLine" data-i="${i}" aria-label="Remove">✕</button></td>
        </tr>`;
      }).join('');

      const t = b.totals;
      return `<datalist id="bsProdList">${prodOpts}</datalist>
      <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap">
        <div class="row" style="gap:6px"><button class="btn quiet sm" type="button" data-act="bsBack">← Upload / New Scan</button><span class="chip ${rep.ok ? 'ok' : 'bad'}">${rep.ok ? 'Checks Passed' : `${rep.errors.length} Error(s)`}</span></div>
        <div class="row" style="gap:6px"><button class="btn" type="button" data-act="bsToPurchase">Load into Purchase Entry →</button></div>
      </div>
      <div class="bs-review">
        ${viewer}
        <div>
          <div id="bsRepBox">${bsRepHtml(rep)}</div>
          <div class="panel" style="margin-bottom:10px">
            <div class="formgrid">
              <label class="f">Supplier (on Bill)<input data-bsh="supplier_name" value="${esc(b.supplier_name)}"></label>
              <label class="f">POS Supplier<select data-bsh="supplier_id">${opt('', '-- Match or Cash --', b.supplier_id || '')}${S.suppliers.map(s => opt(s.id, s.name, b.supplier_id)).join('')}</select></label>
              <label class="f">Supplier GSTIN<input data-bsh="supplier_gstin" value="${esc(b.supplier_gstin)}" maxlength="15"></label>
              <label class="f">Invoice Number<input data-bsh="invoice_no" value="${esc(b.invoice_no)}"></label>
              <label class="f">Invoice Date<input data-bsh="invoice_date" type="date" value="${esc(b.invoice_date)}"></label>
            </div>
          </div>
          <div class="panel" style="margin-bottom:10px;padding:8px">
            <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px"><b>Line Items (${b.lines.length})</b><button class="btn sm quiet" type="button" data-act="bsAddLine">+ Add Line</button></div>
            <div class="bs-tbl"><table><thead><tr>
              <th>#</th><th>Bill Item Name</th><th>POS Product Match</th><th>HSN</th><th class="num">Qty</th><th>Unit</th><th class="num">Pcs/U</th><th class="num">Pieces</th><th class="num">Free</th>
              <th class="num">MRP</th><th class="num">Rate</th><th>Per</th><th class="num">Disc</th><th class="num">Taxable</th><th class="num">GST%</th><th class="num">GST ₹</th><th class="num">Total</th><th>Batch</th><th>Expiry</th><th></th>
            </tr></thead><tbody>${rows}</tbody></table></div>
          </div>
          <div class="panel">
            <div class="formgrid">
              <label class="f">Taxable Total<input data-bst="taxable_total" type="number" step="0.01" value="${esc(t.taxable_total)}"></label>
              <label class="f">CGST<input data-bst="cgst_total" type="number" step="0.01" value="${esc(t.cgst_total)}"></label>
              <label class="f">SGST<input data-bst="sgst_total" type="number" step="0.01" value="${esc(t.sgst_total)}"></label>
              <label class="f">IGST<input data-bst="igst_total" type="number" step="0.01" value="${esc(t.igst_total)}"></label>
              <label class="f">TCS<input data-bst="tcs" type="number" step="0.01" value="${esc(t.tcs)}"></label>
              <label class="f">Adj (+/-)<input data-bst="other_adjustments" type="number" step="0.01" value="${esc(t.other_adjustments)}"></label>
              <label class="f">Round Off<input data-bst="round_off" type="number" step="0.01" value="${esc(t.round_off)}"></label>
              <label class="f"><b>Net Payable</b><input data-bst="net_payable" type="number" step="0.01" value="${esc(t.net_payable)}" style="font-weight:700"></label>
            </div>
            ${b.notes?.length ? `<p class="small muted" style="margin:8px 0 0">Notes: ${esc(b.notes.join('; '))}</p>` : ''}
          </div>
        </div>
      </div>`;
    }

    V.ai = () => BS.mode === 'review' ? bsReviewView() : bsUploadView();

    function bsHandleFiles(fileList) {
      const arr = [...(fileList || [])];
      if (!arr.length) return;
      Promise.all(arr.map(f => new Promise((res, rej) => {
        const rd = new FileReader();
        rd.onload = () => { const dataUrl = rd.result; res({ name: f.name, mime: f.type || 'image/jpeg', dataUrl, base64: String(dataUrl).split(',')[1] || '' }) };
        rd.onerror = rej; rd.readAsDataURL(f);
      }))).then(loaded => { BS.files.push(...loaded); render() }).catch(() => toast('Could not read selected file', 'bad'));
    }

    function bsRefreshVal() {
      const box = $('#bsRepBox');
      if (box && BS.bill) box.innerHTML = bsRepHtml(bsValidate(BS.bill));
    }

    function bsAfter() {
      const pick = $('#bsPick'), drop = $('#bsDrop'), ocr = $('#bsOcrIn');
      if (ocr) ocr.addEventListener('input', () => { BS.ocrText = ocr.value });
      if (pick) pick.addEventListener('change', () => { bsHandleFiles(pick.files); pick.value = '' });
      if (drop) {
        drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag') });
        drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
        drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('drag'); bsHandleFiles(e.dataTransfer.files) });
      }
      if (BS.mode !== 'review' || !BS.bill) return;
      document.querySelectorAll('[data-bsh]').forEach(el => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
        BS.bill[el.dataset.bsh] = el.value;
        bsRefreshVal();
      }));
      document.querySelectorAll('[data-bst]').forEach(el => el.addEventListener('input', () => {
        BS.bill.totals[el.dataset.bst] = num(el.value);
        bsRefreshVal();
      }));
      document.querySelectorAll('[data-bsl]').forEach(el => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
        const i = +el.dataset.i, f = el.dataset.bsl, ln = BS.bill.lines[i]; if (!ln) return;
        const numFields = ['billed_qty', 'units_per_billed_unit', 'free_pieces', 'mrp', 'rate', 'discount_amount', 'taxable_amount', 'gst_rate', 'line_total'];
        ln[f] = numFields.includes(f) ? (el.value === '' && (f === 'mrp' || f === 'rate') ? null : num(el.value)) : el.value;
        if (f === 'billed_qty' || f === 'units_per_billed_unit') {
          ln.qty_pieces = r3(num(ln.billed_qty) * Math.max(1, Math.round(num(ln.units_per_billed_unit) || 1)));
          const out = document.querySelector(`[data-bspcs="${i}"]`); if (out) out.textContent = fq(ln.qty_pieces);
        }
        bsRefreshVal();
      }));
      document.querySelectorAll('[data-bstax]').forEach(el => el.addEventListener('input', () => {
        const i = +el.dataset.bstax, ln = BS.bill.lines[i]; if (!ln) return;
        const v = num(el.value);
        if (num(ln.igst) > 0) { ln.igst = r2(v); ln.cgst = 0; ln.sgst = 0 }
        else { ln.cgst = r2(v / 2); ln.sgst = r2(v - ln.cgst); ln.igst = 0 }
        bsRefreshVal();
      }));
      document.querySelectorAll('[data-bsm]').forEach(el => el.addEventListener('change', () => {
        const i = +el.dataset.bsm, ln = BS.bill.lines[i]; if (!ln) return;
        const m = el.value.match(/\[([^\]]+)\]$/);
        const p = m ? findByCode(m[1]) : S.products.find(x => bsNorm(x.name) === bsNorm(el.value));
        ln.pid = p ? p.id : null;
        if (p) { bsLearnMapping(BS.bill.supplier_name, ln.raw_name, p.id); el.style.borderColor = '#2e7d32'; el.style.background = '#f3fbf4' }
        else { el.style.borderColor = '#d32f2f'; el.style.background = '#fff' }
      }));
    }
    V.employees = () => `<div class="row" style="margin-bottom:10px"><span class="muted" style="flex:1">These are the names on the login screen. ADMIN and MANAGER can edit or cancel bills, back-date entries and change settings; counter users can bill, hold, print and close their day.</span><button class="btn" data-act="editEmp">Add user</button></div>${table(['User name', 'Role', 'Phone', 'Password', 'Last login', '#Bills', 'Status', ''], S.employees.map(e => `<tr><td><b>${esc(e.name)}</b></td><td>${esc(e.role)}</td><td>${esc(e.phone)}</td><td>${e.pass_hash ? '<span class="chip ok">Set</span>' : '<span class="chip warn">Created at first login</span>'}</td><td>${e.last_login ? fmtDT(e.last_login) : '–'}</td><td class="num">${liveSales().filter(s => s.cashier === e.name).length}</td><td>${e.active !== false ? '<span class="chip ok">Active</span>' : '<span class="chip">Inactive</span>'}</td><td><button class="btn ghost sm" data-act="editEmp" data-id="${e.id}">Edit</button>${e.pass_hash ? `<button class="btn ghost sm" data-act="resetPw" data-id="${e.id}">Reset password</button>` : ''}</td></tr>`), 'No users yet.')}`;
    const DEVICE_KINDS = { barcode_scanner: 'Barcode scanner', receipt_printer: 'Receipt printer', label_printer: 'Sticker / label printer', keyboard: 'Keyboard', mouse: 'Mouse', other: 'Other device' };
    V.hardware = () => `${table(['Device', 'Type', 'Model', 'Connection', 'Identifier', 'Status', 'Last verified', ''], S.devices.map(d => `<tr><td><b>${esc(d.name)}</b></td><td>${esc(DEVICE_KINDS[d.kind] || d.kind)}</td><td>${esc(d.model || '–')}</td><td>${esc(d.connection)}</td><td>${esc(d.identifier || '–')}</td><td>${d.status === 'working' ? '<span class="chip ok">Working</span>' : d.status === 'pending' ? '<span class="chip warn">Setup pending</span>' : '<span class="chip">Not tested</span>'}</td><td>${d.verified_at ? fmtDT(d.verified_at) : '–'}</td><td><button class="btn ghost sm" data-act="editDevice" data-id="${d.id}">Edit</button></td></tr>`), 'No devices registered.')}
 <div class="actions" style="justify-content:flex-start"><button class="btn quiet" data-act="editDevice">Add device</button></div>
 <div class="grid2" style="margin-top:12px"><div class="panel"><b>Test barcode scanner</b><p class="small muted">Click the box and scan any product. Scanners type very fast and end with Enter, which is how billing tells a scan from typing.</p><input id="scanTest" placeholder="Scan here" style="width:100%;font-size:18px"><p id="scanRes" class="small" style="margin-top:8px">Waiting for a scan…</p></div>
 <div class="panel"><b>Test keyboard and mouse</b><p class="small muted">Press any key or click inside the box.</p><div id="kmPad" class="testpad" tabindex="0">Click or press a key here</div><p id="kmRes" class="small" style="margin-top:8px">&nbsp;</p></div></div>
 <div class="grid2"><div class="panel"><b>Receipt printer</b><p class="small muted">Reserved: receipt layout and printing come in a later phase. Settings saved now are used then.</p>${devCfgForm('receipt_printer', [['paper_width', 'Paper width', ['58mm', '80mm']], ['chars_per_line', 'Characters per line', ['32', '42', '48']]])}</div>
 <div class="panel"><b>Sticker / label printer</b><p class="small muted">Reserved: sticker printing comes in a later phase. Product Master already stores sticker size and the barcode.</p>${devCfgForm('label_printer', [['label_size', 'Label size', ['50x25mm', '35x25mm', '35x22mm', '33x25mm']], ['dpi', 'Print density (DPI)', ['203', '300']], ['labels_per_row', 'Labels per row', ['1', '2', '3']]])}</div></div>`;
    function devCfgForm(kind, fields) { const d = S.devices.find(x => x.kind === kind); if (!d) return '<p class="small">Add this device in the table above.</p>'; const c = d.config || {}; return `<form data-form="devcfg" data-id="${d.id}"><div class="formgrid">${fields.map(([k, l, os]) => `<label class="f">${l}<select name="${k}">${os.map(o => opt(o, o, c[k])).join('')}</select></label>`).join('')}</div><div class="actions"><button class="btn sm">Save settings</button></div></form>` }
    function hardwareAfter() {
      const st = $('#scanTest'); let t = [];
      st.addEventListener('keydown', e => {
        t.push(performance.now()); if (e.key === 'Enter') {
          e.preventDefault(); const v = st.value.trim(); const fast = isScannerBurst(t); let s = 0; for (let i = 1; i < t.length; i++)s += t[i] - t[i - 1]; const avg = t.length > 1 ? Math.round(s / (t.length - 1)) : 0; t = []; const p = findByCode(v);
          $('#scanRes').innerHTML = fast ? `<span class="chip ok">Scanner detected</span> Read “${esc(v)}” at about ${avg} ms per character. ${p ? 'Matches: <b>' + esc(p.name) + '</b>' : 'No product has this barcode yet.'}` : `<span class="chip warn">Looks like typing</span> ${avg} ms per character. If this was a scan, set the scanner to USB keyboard mode with Enter as the suffix.`; if (fast) markScanner(); st.value = ''
        }
      });
      const pad = $('#kmPad'), res = $('#kmRes'); const ok = k => { const d = S.devices.find(x => x.kind === k); if (d && d.status !== 'working') { d.status = 'working'; d.verified_at = nowISO(); put('devices', d) } };
      pad.addEventListener('keydown', e => { e.preventDefault(); res.textContent = `Key: ${e.key} (code ${e.code})`; ok('keyboard') });
      pad.addEventListener('mousedown', e => { res.textContent = `Mouse button ${['left', 'middle', 'right'][e.button] || e.button}`; ok('mouse') }); pad.addEventListener('contextmenu', e => e.preventDefault());
    }
    function deviceForm(d) { const isNew = !d; d = d || { kind: 'other', name: '', model: '', connection: 'USB', identifier: '', status: 'untested', notes: '' }; return `<form data-form="device" data-id="${isNew ? '' : d.id}"><div class="formgrid"><label class="f">Device name<input name="name" required value="${esc(d.name)}"></label><label class="f">Type<select name="kind">${Object.entries(DEVICE_KINDS).map(([k, l]) => opt(k, l, d.kind)).join('')}</select></label><label class="f">Make & model<input name="model" value="${esc(d.model)}" placeholder="Make and model"></label><label class="f">Connection<select name="connection">${['USB', 'Bluetooth', 'Network (LAN/Wi-Fi)', 'Serial (COM)', 'Wireless receiver'].map(c => opt(c, c, d.connection)).join('')}</select></label><label class="f">Identifier<input name="identifier" value="${esc(d.identifier)}" placeholder="USB port, COM3, 192.168.1.50 or serial no."></label><label class="f">Status<select name="status">${opt('untested', 'Not tested', d.status)}${opt('working', 'Working', d.status)}${opt('pending', 'Setup pending', d.status)}</select></label><label class="f wide">Notes<input name="notes" value="${esc(d.notes)}"></label></div><div class="actions">${isNew ? '' : `<button type="button" class="btn bad" data-act="delDevice" data-id="${d.id}">Remove</button>`}<button type="button" class="btn quiet" data-act="close">Cancel</button><button class="btn">${isNew ? 'Add device' : 'Save changes'}</button></div></form>` }
    V.setup = () => {
      const st = S.settings;
      return `<div class="panel"><h3 style="margin-top:0">Store</h3><form data-form="settings"><div class="formgrid">
   <label class="f">Store name<input name="store_name" value="${esc(st.store_name)}"></label><label class="f">Phone<input name="phone" value="${esc(st.phone)}"></label><label class="f">GSTIN<input name="gstin" value="${esc(st.gstin)}"></label><label class="f wide">Address<input name="address" value="${esc(st.address)}"></label>
   <label class="f">Number of counters (login list)<input name="counters" type="number" min="1" max="20" value="${esc(st.counters || 3)}"></label><label class="f">Bill number prefix<input name="bill_prefix" value="${esc(st.bill_prefix)}" placeholder="blank, or C2- for counter 2"></label><label class="f">Next bill number (Counter ${esc(curCounter())})<input name="next_bill" type="number" min="1" value="${esc(nextBillNum())}"></label>
   <label class="f">Default credit limit (₹)<input name="default_credit_limit" type="number" min="0" value="${esc(st.default_credit_limit)}"></label><label class="f">Appearance<select name="theme">${opt('light', 'Light (like QuickBill)', st.theme)}${opt('auto', 'Match device', st.theme)}${opt('dark', 'Dark', st.theme)}</select></label>
   <label class="f" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="round_off" ${st.round_off ? 'checked' : ''}> Round bill totals to the rupee</label><label class="f" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="allow_negative" ${st.allow_negative ? 'checked' : ''}> Allow billing when stock is zero</label>
   <label class="f">Gemini API Key (AI Bill Scan)<input name="gemini_api_key" type="password" value="${esc(st.gemini_api_key || '')}" placeholder="AIza... (from aistudio.google.com)" autocomplete="off"></label>
   <label class="f">Gemini Model<input name="gemini_model" value="${esc(st.gemini_model === 'gemini-2.5-flash' || !st.gemini_model ? 'gemini-3.8-flash' : st.gemini_model)}" placeholder="gemini-3.8-flash"></label></div>
   <div class="actions"><button class="btn">Save settings</button></div></form></div>
  <div class="panel"><h3 style="margin-top:0">Cloud (Supabase)</h3>${cloudPanel()}</div>
  <div class="panel"><h3 style="margin-top:0">Backup and restore</h3><p class="small muted">Export a backup every day at closing and keep it on a pen drive or Google Drive.</p><div class="row"><button class="btn" data-act="exportBackup">Export backup</button><label class="btn quiet" style="display:inline-block">Restore from backup<input type="file" id="importFile" accept="application/json,.json" hidden></label><button class="btn bad" data-act="resetAll">Erase all data</button></div></div>`;
    };
    function setupAfter() { const au = $('#cfAuto'); if (au) au.addEventListener('change', () => { S.settings.auto_sync = au.checked; dirty('settings') }); const f = $('#importFile'); if (f) f.addEventListener('change', async () => { const file = f.files[0]; if (!file) return; try { const data = JSON.parse(await file.text()); if (!data || !Array.isArray(data.products)) throw new Error('bad'); if (!await ask(`Replace all data on this computer with the backup from ${data.exported_at ? fmtDT(data.exported_at) : 'this file'}?`)) return; S = { settings: { ...defaultSettings(), ...(data.settings || {}), cloud: S.settings.cloud, pull: {} }, draft: { ...emptyDraft(), ...(data.draft || {}) } }; COLS.forEach(c => S[c] = Array.isArray(data[c]) ? data[c] : []); dirty('settings', 'draft', ...COLS); toast('Backup restored'); render() } catch (e) { toast('This file is not an STMS backup', 'bad') } }) }
    V.shortcuts = () => table(['Key', 'Billing windows'], [['F1', 'Item list, codewise'], ['F2', 'Item list, namewise'], ['F3', 'New item creation (Product Master)'], ['/ or F5', 'Save bill'], ['F6', 'Choose customer'], ['F7', 'Reprint last bill (opens the bill; printing comes later)'], ['F10', 'Hold (park) the bill'], ['F11', 'Restore a held bill (UnPark)'], ['2*103 or 103*2', 'Add 2 of code 103'], ['Enter in Qty', 'Back to the item code box'], ['Esc', 'Clear the item code box'], ['F4', 'Full screen on / off (any window)'], ['PgUp / PgDn', 'Before Bill / Next Bill'], ['Double-click a title bar', 'Maximise or restore that window']].map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td></tr>`), '') + '<p class="small muted">Some browsers keep F11 for full screen; the UnPark button does the same job.</p>';
    V.about = () => `<div class="panel"><b>STMS POS 1.0</b> for ${esc(S.settings.store_name)}<br><span class="muted">Local-first billing with optional Supabase cloud sync. Data is stored on this computer.</span></div>`;

