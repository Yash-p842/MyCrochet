# Crochet Shop

React + Vite + TypeScript storefront on Supabase (Postgres, Auth, Storage), hosted free on Cloudflare Pages (or Netlify). Payments are manual UPI.

## 1. Supabase setup
1. Create a project at supabase.com.
2. SQL Editor → paste and run `supabase/schema.sql`.
3. Authentication → Users → add your admin user (email + password). Keep sign-ups ENABLED (customers need them; see Upgrade 004).
4. Make that user an admin (SQL Editor):
   `insert into public.admins (user_id) values ('<USER-UUID>');`

## 2. Run locally
```
copy .env.example .env     # fill in values (Project Settings → API)
npm install
npm run dev
```
Storefront: `/` · Cart/checkout: `/cart` · My orders: `/orders` · Login: `/login` · Admin: `/admin`

## 3. Deploy (free)
- **Cloudflare Pages**: connect the GitHub repo, build command `npm run build`, output `dist`, add the `VITE_*` env vars.
- **Netlify** works the same way (`public/_redirects` handles SPA routing).

## 4. Prevent Supabase free-tier pause
Add GitHub repo secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY`; `.github/workflows/keep-alive.yml` pings the DB every 3 days.

## 5. Operations
- Payment flow: customer places order → pays via UPI with order number in note → you confirm credit in your bank app → set Payment to `paid` in `/admin`.
- Backups: use **Export CSV** in the admin Orders page regularly (free Supabase has no automatic backups).
- Security: logged-in customers can only call `create_order` / `submit_custom_request` and read their own orders/requests; all other table access is limited to admins via RLS. Never put the `service_role` key in the frontend.

## Upgrade 004 (customer accounts)
Run supabase/004_customer_accounts.sql after 002 and 003. Customers must sign up / log in to order or send custom requests, and see their history under My orders and My custom requests. In Supabase: Authentication → Providers → Email → keep sign-ups on; for a small shop turn **Confirm email** off (the built-in mailer is limited to a few emails/hour). Admins are still just users listed in `public.admins`.

## Upgrade 002 (categories, multi-photo, shipping, settings)
Run supabase/002_shop_upgrade.sql in the Supabase SQL Editor after schema.sql. Edit About/FAQ/policies in src/content.ts. Shipping, free-shipping threshold are editable in Admin > Settings. Packing slips: Admin > Orders > Packing slip > Print.
