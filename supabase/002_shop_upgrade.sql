-- Upgrade 002: categories, multiple images, shipping, advance payment, settings.
-- Run once in Supabase SQL Editor (after schema.sql).

-- ---------- Categories ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order integer not null default 0
);

alter table public.products
  add column category_id uuid references public.categories (id) on delete set null,
  add column images text[] not null default '{}';

update public.products set images = array[image_url] where image_url is not null;

-- ---------- Settings (single row) ----------
create table public.settings (
  id boolean primary key default true check (id),
  shipping_flat numeric(10,2) not null default 60 check (shipping_flat >= 0),
  free_shipping_above numeric(10,2) check (free_shipping_above >= 0),   -- NULL = never free
  advance_percent integer not null default 50 check (advance_percent between 0 and 100)
);
insert into public.settings default values;

-- ---------- Orders: shipping + advance ----------
alter table public.orders
  add column subtotal numeric(10,2) not null default 0,
  add column shipping_charge numeric(10,2) not null default 0,
  add column advance_percent integer not null default 0;

update public.orders set subtotal = total;

-- ---------- RLS ----------
alter table public.categories enable row level security;
alter table public.settings enable row level security;

create policy "public can read categories" on public.categories for select using (true);
create policy "admin manages categories" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

create policy "public can read settings" on public.settings for select using (true);
create policy "admin updates settings" on public.settings
  for update using (public.is_admin()) with check (public.is_admin());

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant select on public.settings to anon, authenticated;
grant update on public.settings to authenticated;

-- ---------- Checkout RPC (now returns jsonb with totals) ----------
drop function if exists public.create_order(text, text, text, text, text, jsonb);

create function public.create_order(
  p_name text,
  p_phone text,
  p_email text,
  p_address text,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_order_no text;
  v_subtotal numeric(10,2) := 0;
  v_shipping numeric(10,2);
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_settings public.settings%rowtype;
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

  select * into v_settings from public.settings limit 1;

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

    v_subtotal := v_subtotal + v_product.price * v_qty;
  end loop;

  if v_settings.free_shipping_above is not null and v_subtotal >= v_settings.free_shipping_above then
    v_shipping := 0;
  else
    v_shipping := v_settings.shipping_flat;
  end if;

  update public.orders
    set subtotal = v_subtotal,
        shipping_charge = v_shipping,
        total = v_subtotal + v_shipping,
        advance_percent = v_settings.advance_percent
    where id = v_order_id;

  return jsonb_build_object(
    'order_no', v_order_no,
    'subtotal', v_subtotal,
    'shipping_charge', v_shipping,
    'total', v_subtotal + v_shipping,
    'advance_percent', v_settings.advance_percent
  );
end;
$$;

-- ---------- Tracking RPC (adds price breakdown) ----------
drop function if exists public.track_order(text, text);

create function public.track_order(p_order_no text, p_phone text)
returns table (
  order_no text,
  payment_status text,
  fulfillment_status text,
  tracking_info text,
  subtotal numeric,
  shipping_charge numeric,
  total numeric,
  advance_percent integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select o.order_no, o.payment_status, o.fulfillment_status, o.tracking_info,
         o.subtotal, o.shipping_charge, o.total, o.advance_percent, o.created_at
  from public.orders o
  where o.order_no = upper(trim(p_order_no)) and o.phone = trim(p_phone);
$$;

revoke all on function public.create_order(text, text, text, text, text, jsonb) from public;
revoke all on function public.track_order(text, text) from public;
grant execute on function public.create_order(text, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.track_order(text, text) to anon, authenticated;
