"use strict";
    async function initStore() {
      try { store.db = await new Promise((res, rej) => { const r = indexedDB.open('stms-general-stores', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) }); store.mode = 'idb' }
      catch (e) { try { localStorage.setItem('stms-t', '1'); localStorage.removeItem('stms-t'); store.mode = 'ls' } catch (_) { store.mode = 'memory' } }
    }
    function kvGet(k) {
      if (store.mode === 'idb') return new Promise(res => { try { const q = store.db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined) } catch (e) { res(undefined) } });
      if (store.mode === 'ls') { try { const v = localStorage.getItem('stms:' + k); return Promise.resolve(v ? JSON.parse(v) : undefined) } catch (e) { return Promise.resolve(undefined) } }
      return Promise.resolve(undefined);
    }
    function kvSet(k, v) {
      if (store.mode === 'idb') return new Promise(res => { try { const tx = store.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(true); tx.onerror = () => res(false); tx.onabort = () => res(false) } catch (e) { res(false) } });
      if (store.mode === 'ls') { try { localStorage.setItem('stms:' + k, JSON.stringify(v)); return Promise.resolve(true) } catch (e) { return Promise.resolve(false) } }
      return Promise.resolve(false);
    }
    const DIRTY = new Set(); let saveT = null;
    function dirty(...keys) { keys.forEach(k => DIRTY.add(k)); clearTimeout(saveT); saveT = setTimeout(flush, 250); if (typeof SYNC !== 'undefined' && keys.some(k => SYNC[k]) && !SYNCING) scheduleSync() }
    async function flush() { const keys = [...DIRTY]; DIRTY.clear(); let ok = true; for (const k of keys) { ok = (await kvSet(k, S[k])) && ok } setSaveStatus(ok) }
    function setSaveStatus(ok) { const t = $('#saveTxt'); if (store.mode === 'memory') t.textContent = 'Not saving – browser storage blocked'; else t.textContent = ok ? 'Saved on this computer' : 'Save failed – export a backup' }
    async function loadAll() {
      for (const k of ['settings', 'draft', ...COLS]) { const v = await kvGet(k); if (v !== undefined && v !== null) S[k] = k === 'settings' ? { ...defaultSettings(), ...v } : v }
      S.draft = { ...emptyDraft(), ...S.draft };
      S.suppliers.forEach((s, i) => { if (!s.code) { s.code = 'S' + String(i + 1).padStart(3, '0'); put('suppliers', s) } });
    }
    function byId(col, id) { return S[col].find(r => r.id === id) }
    function put(col, rec) { const t = nowISO(); rec.updated_at = t; if (!rec.created_at) rec.created_at = t; const i = S[col].findIndex(r => r.id === rec.id); if (i < 0) S[col].push(rec); else S[col][i] = rec; dirty(col); return rec }
    function audit(action, detail) { put('audit', { id: uid(), at: nowISO(), user_name: S.settings.cashier || '', action, detail: String(detail || '') }); if (S.audit.length > 3000) S.audit.splice(0, S.audit.length - 3000) }
