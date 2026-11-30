"use strict";
    /* ================= helpers ================= */
    const $ = s => document.querySelector(s);
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const r2 = n => Math.round((+n || 0) * 100) / 100;
    const r3 = n => Math.round((+n || 0) * 1000) / 1000;
    const money = n => '₹' + r2(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const amt = n => r2(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const fq = n => String(r3(n));
    const uid = () => { try { if (crypto.randomUUID) return crypto.randomUUID() } catch (e) { } return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16) }) };
    const nowISO = () => new Date().toISOString();
    const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    let SESSION = null;
    const realToday = () => ymd(new Date());
    const today = () => SESSION && SESSION.trans_date ? SESSION.trans_date : realToday();
    const dmy = s => s ? s.split('-').reverse().join('-') : '';
    const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
    const fmtDT = iso => iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    const fmtD = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
    const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0 };
    const drcr = b => amt(Math.abs(b)) + ' ' + (b >= 0 ? 'Dr' : 'Cr');


    const SUB = {}; const FILTER = {};
    function subtabs(tab, list) { const c = SUB[tab] || list[0][0]; return `<div class="subtabs" role="tablist">${list.map(([k, l]) => `<button role="tab" aria-selected="${k === c}" data-act="sub" data-tab="${tab}" data-k="${k}">${esc(l)}</button>`).join('')}</div>` }
    const curSub = (tab, def) => SUB[tab] || def;
    const custName = id => { const c = byId('customers', id); return c ? c.name : 'Walk-in' };
    const supName = id => { const s = byId('suppliers', id); return s ? s.name : 'Cash Account' };
    const custLabel = c => `${c.name} (${c.phone || c.code})`;
    const qb = (act, label, extra = '') => `<button type="button" class="qb ${extra.cls || ''}" data-act="${act}" ${extra.dis ? 'disabled' : ''} ${extra.title ? `title="${esc(extra.title)}"` : ''} ${extra.data || ''}>${label}</button>`;
    const u = (s) => `<u>${s[0]}</u>${s.slice(1)}`;

