"use strict";
    /* ================= login / logout ================= */
    const isAdmin = () => !!SESSION && ADMIN_ROLES.includes(SESSION.role);
    function needAdmin(what) { if (isAdmin()) return true; toast(`Only ADMIN or MANAGER can ${what}. Ask them to log in.`, 'bad'); return false }
    function sha256hex(m) {
      const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
      const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]); const l = m.length, nb = ((l + 9 + 63) >> 6) << 6; const b = new Uint8Array(nb); b.set(m); b[l] = 0x80; const dv = new DataView(b.buffer); dv.setUint32(nb - 4, (l * 8) >>> 0); dv.setUint32(nb - 8, Math.floor(l * 8 / 4294967296));
      const W = new Uint32Array(64); const r = (x, n) => (x >>> n) | (x << (32 - n));
      for (let o = 0; o < nb; o += 64) {
        for (let i = 0; i < 16; i++)W[i] = dv.getUint32(o + i * 4); for (let i = 16; i < 64; i++) { const s0 = r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3), s1 = r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10); W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0 }
        let a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
        for (let i = 0; i < 64; i++) { const S1 = r(e, 6) ^ r(e, 11) ^ r(e, 25), ch = (e & f) ^ (~e & g), t1 = (h + S1 + ch + K[i] + W[i]) >>> 0, S0 = r(a, 2) ^ r(a, 13) ^ r(a, 22), mj = (a & bb) ^ (a & c) ^ (bb & c), t2 = (S0 + mj) >>> 0; h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = bb; bb = a; a = (t1 + t2) >>> 0 }
        H[0] += a; H[1] += bb; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h
      }
      return [...H].map(x => x.toString(16).padStart(8, '0')).join('')
    }
    async function makeHash(pw) { const salt = uid(); if (window.crypto && crypto.subtle) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']); const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 120000, hash: 'SHA-256' }, k, 256); return { salt, hash: 'pbkdf2$120000$' + [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') } } return { salt, hash: 'sha256$' + sha256hex(new TextEncoder().encode(salt + ':' + pw)) } }
    async function checkPw(u, pw) {
      const h = u.pass_hash || ''; if (!h) return false; if (h.startsWith('pbkdf2$')) { if (!(window.crypto && crypto.subtle)) throw new Error('This browser cannot check passwords. Open the app over https.'); const [, it, hex] = h.split('$'); const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']); const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(u.pass_salt), iterations: +it, hash: 'SHA-256' }, k, 256); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') === hex }
      const plain = h.startsWith('sha256$') ? h.slice(7) : h; return (await hashPw(pw, u.pass_salt)) === plain
    }
    async function setPw(u, pw) { const r = await makeHash(pw); u.pass_salt = r.salt; u.pass_hash = r.hash }
    async function hashPw(pw, salt) { const data = new TextEncoder().encode(salt + ':' + pw); try { if (window.crypto && crypto.subtle) { const b = await crypto.subtle.digest('SHA-256', data); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') } } catch (e) { } return sha256hex(data) }
    function seedRow(col, rec) { rec.created_at = rec.updated_at = '2000-01-01T00:00:00.000Z'; S[col].push(rec); dirty(col) }
    function ensureUsers() {
      const m = S.employees.find(e => e.name === 'Manager'); if (m) { m.name = 'MANAGER'; put('employees', m) }
      [['ADMIN', 'Admin'], ['COUNTER1', 'Cashier'], ['COUNTER2', 'Cashier'], ['COUNTER3', 'Cashier'], ['MANAGER', 'Manager']].forEach(([n, r], i) => { if (!S.employees.some(e => e.name.toUpperCase() === n)) seedRow('employees', { id: '5a5a0000-0000-4000-8000-00000000000' + (i + 1), name: n, role: r, phone: '', active: true }) });
    }
    const fmtDur = min => { min = Math.max(0, Math.round(min)); const h = Math.floor(min / 60), m = min % 60; return h ? `${h} h ${m} min` : `${m} min` };
    function sessStats(x) { const end = x.logout_at || nowISO(); const L = S.sales.filter(s => s.status !== 'cancelled' && s.cashier === x.user_name && String(s.counter_no) === String(x.counter_no) && s.created_at >= x.login_at && s.created_at <= end); return { bills: L.length, sales_total: r2(L.reduce((a, s) => a + s.total, 0)), cash_total: r2(L.filter(s => baseMode(s.pay_mode) === 'cash').reduce((a, s) => a + s.paid_at_sale, 0)) } }
    function closeSession(x, reason, at) { x.logout_at = at || nowISO(); x.duration_min = Math.max(0, Math.round((new Date(x.logout_at) - new Date(x.login_at)) / 60000)); Object.assign(x, sessStats(x)); x.end_reason = reason; x.status = 'closed'; put('sessions', x) }
    function closeStale(exceptId) { S.sessions.filter(x => x.status === 'open' && x.id !== exceptId).forEach(x => { closeSession(x, 'not logged out', x.last_active || x.login_at); audit('Session closed', `${x.user_name} counter ${x.counter_no} – not logged out`) }) }
    const LG = { fails: 0, until: 0 };
    function lgUserChanged() {
      const u = S.employees.find(e => e.name === $('#lgUser').value); const first = u && !u.pass_hash;
      document.querySelectorAll('.lgnew').forEach(el => el.hidden = !first); $('#lgPass').hidden = first; $('#lgPassL').hidden = first;
      $('#lgMsg').textContent = first ? `First login for ${u.name}: create a password (at least 4 characters).` : ''; (first ? $('#lgNew1') : $('#lgPass')).value = ''
    }
    function showLogin(msg) {
      SESSION = null; document.body.classList.add('locked'); closeModal(); hideSugg(); if ($('#ask').open) $('#ask').close();
      $('#lgStore').textContent = (S.settings.store_name || 'STMS General Stores').toUpperCase();
      $('#lgDate').value = realToday(); $('#lgDate').max = realToday();
      const n = Math.max(1, num(S.settings.counters) || 3); $('#lgCounter').innerHTML = Array.from({ length: n }, (_, i) => opt(i + 1, 'Counter' + (i + 1), S.settings.last_counter || 1)).join('');
      const us = S.employees.filter(e => e.active !== false).sort((a, b) => a.name.localeCompare(b.name));
      $('#lgUser').innerHTML = '<option value="">– select –</option>' + us.map(e => opt(e.name, e.name, '')).join('');
      ['lgPass', 'lgNew1', 'lgNew2'].forEach(i => $('#' + i).value = ''); lgUserChanged(); $('#lgMsg').textContent = msg || '';
      $('#login').hidden = false; $('#lgUser').focus();
    }
    async function doLogin(ev) {
      ev.preventDefault(); const msg = t => { $('#lgMsg').textContent = t };
      if (Date.now() < LG.until) { msg(`Too many wrong passwords. Try again in ${Math.ceil((LG.until - Date.now()) / 1000)} seconds.`); return }
      const u = S.employees.find(e => e.name === $('#lgUser').value && e.active !== false); if (!u) { msg('Select your user name.'); $('#lgUser').focus(); return }
      const td = $('#lgDate').value; const counter = parseInt($('#lgCounter').value, 10) || 1;
      if (!td) { msg('Enter the transaction date.'); return }
      if (td > realToday()) { msg('Trans. Date cannot be in the future.'); $('#lgDate').focus(); return }
      if (td < realToday() && !ADMIN_ROLES.includes(u.role)) { msg(`Only ADMIN or MANAGER can log in with an earlier date. ${u.name} must use today, ${dmy(realToday())}.`); $('#lgDate').focus(); return }
      if (daysBetween(td, realToday()) > 31) { msg('Trans. Date can be at most 31 days back.'); return }
      if (!u.pass_hash) { const a = $('#lgNew1').value, b = $('#lgNew2').value; if (a.length < 4) { msg('Create a password with at least 4 characters.'); $('#lgNew1').focus(); return } if (a !== b) { msg('The two passwords do not match.'); $('#lgNew2').focus(); return } await setPw(u, a); audit('Password created', u.name) }
      else { let okPw = false; try { okPw = await checkPw(u, $('#lgPass').value) } catch (er) { msg(er.message); return } if (okPw && !String(u.pass_hash).startsWith('pbkdf2$') && window.crypto && crypto.subtle) await setPw(u, $('#lgPass').value); if (!okPw) { LG.fails++; put('audit', { id: uid(), at: nowISO(), user_name: u.name, action: 'Login failed', detail: `Counter ${counter} – wrong password (${LG.fails})` }); if (LG.fails >= 5) { LG.until = Date.now() + 60000; LG.fails = 0; msg('Wrong password 5 times. Login is locked for 1 minute.') } else msg(`Wrong password for ${u.name}.`); $('#lgPass').select(); return } }
      LG.fails = 0; closeStale(null);
      const t = nowISO(); const x = { id: uid(), user_name: u.name, role: u.role, counter_no: counter, trans_date: td, login_at: t, last_active: t, logout_at: null, duration_min: 0, bills: 0, sales_total: 0, cash_total: 0, end_reason: '', status: 'open' };
      put('sessions', x); u.last_login = t; put('employees', u);
      Object.assign(S.settings, { cashier: u.name, counter_no: counter, session_id: x.id, last_counter: counter, last_user: u.name }); dirty('settings');
      SESSION = x; audit('Login', `${u.name} – counter ${counter} – trans. date ${dmy(td)}`);
      $('#login').hidden = true; document.body.classList.remove('locked');
      toast(`Welcome ${u.name} – Counter ${counter}${td !== realToday() ? ` – back-dated to ${dmy(td)}` : ''}`, td !== realToday() ? 'warn' : 'ok');
      if (!location.hash || location.hash === '#home') history.replaceState(null, '', '#pos'); route();
      if (cloudReady()) syncNow({ silent: true });
    }
    async function logout(reason) {
      if (!SESSION) return;
      if (reason !== 'auto') {
        const unsaved = !BROWSE && S.draft.items.length && !S.draft.edit_id;
        if (unsaved) { const v = await ask(`The bill on screen is not saved.\nHold it so it can be restored later?`, { title: 'Logout', buttons: [['Cancel', null], ['Log out without holding', 'keep'], ['Hold and log out', 'hold']] }); if (!v) return; if (v === 'hold') parkDraft() }
        else if (!await ask(`Log out ${SESSION.user_name} from Counter ${SESSION.counter_no}?`, { title: 'Logout', ok: 'Logout' })) return;
        if (S.draft.edit_id) { S.draft = emptyDraft(); dirty('draft') }
      }
      const x = SESSION; closeSession(x, reason || 'logout'); audit('Logout', `${x.user_name} – counter ${x.counter_no} – ${fmtDur(x.duration_min)} – ${x.bills} bills – ${money(x.sales_total)}`);
      S.settings.session_id = null; dirty('settings'); BROWSE = null; flush();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); document.body.classList.remove('fs');
      showLogin(`${x.user_name} logged out.\nWorked ${fmtDur(x.duration_min)} – ${x.bills} bills – ${money(x.sales_total)} (cash ${money(x.cash_total)}).`);
    }
    let lastTouch = 0;
    function touchSession() { if (!SESSION) return; const n = Date.now(); if (n - lastTouch < 30000) return; lastTouch = n; SESSION.last_active = new Date(n).toISOString(); put('sessions', SESSION) }
    ['keydown', 'click'].forEach(ev => document.addEventListener(ev, touchSession, true));
    window.addEventListener('pagehide', () => { if (SESSION) { SESSION.last_active = nowISO(); put('sessions', SESSION); flush() } });
    function resumeOrLogin() {
      const x = S.settings.session_id && byId('sessions', S.settings.session_id);
      const fresh = x && x.status === 'open' && ymd(new Date(x.login_at)) === realToday() && Date.now() - new Date(x.last_active || x.login_at) < 15 * 60000 && S.employees.some(e => e.name === x.user_name && e.active !== false);
      closeStale(fresh ? x.id : null);
      if (fresh) { SESSION = x; Object.assign(S.settings, { cashier: x.user_name, counter_no: x.counter_no }); $('#login').hidden = true; document.body.classList.remove('locked'); toast(`Welcome back ${x.user_name}`); return true }
      S.settings.session_id = null; dirty('settings'); showLogin(); return false;
    }
    function loginsView() {
      const d0 = FILTER.lgDate || realToday(), d = d0 === '*' ? '' : d0, u = FILTER.lgUser || '';
      const L = S.sessions.filter(x => (!d || x.trans_date === d || ymd(new Date(x.login_at)) === d) && (!u || x.user_name === u)).sort((a, b) => b.login_at.localeCompare(a.login_at));
      const rows = L.map(x => {
        const live = x.status === 'open'; const st = live ? sessStats(x) : x; const dur = live ? (Date.now() - new Date(x.login_at)) / 60000 : x.duration_min;
        return `<tr><td><b>${esc(x.user_name)}</b></td><td>${esc(x.role || '')}</td><td class="num">${esc(x.counter_no)}</td><td>${dmy(x.trans_date)}${x.trans_date !== ymd(new Date(x.login_at)) ? ' <span class="chip warn">back-dated</span>' : ''}</td><td>${fmtDT(x.login_at)}</td><td>${live ? '<span class="chip ok">Logged in</span>' : fmtDT(x.logout_at)}</td><td class="num">${fmtDur(dur)}</td><td class="num">${st.bills}</td><td class="num">${money(st.sales_total)}</td><td class="num">${money(st.cash_total)}</td><td>${live ? '–' : x.end_reason === 'not logged out' ? '<span class="chip bad">Not logged out</span>' : esc(x.end_reason)}</td></tr>`
      });
      const tot = {}; L.forEach(x => { const live = x.status === 'open'; const st = live ? sessStats(x) : x; const k = x.user_name; tot[k] = tot[k] || { min: 0, bills: 0, sales: 0, n: 0 }; tot[k].n++; tot[k].min += live ? (Date.now() - new Date(x.login_at)) / 60000 : x.duration_min; tot[k].bills += st.bills; tot[k].sales += st.sales_total });
      const fails = S.audit.filter(a => a.action === 'Login failed' && (!d || ymd(new Date(a.at)) === d) && (!u || a.user_name === u)).sort((a, b) => b.at.localeCompare(a.at));
      return `<div class="row" style="margin-bottom:10px"><label class="f">Date<input type="date" data-filter="lgDate" data-rerender="1" value="${esc(d)}"></label><label class="f">User<select data-filter="lgUser" data-rerender="1"><option value="">All users</option>${S.employees.map(e => opt(e.name, e.name, u)).join('')}</select></label><button class="btn sm" data-act="lgAll">All dates</button></div>
  <div class="tiles">${Object.entries(tot).map(([k, v]) => `<div class="tile"><div class="v">${fmtDur(v.min)}</div><div class="l">${esc(k)} – ${v.n} login${v.n > 1 ? 's' : ''}, ${v.bills} bills, ${money(v.sales)}</div></div>`).join('') || '<div class="tile"><div class="v">0</div><div class="l">No logins for this filter</div></div>'}</div>
  ${table(['User', 'Role', '#Counter', 'Trans. date', 'Login', 'Logout', '#Duration', '#Bills', '#Sales', '#Cash', 'Ended by'], rows, 'No logins for this filter.')}
  <h3>Failed login attempts</h3>${table(['Time', 'User', 'Detail'], fails.slice(0, 100).map(a => `<tr><td>${fmtDT(a.at)}</td><td>${esc(a.user_name)}</td><td>${esc(a.detail)}</td></tr>`), 'No failed attempts.')}
  <p class="small muted">Bills and sales count the bills each user saved on that counter between login and logout. “Not logged out” means the computer was closed without Logout; the time is taken up to the user's last activity.</p>`;
    }
    async function toggleFull() {
      const on = !document.body.classList.contains('fs'); document.body.classList.toggle('fs', on);
      try { if (on) { if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen() } else if (document.fullscreenElement) await document.exitFullscreen() } catch (e) { }
      syncFull()
    }
    function syncFull() { const on = document.body.classList.contains('fs'); document.body.classList.toggle('wmax', on || !!S.settings.win_max); const b = $('#fsBtn'); if (b) b.textContent = on ? '⛶ Exit full screen (F4)' : '⛶ Full screen (F4)'; if (isBilling() && !$('#modal').open) setTimeout(() => { if (!document.activeElement || document.activeElement === document.body || document.activeElement.tagName === 'BUTTON') focusEntry() }, 50) }
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('fs')) { document.body.classList.remove('fs'); syncFull() } });

