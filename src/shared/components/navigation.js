"use strict";
    /* ================= navigation ================= */
    const IC = {
      pos: '<path d="M2 5c3-1 6-1 9 1v14c-3-2-6-2-9-1z" fill="#e8c35a" stroke="#7a4b12"/><path d="M22 5c-3-1-6-1-9 1v14c3-2 6-2 9-1z" fill="#f3dc8c" stroke="#7a4b12"/>',
      dir: '<rect x="4" y="3" width="16" height="18" fill="#1d2b5c" stroke="#0b1230"/>',
      product: '<circle cx="12" cy="6" r="3.6" fill="#1d3a7a"/><path d="M7 21v-8a5 5 0 0 1 10 0v8z" fill="#1d3a7a"/>',
      account: '<rect x="3" y="5" width="18" height="14" rx="1" fill="#3d4f6e"/><rect x="6" y="8" width="12" height="8" fill="#e9eef7"/><path d="M8 11h8M8 13.5h6" stroke="#3d4f6e"/>',
      customers: '<circle cx="9" cy="7.5" r="3" fill="#1d3a7a"/><path d="M3.5 19v-2a4.5 4.5 0 0 1 9 0v2z" fill="#1d3a7a"/><circle cx="16.5" cy="8.5" r="2.3" fill="#2a8fd6"/><path d="M14 19v-1.5a3.5 3.5 0 0 1 6 0V19z" fill="#2a8fd6"/>',
      gst: '<path d="M12 4l7 8-7 8-7-8z" fill="#d2202a" stroke="#7a0a0a"/>',
      tamil: '<path d="M5 21V11M9 21V6M13 21V13M17 21V8" stroke-width="3" stroke="#6a2fd8"/><path d="M9 21V6" stroke="#d2202a" stroke-width="3"/>',
      purchase: '<path d="M6 2h9l4 4v16H6z" fill="#f4f4f4" stroke="#555"/><path d="M8 9h8M8 12h8M8 15h6" stroke="#777"/>',
      ai: '<rect x="3" y="4" width="18" height="16" rx="2" fill="#e8f1ff" stroke="#1f4fa3"/><circle cx="12" cy="11" r="3.5" fill="#1f4fa3"/><path d="M5 17h14" stroke="#d2202a" stroke-width="2"/>',
      receipts: '<rect x="3" y="5" width="18" height="12" fill="#eef" stroke="#333"/><path d="M5 14l4-4 3 3 4-5 3 3" stroke="#d2202a" fill="none" stroke-width="2"/>',
      payments: '<rect x="3" y="5" width="18" height="14" fill="#8f99a4"/><path d="M6 15l4-3 3 2 5-5" stroke="#fff" fill="none" stroke-width="1.5"/>',
      cash: '<circle cx="12" cy="12" r="9" fill="#d81e1e"/><circle cx="12" cy="12" r="4" fill="#ff6b6b"/>',
      exit: '<path d="M5 3h9v18H5z" fill="#2a8fd6"/><path d="M14 12h7M18 9l3 3-3 3" stroke="#1a6c2a" stroke-width="2" fill="none"/>'
    };
    const TOOLBAR = [['pos', 'Billing (POS)'], ['dir', 'Billing (DIR)'], ['product', 'Product'], ['account', 'Account'], ['customers', 'Customers'], ['gst', 'Billing-GST'], ['tamil', 'Billing-Tamil'], ['purchase', 'Purchase'], ['ai', 'Bill Scan'], ['receipts', 'Receipts'], ['payments', 'Payments'], ['cash', 'Cash'], ['!logout', 'Exit', 'exit']];
    const MENUS = [
      ['Master', [['product', 'Product Master'], ['products', 'Product List'], ['account', 'Account Master'], ['customers', 'Customers'], ['suppliers', 'Suppliers'], '-', ['offers', 'Offers & Promotions'], ['employees', 'Users / Employees'], ['hardware', 'Hardware & Devices'], '-', ['setup', 'Settings & Backup']]],
      ['Transaction', [['pos', 'Billing (POS)'], ['dir', 'Billing (DIR)'], ['gst', 'Billing-GST'], ['tamil', 'Billing-Tamil'], ['parked', 'Held (Parked) Bills'], '-', ['po', 'Purchase Orders'], ['purchase', 'Purchase Entry'], ['salesreturn', 'Sales Return'], ['purreturn', 'Purchase Return'], '-', ['receipts', 'Receipts'], ['payments', 'Payments'], ['cash', 'Cash Settlement (Day Close)'], '-', ['adjust', 'Stock Adjustment'], ['expiry', 'Expiry & Batch'], ['ai', 'AI Invoice Scanner']]],
      ['Transaction Reports', [['dashboard', 'Dashboard'], ['bills', 'Bill History'], ['reports', 'Sales Report'], ['gstreport', 'GST Summary'], ['itemsales', 'Product-wise Sales'], ['profit', 'Profit Estimate'], '-', ['stock', 'Stock Report'], ['forecast', 'Inventory & Demand Forecast'], ['moves', 'Stock Movements'], ['purchases', 'Purchase History'], '-', ['credit', 'Credit Outstanding'], ['creditbills', 'Credit Bills'], ['collections', 'Credit Collections'], '-', ['cashbook', 'Cash Book'], ['daysummary', 'Day Summary'], ['expenses', 'Expenses'], ['vouchers', 'Receipt & Payment Vouchers'], ['settlements', 'Cash Settlements'], ['returns', 'Returns History'], '-', ['logins', 'Login / Logout Log']]],
      ['Help', [['shortcuts', 'Keyboard Shortcuts'], ['!fullScreen', 'Full Screen (F4)'], '-', ['!changePw', 'Change My Password'], ['!logout', 'Logout'], '-', ['about', 'About STMS POS']]]
    ];
    let TAB = 'home';
    function go(t) { if (location.hash.slice(1) === t) { route() } else location.hash = t }
    function route() { const h = location.hash.slice(1); TAB = ROUTES[h] ? h : 'home'; if (ROUTES[TAB].admin && SESSION && !isAdmin()) { toast(`Only ADMIN or MANAGER can open ${ROUTES[TAB].t}`, 'bad'); TAB = 'pos'; history.replaceState(null, '', '#pos') } if (!isBilling()) BROWSE = null; const r = ROUTES[TAB]; if (r.sub) SUB[r.sub[0]] = r.sub[1]; render() }
    window.addEventListener('hashchange', route);
    function renderChrome() {
      $('#toolbar').innerHTML = TOOLBAR.map(([k, l, ic]) => `<a href="${k[0] === '!' ? '#' : '#' + k}" ${k[0] === '!' ? `data-act="${k.slice(1)}"` : ''} ${k === TAB ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${IC[ic || k]}</svg><span>${esc(l)}</span></a>`).join('');
      $('#menubar').innerHTML = MENUS.map(([name, items], mi) => `<div><button type="button" aria-haspopup="true" aria-expanded="false" data-menu="${mi}">${esc(name)}</button><div class="drop" id="drop${mi}" role="menu">${items.map(it => it === '-' ? '<hr>' : it[0][0] === '!' ? `<a role="menuitem" href="#" data-act="${it[0].slice(1)}">${esc(it[1])}</a>` : `<a role="menuitem" href="#${it[0]}">${esc(it[1])}</a>`).join('')}</div></div>`).join('');
      $('#appTitle').textContent = `Point Of Sales Billing Software (POS) – STMS 1.0 ——> ${(S.settings.store_name || 'STMS General Stores').toUpperCase()}`;
      $('#userTxt').textContent = 'User: ' + (SESSION ? SESSION.user_name : '–');
      const st = $('#sessTxt'); if (SESSION) { const back = SESSION.trans_date !== realToday(); st.innerHTML = `Counter ${esc(SESSION.counter_no)} – Trans. date <span class="${back ? 'sess-warn' : ''}">${dmy(SESSION.trans_date)}${back ? ' (back-dated)' : ''}</span> – since ${timeOf(SESSION.login_at)}` } else st.textContent = '';
      document.body.classList.toggle('wmax', !!S.settings.win_max || document.body.classList.contains('fs'));
      document.documentElement.dataset.theme = S.settings.theme === 'auto' ? '' : S.settings.theme;
    }
    function closeMenus() { document.querySelectorAll('.drop.open').forEach(d => d.classList.remove('open')); document.querySelectorAll('[data-menu]').forEach(b => b.setAttribute('aria-expanded', 'false')) }
    document.addEventListener('click', e => { const m = e.target.closest('[data-menu]'); if (m) { const d = $('#drop' + m.dataset.menu); const open = d.classList.contains('open'); closeMenus(); if (!open) { d.classList.add('open'); m.setAttribute('aria-expanded', 'true'); d.querySelector('a')?.focus() } return } if (e.target.closest('.drop a') || !e.target.closest('.drop')) closeMenus() }, true);
    function win(title, body, cls) { return `<section class="win ${cls || ''}"><div class="wt"><span>${esc(title)} - <b>${esc((S.settings.store_name || '').toUpperCase())}</b></span><span class="wx"><button type="button" data-act="fullScreen" aria-label="Full screen" title="Full screen (F4)">⛶</button><button type="button" data-act="exitWin" aria-label="Minimise" title="Minimise">▁</button><button type="button" data-act="maxWin" aria-label="${S.settings.win_max ? 'Restore window size' : 'Maximise window'}" title="${S.settings.win_max ? 'Restore' : 'Maximise'}">${S.settings.win_max ? '❐' : '☐'}</button><button type="button" data-act="exitWin" aria-label="Close" class="close">✕</button></span></div><div class="wb">${body}</div></section>` }
    let NEXT_FOCUS = null;
    function render() {
      renderChrome(); hideSugg();
      const r = ROUTES[TAB] || ROUTES.home;
      $('#main').innerHTML = TAB === 'home' ? homeView() : win(r.t, r.v(), r.cls);
      if (r.after) r.after();
      if (NEXT_FOCUS) { const el = document.querySelector(NEXT_FOCUS); NEXT_FOCUS = null; if (el) { el.focus(); if (el.select) el.select() } }
    }
    function relist(id, fn) { const el = document.getElementById(id); if (el) el.innerHTML = fn() }
    function homeView() {
      const td = today(); const ts = liveSales().filter(s => s.date === td);
      return `<div class="home"><div class="homecard"><b>${esc(S.settings.store_name)}</b><br>Today: ${ts.length} bills, ${money(ts.reduce((a, s) => a + s.total, 0))}<br><span class="small">Click <b>Billing (POS)</b> in the toolbar to start billing. ${S.products.length ? '' : '<br>No products yet – <button class="btn sm" data-act="pmOpen">Add your first product</button>'}</span></div></div>`;
    }
    function deskArt() {
      const fl = (cx, cy, r, col) => { let s = ''; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; s += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${col}" stroke-width="1.4" opacity=".75"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2" fill="${col}"/>` } return s };
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3eab0"/><stop offset=".45" stop-color="#d8e2d8"/><stop offset=".75" stop-color="#b8c9ea"/><stop offset="1" stop-color="#7fc79a"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><path d="M1350 900C1340 700 1420 520 1520 380M1460 900c10-200-60-330-160-420M180 900c30-160 120-260 200-300" stroke="#2f7a3a" stroke-width="5" fill="none"/>${fl(1520, 370, 70, '#2d6b35')}${fl(1300, 470, 55, '#2d6b35')}${fl(1450, 620, 60, '#3f8a46')}${fl(380, 590, 50, '#2d6b35')}${fl(240, 700, 40, '#3f8a46')}${fl(1560, 780, 45, '#c9d35a')}${fl(120, 820, 35, '#e0e6a0')}</svg>`;
      $('#main').style.backgroundImage = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
    }

