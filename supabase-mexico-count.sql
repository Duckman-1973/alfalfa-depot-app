-- "Counted in Mexico" switch per product (run once in the Supabase SQL Editor).
-- Products switched off are hidden from the Mexico inventory count (Mexico deals in bulk only).
alter table public.products add column if not exists mexico_count boolean not null default true;
-- Single 2-string bales are only sold in Texas, so hide them from the Mexico count.
update public.products set mexico_count = false where sku = 'HAY-2STRING';
