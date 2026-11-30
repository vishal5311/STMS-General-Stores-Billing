"use strict";
    /* =====================================================================
       DEPLOYMENT CONFIG – paste your Supabase project URL and anon public key
       here before uploading to Netlify (Supabase › Project Settings › API).
       The anon key is safe to publish: row level security protects the data.
       Leave blank to type them in Settings › Cloud on each computer instead.
       ===================================================================== */
    const CLOUD = { url: 'https://oqmvbcuemqlqglnqqxtc.supabase.co', anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9xbXZiY3VlbXFscWdsbnFxeHRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwMzEzNjksImV4cCI6MjExMTYwNzM2OX0._hpLo8YbLTQIaYB9d8ZGmsfs-sxyD4m14xDaTMrnPZI' };

    const COLS = ['sessions', 'products', 'customers', 'suppliers', 'accounts', 'sales', 'parked', 'ledger', 'purchases', 'purchase_orders', 'moves', 'batches', 'returns', 'expenses', 'promotions', 'employees', 'devices', 'vouchers', 'settlements', 'audit'];
    const emptyDraft = () => ({ items: [], customer_id: null, discount: '', pay_mode: 'cash', received: '', igst: false });
    const defaultSettings = () => ({ store_name: 'STMS General Stores', address: '', phone: '', gstin: '', bill_prefix: '', next_bill: 1001, next_receipt: 1, next_payment: 1, next_po: 1, counter_no: 1, round_off: true, allow_negative: true, default_credit_limit: 5000, cashier: 'Manager', netprint: false, send_sms: false, supabase_url: '', supabase_key: '', supabase_email: '', last_sync: '', last_sync_msg: '', last_bill: null, theme: 'light', counters: 3, next_bills: {}, cloud: null, pull: {}, store_updated_at: '', store_synced_at: '', auto_sync: true, win_max: false, session_id: null, last_counter: 1, last_user: '', gemini_api_key: '', gemini_model: 'gemini-3.8-flash', billscan_mappings: {} });
    let S = { settings: defaultSettings(), draft: emptyDraft() }; COLS.forEach(c => S[c] = []);
    const store = { mode: 'memory', db: null };

const ROLES = ['Admin', 'Manager', 'Cashier', 'Stock keeper', 'Helper'];
const ADMIN_ROLES = ['Admin', 'Owner', 'Manager'];
