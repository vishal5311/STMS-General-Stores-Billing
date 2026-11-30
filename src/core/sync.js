"use strict";
    /* ================= Supabase sync ================= */
    const TS = ['created_at', 'updated_at'];
    const SYNC = {
      suppliers: ['suppliers', ['id', 'code', 'name', 'phone', 'address', 'gstin', 'balance', ...TS]],
      customers: ['customers', ['id', 'code', 'name', 'phone', 'address', 'gstin', 'credit_limit', 'balance', ...TS]],
      accounts: ['accounts', ['id', 'code', 'name', 'grp', 'phone', 'address', 'gstin', 'balance', ...TS]],
      products: ['products', ['id', 'code', 'barcode', 'name', 'name_ta', 'category', 'brand', 'unit', 'mrp', 'price', 'wholesale_price', 'disc_pct', 'cost', 'gst', 'hsn', 'rack', 'supplier_id', 'stock', 'min_stock', 'free_item', 'free_qty', 'sticker_size', 'pack_date', 'exp_date', 'price_per_gram', 'active', ...TS]],
      sales: ['sales', ['id', 'bill_no', 'date', 'invoice_type', 'igst', 'counter_no', 'customer_id', 'customer_name', 'items', 'subtotal', 'discount', 'round_off', 'tax', 'total', 'paid', 'paid_at_sale', 'balance_due', 'pay_mode', 'cashier', 'status', ...TS]],
      parked: ['parked_bills', ['id', 'label', 'draft', 'cashier', 'status', ...TS]],
      ledger: ['ledger_entries', ['id', 'date', 'party_type', 'party_id', 'kind', 'ref', 'debit', 'credit', 'mode', 'note', ...TS]],
      purchases: ['purchases', ['id', 'inv_no', 'date', 'ptype', 'supplier_id', 'supplier_name', 'tax_mode', 'items', 'sub_total', 'disc_amt', 'gst_amt', 'packing', 'total', 'paid', 'due', 'pay_mode', ...TS]],
      moves: ['stock_movements', ['id', 'date', 'product_id', 'product_name', 'qty', 'kind', 'ref', 'note', ...TS]],
      batches: ['batches', ['id', 'product_id', 'batch_no', 'expiry', 'qty', 'purchase_id', ...TS]],
      returns: ['returns', ['id', 'date', 'kind', 'ref', 'party_id', 'party_name', 'items', 'total', 'refund_mode', ...TS]],
      expenses: ['expenses', ['id', 'date', 'category', 'amount', 'mode', 'note', 'deleted', ...TS]],
      promotions: ['promotions', ['id', 'name', 'type', 'value', 'scope', 'target', 'starts', 'ends', 'active', 'deleted', ...TS]],
      employees: ['employees', ['id', 'name', 'role', 'phone', 'active', 'pass_hash', 'pass_salt', 'last_login', ...TS]],
      vouchers: ['vouchers', ['id', 'voucher_no', 'kind', 'date', 'pay_type', 'lines', 'total', 'user_name', ...TS]],
      settlements: ['settlements', ['id', 'date', 'counter_no', 'user_name', 'denominations', 'counted', 'opening', 'cash_out', 'cash_receipts', 'noncash', 'total_sales', 'difference', 'summary', ...TS]],
      sessions: ['sessions', ['id', 'user_name', 'role', 'counter_no', 'trans_date', 'login_at', 'last_active', 'logout_at', 'duration_min', 'bills', 'sales_total', 'cash_total', 'end_reason', 'status', ...TS]],
      audit: ['audit_logs', ['id', 'at', 'user_name', 'action', 'detail', ...TS]]
    };
    const cloudCfg = () => { const url = (CLOUD.url || S.settings.supabase_url || '').trim().replace(/\/+$/, ''); const key = (CLOUD.anonKey || S.settings.supabase_key || '').trim(); return /^https:\/\//.test(url) && key ? { url, key } : null };
    const cloudReady = () => !!(cloudCfg() && S.settings.cloud && S.settings.cloud.refresh_token);
    let CLOUD_STATE = { st: 'off', msg: '' };
    function setCloud(st, msg) {
      CLOUD_STATE = { st, msg: msg || '' }; const el = $('#cloudTxt'); if (!el) return; const pending = Object.keys(SYNC).reduce((a, c) => a + S[c].filter(r => !r.synced_at || r.updated_at > r.synced_at).length, 0);
      el.textContent = st === 'off' ? 'Cloud: not connected' : st === 'syncing' ? 'Cloud: syncing…' : st === 'offline' ? `Cloud: offline – ${pending} waiting` : st === 'error' ? 'Cloud: sync failed' : `Cloud: synced ${S.settings.last_sync ? timeOf(S.settings.last_sync) : ''}${pending ? ` – ${pending} waiting` : ''}`; el.className = st === 'error' ? 'sess-warn' : ''; el.title = msg || ''
    }
    async function authCall(path, body) { const c = cloudCfg(); const r = await fetch(c.url + '/auth/v1/' + path, { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error_description || j.msg || j.message || j.error || ('Sign-in failed (' + r.status + ')')); return j }
    function saveAuth(j) { const old = S.settings.cloud || {}; S.settings.cloud = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (num(j.expires_in) || 3600) * 1000, email: (j.user && j.user.email) || old.email || '', user_id: (j.user && j.user.id) || old.user_id || '' }; dirty('settings') }
    async function cloudSignIn(email, password) { if (!cloudCfg()) throw new Error('Enter the Supabase project URL and anon key first'); const j = await authCall('token?grant_type=password', { email, password }); saveAuth(j); S.settings.supabase_email = email; dirty('settings') }
    async function getToken() {
      const a = S.settings.cloud; if (!a || !a.refresh_token) return null; if (a.access_token && a.expires_at - 60000 > Date.now()) return a.access_token;
      try { const j = await authCall('token?grant_type=refresh_token', { refresh_token: a.refresh_token }); saveAuth(j); return j.access_token } catch (e) { if (e instanceof TypeError) throw e; S.settings.cloud = null; dirty('settings'); throw new Error('Cloud sign-in expired. Sign in again in Settings › Cloud.') }
    }
    const TS_COL = c => c === 'at' || c.endsWith('_at') || c === 'last_login';
    function mergeRemote(col, row) {
      const cols = SYNC[col][1]; const rec0 = {}; cols.forEach(c => { let v = row[c]; if (v != null && TS_COL(c) && typeof v === 'string') v = new Date(v).toISOString(); if (v != null && typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) && NUM_COLS.has(c)) v = +v; rec0[c] = v });
      const i = S[col].findIndex(r => r.id === rec0.id); const local = i >= 0 ? S[col][i] : null; const pending = local && (!local.synced_at || local.updated_at > local.synced_at);
      if (local && pending && local.updated_at > rec0.updated_at) return false;
      if (local && !pending && local.updated_at === rec0.updated_at) return false;
      const rec = { ...(local || {}), ...rec0, synced_at: rec0.updated_at }; if (i >= 0) S[col][i] = rec; else S[col].push(rec);
      if (SESSION && col === 'sessions' && rec.id === SESSION.id) SESSION = rec; return true
    }
    const NUM_COLS = new Set(['mrp', 'price', 'wholesale_price', 'disc_pct', 'cost', 'gst', 'stock', 'min_stock', 'free_qty', 'price_per_gram', 'credit_limit', 'balance', 'subtotal', 'discount', 'round_off', 'tax', 'total', 'paid', 'paid_at_sale', 'balance_due', 'debit', 'credit', 'sub_total', 'disc_amt', 'gst_amt', 'packing', 'due', 'qty', 'amount', 'value', 'counted', 'opening', 'cash_out', 'cash_receipts', 'noncash', 'total_sales', 'difference', 'sales_total', 'cash_total', 'counter_no', 'voucher_no', 'duration_min', 'bills']);
    function recomputeDerived() {
      const st = {}; S.moves.forEach(m => { st[m.product_id] = (st[m.product_id] || 0) + num(m.qty) }); S.products.forEach(p => { p.stock = r3(st[p.id] || 0) });
      const bal = {}; S.ledger.forEach(l => { const k = l.party_type + ':' + l.party_id; bal[k] = (bal[k] || 0) + num(l.debit) - num(l.credit) });
      S.customers.forEach(c => c.balance = r2(bal['customer:' + c.id] || 0)); S.suppliers.forEach(x => x.balance = r2(-(bal['supplier:' + x.id] || 0))); S.accounts.forEach(a => a.balance = r2(bal['account:' + a.id] || 0));
      const seen = {}; S.employees.slice().sort((a, b) => (b.pass_hash ? 1 : 0) - (a.pass_hash ? 1 : 0) || String(a.created_at).localeCompare(String(b.created_at))).forEach(e => { const k = e.name.toUpperCase(); if (seen[k] && e.active !== false) { e.active = false; put('employees', e) } seen[k] = 1 });
      dirty('products', 'customers', 'suppliers', 'accounts')
    }
    const PUSH_DEFAULT = { deleted: false, active: true, igst: false, invoice_type: 'pos', status: 'completed', unit: 'pcs', role: 'Cashier', ptype: 'cash', tax_mode: 'exclude', items: [], lines: [], draft: {} };
    const STORE_FIELDS = ['store_name', 'address', 'phone', 'gstin', 'round_off', 'allow_negative', 'default_credit_limit', 'counters'];
    let SYNCING = false, syncT = null;
    function scheduleSync() { if (!cloudReady() || !S.settings.auto_sync) return; clearTimeout(syncT); syncT = setTimeout(() => syncNow({ silent: true }), 20000) }
    let SYNC_P = null, SYNC_AGAIN = null;
    function syncNow(o = {}) {
      if (SYNC_P) { SYNC_AGAIN = SYNC_AGAIN && !SYNC_AGAIN.silent ? SYNC_AGAIN : o; return SYNC_P }
      SYNC_P = (async () => { let job = o; try { while (job) { SYNC_AGAIN = null; await syncOnce(job); job = SYNC_AGAIN } } finally { SYNC_P = null } })(); return SYNC_P
    }
    async function syncOnce(o = {}) {
      const c = cloudCfg();
      if (!c || !cloudReady()) { setCloud('off'); if (!o.silent) toast('Connect this computer to the cloud first (Settings › Cloud)', 'warn'); return }
      if (!navigator.onLine) { setCloud('offline'); if (!o.silent) toast('No internet. Everything stays saved here and syncs when you are back online.', 'warn'); return }
      SYNCING = true; setCloud('syncing'); let pushed = 0, pulled = 0;
      try {
        const tok = await getToken(); const H = { apikey: c.key, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' };
        const req = async (url, opt) => { const r = await fetch(url, { ...opt, headers: { ...H, ...(opt && opt.headers || {}) } }); if (!r.ok) { const t = await r.text(); if (r.status === 401 || r.status === 403 || /row-level security/i.test(t)) throw new Error('The cloud refused access. Add this store login to store_members in Supabase (see the SQL file).'); throw new Error(url.split('/rest/v1/')[1].split('?')[0] + ': ' + r.status + ' ' + t.slice(0, 180)) } return r };
        for (const [col, [tbl, cols]] of Object.entries(SYNC)) {
          const rows = S[col].filter(r => !r.synced_at || r.updated_at > r.synced_at);
          for (let i = 0; i < rows.length; i += 300) {
            const chunk = rows.slice(i, i + 300);
            const body = chunk.map(r => Object.fromEntries(cols.map(k => [k, r[k] === undefined || r[k] === null ? (k in PUSH_DEFAULT ? PUSH_DEFAULT[k] : null) : (r[k] === '' && /(_id|expiry|starts|ends|date|_at)$/.test(k)) ? null : (typeof r[k] === 'number' && !isFinite(r[k])) ? 0 : r[k]])));
            await req(c.url + '/rest/v1/' + tbl + '?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(body) });
            const ts = nowISO(); chunk.forEach(r => r.synced_at = ts); pushed += chunk.length; dirty(col)
          }
        }
        if (S.settings.store_updated_at && S.settings.store_updated_at > (S.settings.store_synced_at || '')) {
          const row = { id: 'store', updated_at: S.settings.store_updated_at }; STORE_FIELDS.forEach(k => row[k] = S.settings[k]);
          await req(c.url + '/rest/v1/store_settings?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([row]) }); S.settings.store_synced_at = S.settings.store_updated_at
        }
        S.settings.pull = S.settings.pull || {};
        for (const [col, [tbl]] of Object.entries(SYNC)) {
          let cur = S.settings.pull[tbl] || '1970-01-01T00:00:00Z';
          for (; ;) {
            const r = await req(`${c.url}/rest/v1/${tbl}?select=*&server_ts=gt.${encodeURIComponent(cur)}&order=server_ts.asc&limit=1000`, { method: 'GET' }); const rows = await r.json();
            rows.forEach(x => { if (mergeRemote(col, x)) pulled++ }); if (rows.length) { cur = rows[rows.length - 1].server_ts; dirty(col) } if (rows.length < 1000) break
          }
          S.settings.pull[tbl] = cur
        }
        const sr = await (await req(c.url + '/rest/v1/store_settings?id=eq.store&select=*', { method: 'GET' })).json();
        if (sr[0]) { const rs = sr[0]; const ru = new Date(rs.updated_at).toISOString(); if (ru > (S.settings.store_updated_at || '')) { STORE_FIELDS.forEach(k => { if (rs[k] != null) S.settings[k] = NUM_COLS.has(k) || k === 'default_credit_limit' || k === 'counters' ? num(rs[k]) : rs[k] }); S.settings.store_updated_at = ru; S.settings.store_synced_at = ru } }
        if (pulled) { recomputeDerived(); bumpBillNumbers() }
        S.settings.last_sync = nowISO(); S.settings.last_sync_msg = `${pushed} sent, ${pulled} received`; dirty('settings'); await flush(); setCloud('ok');
        if (!o.silent) toast(`Cloud sync complete – ${pushed} sent, ${pulled} received`);
        if (pulled) {
          const a = document.activeElement; const busy = isBilling() && ((S.draft.items.length && a && a.matches && a.matches('input')) || (a && a.id === 'entry' && a.value));
          if (document.body.classList.contains('locked')) { if (!$('#lgPass').value && !$('#lgNew1').value) showLogin($('#lgMsg').textContent) } else if (!busy && !$('#modal').open) render()
        }
      } catch (e) { const m = e instanceof TypeError ? 'Could not reach the cloud. Check the internet connection.' : e.message; S.settings.last_sync_msg = m; dirty('settings'); setCloud(e instanceof TypeError ? 'offline' : 'error', m); if (!o.silent) toast(m, 'bad') }
      finally { SYNCING = false }
    }
    setInterval(() => { if (SESSION && cloudReady() && S.settings.auto_sync) syncNow({ silent: true }) }, 180000);
    window.addEventListener('online', () => { if (cloudReady()) syncNow({ silent: true }) });
    function cloudPanel() {
      const a = S.settings.cloud; const fixed = !!(CLOUD.url && CLOUD.anonKey);
      const errNote = CLOUD_STATE.st === 'error' && S.settings.last_sync_msg ? `<p class="lgmsg" style="margin-top:6px">${esc(S.settings.last_sync_msg)}</p>` : '';
      return `${fixed ? `<p class="small">Project: <b>${esc(CLOUD.url)}</b></p>` : `<div class="formgrid"><label class="f wide">Supabase project URL<input id="cfUrl" value="${esc(S.settings.supabase_url)}" placeholder="https://your-project.supabase.co"></label><label class="f wide">Anon public key<input id="cfKey" value="${esc(S.settings.supabase_key)}"></label></div>`}
  ${a && a.refresh_token ? `<p>Connected as <b>${esc(a.email || 'store user')}</b>. ${esc(S.settings.last_sync ? 'Last sync ' + fmtDT(S.settings.last_sync) + (S.settings.last_sync_msg ? ' – ' + S.settings.last_sync_msg : '') : 'Not synced yet.')}</p>${errNote}
   <div class="row"><label class="chk"><input type="checkbox" id="cfAuto" ${S.settings.auto_sync ? 'checked' : ''}> Sync automatically (every 3 minutes and after changes)</label></div>
   <div class="actions"><button type="button" class="btn quiet" data-act="cloudOut">Disconnect</button><button type="button" class="btn" data-act="cloudSync">Sync now</button></div>`
          : `<form data-form="cloudIn"><div class="formgrid" style="margin-top:8px"><label class="f">Store login email<input id="cfEmail" type="email" value="${esc(S.settings.supabase_email || '')}" autocomplete="username" required></label><label class="f">Password<input id="cfPass" type="password" autocomplete="current-password" required></label></div>
   <p id="cfMsg" class="lgmsg" role="alert" style="margin:6px 0 0">${CLOUD_STATE.st === 'error' && S.settings.last_sync_msg ? esc(S.settings.last_sync_msg) : ''}</p>
   <div class="actions"><button type="submit" id="cfBtn" class="btn">Connect and sync</button></div></form>`}
  <p class="small muted">Every counter computer signs in with the same store login. Bills, products, stock, customers and users are shared through the cloud. Billing keeps working offline and catches up when the internet returns.</p>`}
    async function connectCloud() {
      const u = $('#cfUrl'), k = $('#cfKey'); if (u) { S.settings.supabase_url = u.value.trim(); S.settings.supabase_key = k.value.trim(); dirty('settings') }
      const email = ($('#cfEmail')?.value || '').trim(), pw = $('#cfPass')?.value || '';
      const msg = $('#cfMsg'), btn = $('#cfBtn');
      if (msg) msg.textContent = '';
      if (!email || !pw) { const m = 'Enter the store login email and password'; if (msg) msg.textContent = m; toast(m, 'bad'); return }
      try {
        if (btn) { btn.disabled = true; btn.textContent = 'Connecting…'; }
        setCloud('syncing');
        await cloudSignIn(email, pw);
        await flush();
        if ($('#cfPass')) $('#cfPass').value = '';
        if (btn) btn.textContent = 'Syncing…';
        await syncNow();
        if (CLOUD_STATE.st === 'error') {
          if (msg) msg.textContent = S.settings.last_sync_msg || 'Sync failed';
          return;
        }
        toast('Connected and synced with Supabase');
        if ($('#modal').open) closeModal();
      } catch (e) {
        const err = e instanceof TypeError ? 'Could not reach Supabase. Check the URL and the internet connection.' : e.message;
        setCloud('error', err);
        if (msg) msg.textContent = err;
        toast(err, 'bad');
        return;
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Connect and sync'; }
      }
      if (!document.body.classList.contains('locked')) render()
    }

