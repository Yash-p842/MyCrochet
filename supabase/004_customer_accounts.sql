-- Upgrade 004: customer accounts. Customers must log in to order or send a custom request.
-- Run once in Supabase SQL Editor (after 002 and 003).

-- ---------- Profiles (saved name / phone / address) ----------
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  phone text not null default '',
  address text not null default '',
  updated_at timestamptz not null default now(),
  check (length(name) <= 100 and length(phone) <= 20 and length(address) <= 500)
);

alter table public.profiles enable row level security;

create policy "users read own profile" on public.profiles
  for select to authenticated using (user_id = auth.uid());
create policy "users create own profile" on public.profiles
  for insert to authenticated with check (user_id = auth.uid());
create policy "users update own profile" on public.profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update on public.profiles to authenticated;

-- ---------- Link orders and requests to the account ----------
alter table public.orders add column user_id uuid references auth.users (id) on delete set null;
alter table public.custom_requests add column user_id uuid references auth.users (id) on delete set null;
create index on public.orders (user_id);
create index on public.custom_requests (user_id);

-- Customers can only READ their own rows (admin policies already allow everything for admins).
create policy "customers read own orders" on public.orders
  for select to authenticated using (user_id = auth.uid());
create policy "customers read own order items" on public.order_items
  for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy "customers read own requests" on public.custom_requests
  for select to authenticated using (user_id = auth.uid());

-- ---------- Guest lookups are no longer needed ----------
drop function if exists public.track_order(text, text);
drop function if exists public.track_request(text, text);

-- ---------- Advance payment is no longer used ----------
alter table public.orders drop column if exists advance_percent;
alter table public.settings drop column if exists advance_percent;

-- ---------- Checkout: login required ----------
create or replace function public.create_order(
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
  if auth.uid() is null then
    raise exception 'Please log in to place an order';
  end if;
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

  insert into public.orders (order_no, user_id, customer_name, phone, email, address, notes, total)
  values (v_order_no, auth.uid(), trim(p_name), trim(p_phone), nullif(trim(p_email), ''),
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
        total = v_subtotal + v_shipping
    where id = v_order_id;

  return jsonb_build_object(
    'order_no', v_order_no,
    'subtotal', v_subtotal,
    'shipping_charge', v_shipping,
    'total', v_subtotal + v_shipping
  );
end;
$$;

-- ---------- Custom requests: login required ----------
create or replace function public.submit_custom_request(
  p_name text, p_phone text, p_email text, p_description text, p_reference_link text, p_budget text
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ref text;
begin
  if auth.uid() is null then
    raise exception 'Please log in to send a request';
  end if;
  if length(trim(coalesce(p_name, ''))) = 0 or length(trim(coalesce(p_phone, ''))) < 7
     or length(trim(coalesce(p_description, ''))) < 10
     or length(p_name) > 100 or length(p_phone) > 20 or length(coalesce(p_email, '')) > 200
     or length(p_description) > 2000 or length(coalesce(p_reference_link, '')) > 500
     or length(coalesce(p_budget, '')) > 50 then
    raise exception 'Invalid request details';
  end if;

  v_ref := 'CR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.custom_requests (ref_no, user_id, name, phone, email, description, reference_link, budget)
  values (v_ref, auth.uid(), trim(p_name), trim(p_phone), nullif(trim(p_email), ''), trim(p_description),
          nullif(trim(p_reference_link), ''), nullif(trim(p_budget), ''));
  return v_ref;
end;
$$;

-- Only logged-in users may call these.
revoke all on function public.create_order(text, text, text, text, text, jsonb) from public, anon;
revoke all on function public.submit_custom_request(text, text, text, text, text, text) from public, anon;
grant execute on function public.create_order(text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.submit_custom_request(text, text, text, text, text, text) to authenticated;
