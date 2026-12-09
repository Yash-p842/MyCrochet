-- Upgrade 003: custom order requests (customer asks, you quote price + days).
-- Run once in Supabase SQL Editor (after 002_shop_upgrade.sql).

create table public.custom_requests (
  id uuid primary key default gen_random_uuid(),
  ref_no text not null unique,
  name text not null,
  phone text not null,
  email text,
  description text not null,
  reference_link text,
  budget text,
  status text not null default 'new'
    check (status in ('new', 'quoted', 'accepted', 'declined', 'completed')),
  quoted_price numeric(10,2) check (quoted_price >= 0),
  quoted_days integer check (quoted_days >= 0),
  admin_reply text,
  created_at timestamptz not null default now()
);

alter table public.custom_requests enable row level security;

create policy "admin manages requests" on public.custom_requests
  for all to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));

grant select, update, delete on public.custom_requests to authenticated;

-- Customers submit through this function only (no direct table access).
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
  if length(trim(coalesce(p_name, ''))) = 0 or length(trim(coalesce(p_phone, ''))) < 7
     or length(trim(coalesce(p_description, ''))) < 10
     or length(p_name) > 100 or length(p_phone) > 20 or length(coalesce(p_email, '')) > 200
     or length(p_description) > 2000 or length(coalesce(p_reference_link, '')) > 500
     or length(coalesce(p_budget, '')) > 50 then
    raise exception 'Invalid request details';
  end if;

  v_ref := 'CR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.custom_requests (ref_no, name, phone, email, description, reference_link, budget)
  values (v_ref, trim(p_name), trim(p_phone), nullif(trim(p_email), ''), trim(p_description),
          nullif(trim(p_reference_link), ''), nullif(trim(p_budget), ''));
  return v_ref;
end;
$$;

-- Customers check their request with reference number + phone.
create or replace function public.track_request(p_ref text, p_phone text)
returns table (
  ref_no text, status text, description text,
  quoted_price numeric, quoted_days integer, admin_reply text, created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select r.ref_no, r.status, r.description, r.quoted_price, r.quoted_days, r.admin_reply, r.created_at
  from public.custom_requests r
  where upper(r.ref_no) = upper(trim(p_ref)) and r.phone = trim(p_phone);
$$;

revoke all on function public.submit_custom_request(text, text, text, text, text, text) from public;
revoke all on function public.track_request(text, text) from public;
grant execute on function public.submit_custom_request(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.track_request(text, text) to anon, authenticated;
