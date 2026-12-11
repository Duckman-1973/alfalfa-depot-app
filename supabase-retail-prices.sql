-- Retail prices for the public front page (run once in the Supabase SQL Editor).
-- Anyone can see these (the product catalog is public); wholesale prices stay private.
alter table public.products add column if not exists retail_price numeric;
