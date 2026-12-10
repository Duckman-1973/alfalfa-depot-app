-- Invoice texts (run once in the Supabase SQL Editor, after supabase-pallet-pricing.sql).
-- Adds a private invoice link for each order, Tanya's phone in Settings, and a locked table for the Twilio keys.

alter table public.order_items add column if not exists line_total numeric;
alter table public.orders   add column if not exists invoice_token uuid not null default gen_random_uuid();
alter table public.orders   add column if not exists invoice_texted_at timestamptz;
alter table public.settings add column if not exists bookkeeper_phone text not null default '';
alter table public.settings add column if not exists text_invoices boolean not null default true;

-- Twilio keys live here. Security rules are on with no policies, so the website can never read them;
-- only the server-side texting function (service role) can.
create table if not exists public.app_secrets (name text primary key, value text not null);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

-- Anyone with an order's invoice link can view that one invoice (the link is a long random code).
create or replace function public.get_invoice(p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'company',  (select company_name from settings where id = 1),
    'order',    to_jsonb(o) - 'invoice_token' - 'customer_id',
    'location', l.name,
    'customer', jsonb_build_object('business_name', p.business_name, 'contact_name', p.contact_name,
                                   'email', p.email, 'phone', p.phone, 'address', p.address),
    'items',    coalesce((select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'qty', i.qty,
                                   'unit_price', i.unit_price, 'line_total', i.line_total))
                          from order_items i where i.order_id = o.id), '[]'::jsonb))
  from orders o join profiles p on p.id = o.customer_id join locations l on l.id = o.location_id
  where o.invoice_token = p_token and o.status <> 'cancelled'
$$;
grant execute on function public.get_invoice(uuid) to anon, authenticated;
