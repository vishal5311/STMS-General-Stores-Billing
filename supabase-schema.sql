-- =====================================================================
--  STMS GENERAL STORES – POS  ·  Supabase database schema (final)
--  Matches index.html exactly. Run once on a NEW project:
--  Supabase › SQL Editor › New query › paste everything › Run.
--
--  After running:
--   1. Authentication › Users › Add user: create ONE store login
--      (e.g. counter@yourshop.in + a strong password). Every counter
--      computer signs in to the cloud with this login.
--   2. Run the STEP 2 lines at the very bottom with that email, so the
--      login is allowed to read and write store data.
--   3. Authentication › Sign In / Providers › turn OFF "Allow new users
--      to sign up". (Even if left on, strangers still cannot see data –
--      only logins listed in store_members can.)
--   4. Project Settings › API: copy the Project URL and the anon public
--      key into the CLOUD block at the top of index.html.
--
--  Notes
--   · The app works offline first. Each computer keeps a full copy and
--     syncs every 3 minutes, after changes, and when the internet returns.
--   · server_ts is set by the database on every write; computers use it
--     to download only what changed. Do not remove it.
--   · Stock and balances are recalculated by the app from
--     stock_movements and ledger_entries; the views below do the same
--     for reporting in Supabase.
--   · Bill numbers are unique per counter (counter_no + bill_no). Use
--     each counter number on only one computer at a time.
-- =====================================================================

-- ---------- OPTIONAL: wipe an earlier test version (uncomment to use) ----------
-- drop table if exists audit_logs, sessions, settlements, vouchers, employees,
--   promotions, expenses, returns, batches, stock_movements, purchases,
--   ledger_entries, parked_bills, sales, products, accounts, customers,
--   suppliers, devices, store_settings, store_members cascade;
-- drop view if exists v_stock, v_low_stock, v_customer_balances, v_supplier_balances,
--   v_daily_sales, v_session_summary, v_credit_outstanding cascade;

-- =====================================================================
-- 1. Access control
-- =====================================================================
create table if not exists public.store_members (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  note       text,
  created_at timestamptz not null default now()
);
alter table public.store_members enable row level security;
drop policy if exists "members read own row" on public.store_members;
create policy "members read own row" on public.store_members
  for select to authenticated using (user_id = auth.uid());

create or replace function public.is_store_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.store_members where user_id = auth.uid());
$$;
revoke all on function public.is_store_member() from public, anon;
grant execute on function public.is_store_member() to authenticated;

-- Database time stamp used by the sync engine (distinct for every row).
-- Also keeps the newest version of a row: if a computer that was offline
-- sends an older copy (smaller updated_at), the newer row is kept.
create or replace function public.set_server_ts()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.updated_at is not null and old.updated_at is not null
     and new.updated_at < old.updated_at then
    return old;
  end if;
  new.server_ts := clock_timestamp();
  return new;
end $$;

-- =====================================================================
-- 2. Store-wide settings (one row)
-- =====================================================================
create table if not exists public.store_settings (
  id                   text primary key default 'store' check (id = 'store'),
  store_name           text not null default 'STMS General Stores',
  address              text,
  phone                text,
  gstin                text,
  round_off            boolean not null default true,
  allow_negative       boolean not null default true,
  default_credit_limit numeric(14,2) not null default 0,
  counters             integer not null default 3 check (counters between 1 and 20),
  updated_at           timestamptz not null default now(),
  server_ts            timestamptz not null default clock_timestamp()
);

-- =====================================================================
-- 3. Masters
-- =====================================================================
create table if not exists public.suppliers (
  id          uuid primary key,
  code        text,
  name        text not null,
  phone       text,
  address     text,
  gstin       text,
  balance     numeric(14,2) not null default 0,      -- amount the store owes
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  server_ts   timestamptz not null default clock_timestamp()
);

create table if not exists public.customers (
  id           uuid primary key,
  code         text,
  name         text not null,
  phone        text,
  address      text,
  gstin        text,
  credit_limit numeric(14,2) not null default 0,     -- 0 = no limit
  balance      numeric(14,2) not null default 0,     -- amount the customer owes
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  server_ts    timestamptz not null default clock_timestamp()
);

create table if not exists public.accounts (          -- expense / income / bank / capital heads
  id          uuid primary key,
  code        text not null,
  name        text not null,
  grp         text not null check (grp in ('expense','income','bank','capital','other')),
  phone       text,
  address     text,
  gstin       text,
  balance     numeric(14,2) not null default 0,      -- Dr positive
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  server_ts   timestamptz not null default clock_timestamp()
);

create table if not exists public.products (
  id              uuid primary key,
  code            text not null unique,              -- billing code, e.g. 103
  barcode         text,
  name            text not null,
  name_ta         text,                              -- Tamil name
  category        text,                              -- Group Name
  brand           text,
  unit            text not null default 'pcs',
  mrp             numeric(14,2) not null default 0,
  price           numeric(14,2) not null default 0,  -- Sales Rate (piece), GST inclusive
  wholesale_price numeric(14,2),                     -- WSale Rate (box)
  disc_pct        numeric(7,2),
  cost            numeric(14,2) not null default 0,  -- Purchase Rate (landed)
  gst             numeric(5,2) not null default 0,
  hsn             text,
  rack            text,
  supplier_id     uuid,
  stock           numeric(14,3) not null default 0,  -- cached; true stock = sum of stock_movements
  min_stock       numeric(14,3) not null default 0,  -- Reorder Qty
  free_item       text,
  free_qty        numeric(14,3),
  sticker_size    text,
  pack_date       text,                              -- YYYY-MM
  exp_date        text,                              -- YYYY-MM
  price_per_gram  numeric(14,4),
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  server_ts       timestamptz not null default clock_timestamp()
);
create unique index if not exists products_barcode_key on public.products(barcode)
  where barcode is not null and barcode <> '';

create table if not exists public.employees (        -- login users
  id          uuid primary key,
  name        text not null unique,                  -- ADMIN, COUNTER1 … shown at login
  role        text not null default 'Cashier',
  phone       text,
  active      boolean not null default true,
  pass_hash   text,                                  -- PBKDF2-SHA256 hash, never the password itself
  pass_salt   text,
  last_login  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  server_ts   timestamptz not null default clock_timestamp()
);

create table if not exists public.promotions (
  id          uuid primary key,
  name        text not null,
  type        text not null check (type in ('percent','flat')),
  value       numeric(14,2) not null default 0,
  scope       text not null check (scope in ('all','category','product')),
  target      text,
  starts      date,
  ends        date,
  active      boolean not null default true,
  deleted     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  server_ts   timestamptz not null default clock_timestamp()
);

-- =====================================================================
-- 4. Transactions
-- =====================================================================
create table if not exists public.sales (
  id            uuid primary key,
  bill_no       text not null,
  date          date not null,                       -- Trans. Date chosen at login
  invoice_type  text not null default 'pos',         -- pos, dir, gst, tamil
  igst          boolean not null default false,
  counter_no    integer not null default 1,
  customer_id   uuid references public.customers(id),
  customer_name text,
  items         jsonb not null default '[]',
  subtotal      numeric(14,2) not null default 0,
  discount      numeric(14,2) not null default 0,
  round_off     numeric(14,2) not null default 0,
  tax           numeric(14,2) not null default 0,
  total         numeric(14,2) not null default 0,
  paid          numeric(14,2) not null default 0,    -- grows as credit is collected
  paid_at_sale  numeric(14,2) not null default 0,
  balance_due   numeric(14,2) not null default 0,
  pay_mode      text,
  cashier       text,
  status        text not null default 'completed'
                check (status in ('completed','edited','partly returned','returned','cancelled')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  server_ts     timestamptz not null default clock_timestamp(),
  unique (counter_no, bill_no)
);

create table if not exists public.parked_bills (
  id          uuid primary key,
  label       text,
  draft       jsonb not null default '{}',
  cashier     text,
  status      text not null default 'open' check (status in ('open','closed')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  server_ts   timestamptz not null default clock_timestamp()
);

create table if not exists public.ledger_entries (
  id          uuid primary key,
  date        date not null,
  party_type  text not null check (party_type in ('customer','supplier','account')),
  party_id    uuid not null,
  kind        text not null,                         -- opening, sale, purchase, payment, receipt, refund, return, reversal
  ref         text,
  debit       numeric(14,2) not null default 0,
  credit      numeric(14,2) not null default 0,
  mode        text,
  note        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  server_ts   timestamptz not null default clock_timestamp()
);

create table if not exists public.purchases (
  id            uuid primary key,
  inv_no        text not null,
  date          date not null,
  ptype         text not null default 'cash' check (ptype in ('cash','credit')),
  supplier_id   uuid references public.suppliers(id),  -- null = Cash Account
  supplier_name text,
  tax_mode      text not null default 'exclude' check (tax_mode in ('exclude','include')),
  items         jsonb not null default '[]',
  sub_total     numeric(14,2) not null default 0,
  disc_amt      numeric(14,2) not null default 0,
  gst_amt       numeric(14,2) not null default 0,
  packing       numeric(14,2) not null default 0,
  total         numeric(14,2) not null default 0,
  paid          numeric(14,2) not null default 0,
  due           numeric(14,2) not null default 0,
  pay_mode      text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  server_ts     timestamptz not null default clock_timestamp()
);

create table if not exists public.stock_movements (
  id           uuid primary key,
  date         date not null,
  product_id   uuid not null references public.products(id),
  product_name text,
  qty          numeric(14,3) not null,               -- + in, – out
  kind         text not null,                        -- sale, purchase, opening, adjustment, sale-return, purchase-return, expired, bill-edit, bill-cancel
  ref          text,
  note         text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  server_ts    timestamptz not null default clock_timestamp()
);

create table if not exists public.batches (
  id          uuid primary key,
  product_id  uuid not null references public.products(id),
  batch_no    text,
  expiry      date,
  qty         numeric(14,3) not null default 0,
  purchase_id uuid references public.purchases(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  server_ts   timestamptz not null default clock_timestamp()
);

create table if not exists public.returns (
  id          uuid primary key,
  date        date not null,
  kind        text not null check (kind in ('sale','purchase')),
  ref         text,
  party_id    uuid,
  party_name  text,
  items       jsonb not null default '[]',
  total       numeric(14,2) not null default 0,
  refund_mode text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  server_ts   timestamptz not null default clock_timestamp()
);

create table if not exists public.expenses (
  id          uuid primary key,
  date        date not null,
  category    text not null,
  amount      numeric(14,2) not null default 0,
  mode        text,
  note        text,
  deleted     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  server_ts   timestamptz not null default clock_timestamp()
);

create table if not exists public.vouchers (           -- Cash / Bank Receipts and Payments
  id          uuid primary key,
  voucher_no  integer not null,
  kind        text not null check (kind in ('receipt','payment')),
  date        date not null,
  pay_type    text,
  lines       jsonb not null default '[]',
  total       numeric(14,2) not null default 0,
  user_name   text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  server_ts   timestamptz not null default clock_timestamp()
);

create table if not exists public.settlements (        -- Cash Settlement / Day Close
  id            uuid primary key,
  date          date not null,
  counter_no    integer,
  user_name     text,
  denominations jsonb,
  counted       numeric(14,2),
  opening       numeric(14,2),
  cash_out      numeric(14,2),
  cash_receipts numeric(14,2),
  noncash       numeric(14,2),
  total_sales   numeric(14,2),
  difference    numeric(14,2),
  summary       jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  server_ts     timestamptz not null default clock_timestamp()
);

create table if not exists public.sessions (           -- login / logout log
  id            uuid primary key,
  user_name     text not null,
  role          text,
  counter_no    integer,
  trans_date    date,
  login_at      timestamptz not null,
  last_active   timestamptz,
  logout_at     timestamptz,
  duration_min  integer,
  bills         integer,
  sales_total   numeric(14,2),
  cash_total    numeric(14,2),
  end_reason    text,
  status        text not null default 'open' check (status in ('open','closed')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  server_ts     timestamptz not null default clock_timestamp()
);

create table if not exists public.audit_logs (
  id          uuid primary key,
  at          timestamptz not null,
  user_name   text,
  action      text not null,
  detail      text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  server_ts   timestamptz not null default clock_timestamp()
);

-- =====================================================================
-- 5. Indexes
-- =====================================================================
create index if not exists customers_code_idx      on public.customers(code);
create index if not exists suppliers_code_idx      on public.suppliers(code);
create index if not exists accounts_code_idx       on public.accounts(code);
create index if not exists sales_date_idx          on public.sales(date);
create index if not exists sales_customer_idx      on public.sales(customer_id);
create index if not exists sales_due_idx           on public.sales(balance_due) where balance_due > 0;
create index if not exists ledger_party_idx        on public.ledger_entries(party_type, party_id);
create index if not exists moves_product_idx       on public.stock_movements(product_id);
create index if not exists batches_product_idx     on public.batches(product_id);
create index if not exists batches_expiry_idx      on public.batches(expiry) where qty > 0;
create index if not exists purchases_supplier_idx  on public.purchases(supplier_id);
create index if not exists purchases_date_idx      on public.purchases(date);
create index if not exists expenses_date_idx       on public.expenses(date);
create index if not exists vouchers_date_idx       on public.vouchers(date);
create index if not exists settlements_date_idx    on public.settlements(date);
create index if not exists sessions_user_idx       on public.sessions(user_name, login_at);

-- =====================================================================
-- 6. Sync time stamps, row level security and grants (every data table)
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array[
    'store_settings','suppliers','customers','accounts','products','employees','promotions',
    'sales','parked_bills','ledger_entries','purchases','stock_movements','batches','returns',
    'expenses','vouchers','settlements','sessions','audit_logs']
  loop
    execute format('create index if not exists %I on public.%I(server_ts)', t || '_server_ts_idx', t);
    execute format('drop trigger if exists set_server_ts on public.%I', t);
    execute format('create trigger set_server_ts before insert or update on public.%I for each row execute function public.set_server_ts()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "store members full access" on public.%I', t);
    execute format('create policy "store members full access" on public.%I for all to authenticated using (public.is_store_member()) with check (public.is_store_member())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
  end loop;
end $$;

insert into public.store_settings (id) values ('store') on conflict (id) do nothing;

-- =====================================================================
-- 7. Reporting views (for the owner in Supabase or any BI tool)
-- =====================================================================
create or replace view public.v_stock with (security_invoker = on) as
  select p.id, p.code, p.name, p.unit, p.min_stock,
         coalesce(sum(m.qty), 0)::numeric(14,3) as stock,
         (coalesce(sum(m.qty), 0) * p.cost)::numeric(14,2) as stock_value
  from public.products p left join public.stock_movements m on m.product_id = p.id
  group by p.id;

create or replace view public.v_low_stock with (security_invoker = on) as
  select code, name, unit, stock, min_stock from public.v_stock
  where stock <= min_stock order by stock;

create or replace view public.v_customer_balances with (security_invoker = on) as
  select c.id, c.code, c.name, c.phone, c.credit_limit,
         coalesce(sum(l.debit - l.credit), 0)::numeric(14,2) as balance
  from public.customers c
  left join public.ledger_entries l on l.party_type = 'customer' and l.party_id = c.id
  group by c.id;

create or replace view public.v_supplier_balances with (security_invoker = on) as
  select s.id, s.code, s.name, s.phone,
         coalesce(sum(l.credit - l.debit), 0)::numeric(14,2) as balance
  from public.suppliers s
  left join public.ledger_entries l on l.party_type = 'supplier' and l.party_id = s.id
  group by s.id;

create or replace view public.v_daily_sales with (security_invoker = on) as
  select date, counter_no, count(*) as bills, sum(total) as total, sum(tax) as gst,
         sum(paid_at_sale) as collected, sum(total - paid_at_sale) as on_credit
  from public.sales where status <> 'cancelled'
  group by date, counter_no order by date desc, counter_no;

create or replace view public.v_session_summary with (security_invoker = on) as
  select trans_date, user_name, counter_no, count(*) as logins,
         sum(duration_min) as minutes, sum(bills) as bills, sum(sales_total) as sales
  from public.sessions group by trans_date, user_name, counter_no
  order by trans_date desc, user_name;

revoke all on public.v_stock, public.v_low_stock, public.v_customer_balances,
  public.v_supplier_balances, public.v_daily_sales, public.v_session_summary from anon;
grant select on public.v_stock, public.v_low_stock, public.v_customer_balances,
  public.v_supplier_balances, public.v_daily_sales, public.v_session_summary to authenticated;

-- =====================================================================
-- STEP 2 – allow your store login (change the email, remove the "--", run)
-- =====================================================================
-- insert into public.store_members (user_id, note)
--   select id, 'store login' from auth.users where email = 'counter@yourshop.in'
--   on conflict do nothing;
