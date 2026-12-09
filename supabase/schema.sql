-- Run this once in Supabase Dashboard > SQL Editor.

create extension if not exists pgcrypto;

-- ---------- Tables ----------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  stock integer check (stock >= 0),            -- NULL = made to order
  lead_time_days integer not null default 7 check (lead_time_days >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create sequence public.order_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique,
  customer_name text not null,
  phone text not null,
  email text,
  address text not null,
  notes text,
  total numeric(10,2) not null,
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'advance_paid', 'paid', 'refunded')),
  fulfillment_status text not null default 'new'
    check (fulfillment_status in ('new', 'in_progress', 'shipped', 'delivered', 'cancelled')),
  tracking_info text,
  created_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  unit_price numeric(10,2) not null,
  quantity integer not null check (quantity > 0),
  customization text
);

create index on public.order_items (order_id);

-- ---------- Helpers ----------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- Row Level Security ----------
alter table public.admins enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "admins can see themselves" on public.admins
  for select using (user_id = auth.uid());

create policy "public can read active products" on public.products
  for select using (active or public.is_admin());
create policy "admin manages products" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- Customers never touch these tables directly; they use the RPCs below.
create policy "admin manages orders" on public.orders
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admin manages order items" on public.order_items
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Checkout RPC (prices and stock are decided server-side) ----------
-- p_items: [{"product_id": "...", "quantity": 2, "customization": "blue"}]
create or replace function public.create_order(
  p_name text,
  p_phone text,
  p_email text,
  p_address text,
  p_notes text,
  p_items jsonb
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_order_no text;
  v_total numeric(10,2) := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
begin
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_phone), '') = ''
     or coalesce(trim(p_address), '') = '' then
    raise exception 'Name, phone and address are required';
  end if;
  if length(p_name) > 100 or length(p_phone) > 20 or length(p_address) > 500
     or length(coalesce(p_notes, '')) > 1000 or length(coalesce(p_email, '')) > 200 then
    raise exception 'Input too long';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0
     or jsonb_array_length(p_items) > 50 then
    raise exception 'Cart is empty or invalid';
  end if;

  v_order_no := 'CR-' || nextval('public.order_seq') || '-' ||
                upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));

  insert into public.orders (order_no, customer_name, phone, email, address, notes, total)
  values (v_order_no, trim(p_name), trim(p_phone), nullif(trim(p_email), ''),
          trim(p_address), nullif(trim(p_notes), ''), 0)
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 100 then
      raise exception 'Invalid quantity';
    end if;

    select * into v_product from public.products
      where id = (v_item ->> 'product_id')::uuid and active
      for update;
    if not found then
      raise exception 'Product not available';
    end if;

    if v_product.stock is not null then
      if v_product.stock < v_qty then
        raise exception 'Not enough stock for %', v_product.name;
      end if;
      update public.products set stock = stock - v_qty where id = v_product.id;
    end if;

    insert into public.order_items
      (order_id, product_id, product_name, unit_price, quantity, customization)
    values
      (v_order_id, v_product.id, v_product.name, v_product.price, v_qty,
       left(nullif(trim(v_item ->> 'customization'), ''), 500));

    v_total := v_total + v_product.price * v_qty;
  end loop;

  update public.orders set total = v_total where id = v_order_id;
  return v_order_no;
end;
$$;

-- ---------- Order tracking RPC (order number + phone must both match) ----------
create or replace function public.track_order(p_order_no text, p_phone text)
returns table (
  order_no text,
  payment_status text,
  fulfillment_status text,
  tracking_info text,
  total numeric,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select o.order_no, o.payment_status, o.fulfillment_status, o.tracking_info, o.total, o.created_at
  from public.orders o
  where o.order_no = upper(trim(p_order_no)) and o.phone = trim(p_phone);
$$;

revoke all on function public.create_order(text, text, text, text, text, jsonb) from public;
revoke all on function public.track_order(text, text) from public;
grant execute on function public.create_order(text, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- ---------- Table privileges (RLS above still restricts rows) ----------
grant usage on schema public to anon, authenticated;
grant select on public.admins to authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.orders to authenticated;
grant select, insert, update, delete on public.order_items to authenticated;

-- ---------- Product image storage ----------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

create policy "public can view product images" on storage.objects
  for select using (bucket_id = 'product-images');
create policy "admin uploads product images" on storage.objects
  for insert with check (bucket_id = 'product-images' and public.is_admin());
create policy "admin updates product images" on storage.objects
  for update using (bucket_id = 'product-images' and public.is_admin());
create policy "admin deletes product images" on storage.objects
  for delete using (bucket_id = 'product-images' and public.is_admin());

-- ---------- Keep-alive (prevents free-tier pause) ----------
create or replace function public.ping()
returns text
language sql
stable
as $$ select 'ok'; $$;
grant execute on function public.ping() to anon;

-- After creating your admin user in Authentication > Users, run:
--   insert into public.admins (user_id) values ('<YOUR-USER-UUID>');
