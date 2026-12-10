-- Pallet pricing for bagged pellets (run once in the Supabase SQL Editor).
-- Adds a price for a full pallet; orders charge full pallets at that price and loose bags at the bag price.
alter table public.product_prices add column if not exists pallet_price numeric;
alter table public.order_items add column if not exists line_total numeric;

-- Customer places an order: stock is deducted from the chosen location right away.
create or replace function public.place_order(
  p_location int, p_need_by date, p_fulfillment text, p_address text, p_notes text, p_items jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_order bigint; r record; v_price numeric; v_pallet numeric; v_per int; v_line numeric; v_onhand numeric; v_total numeric := 0; v_allow boolean;
begin
  if v_uid is null then raise exception 'Please sign in first.'; end if;
  if not (is_admin() or exists (select 1 from profiles where id = v_uid and approved)) then
    raise exception 'Your account is waiting for approval.';
  end if;
  if not exists (select 1 from locations where id = p_location and active and customer_can_order) then
    raise exception 'That location is not taking orders.';
  end if;
  if p_fulfillment not in ('pickup','delivery') then raise exception 'Choose pickup or delivery.'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'Add at least one product.'; end if;
  select allow_backorders into v_allow from settings where id = 1;

  insert into orders (customer_id, location_id, need_by, fulfillment, delivery_address, notes)
  values (v_uid, p_location, p_need_by, p_fulfillment, left(coalesce(p_address,''), 500), left(coalesce(p_notes,''), 1000))
  returning id into v_order;

  for r in
    select (e->>'product_id')::int as pid, sum((e->>'qty')::numeric) as qty
      from jsonb_array_elements(p_items) e group by 1
  loop
    continue when r.qty is null or r.qty <= 0;
    if r.qty <> trunc(r.qty) then raise exception 'Quantities must be whole numbers.'; end if;
    if not exists (select 1 from products where id = r.pid and active) then raise exception 'Unknown product.'; end if;
    select pp.wholesale_price, pp.pallet_price, p.units_per_pallet into v_price, v_pallet, v_per
      from products p left join product_prices pp on pp.product_id = p.id where p.id = r.pid;
    -- full pallets at the pallet price (when set), the rest at the regular price
    if v_pallet is not null and coalesce(v_per, 0) > 0 then
      v_line := floor(r.qty / v_per) * v_pallet + mod(r.qty, v_per) * coalesce(v_price, 0);
    else
      v_line := r.qty * coalesce(v_price, 0);
    end if;

    insert into inventory (location_id, product_id, qty) values (p_location, r.pid, 0) on conflict do nothing;
    select qty into v_onhand from inventory where location_id = p_location and product_id = r.pid for update;
    if not coalesce(v_allow, true) and v_onhand < r.qty then
      raise exception 'Only % available for %.', greatest(v_onhand,0), (select name from products where id = r.pid);
    end if;

    perform _move_stock(p_location, r.pid, -r.qty, 'order', v_order::text);
    insert into order_items (order_id, product_id, qty, unit_price, line_total) values (v_order, r.pid, r.qty, v_price, v_line);
    v_total := v_total + v_line;
  end loop;

  if not exists (select 1 from order_items where order_id = v_order) then
    raise exception 'Add at least one product.';
  end if;
  update orders set total = v_total where id = v_order;
  return v_order;
end $$;

