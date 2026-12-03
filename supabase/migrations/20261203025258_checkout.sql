-- Fase 1D-1: checkout ambil di toko dan batal pesanan (PRD C3–C7, A4; desain 1D-1 §5.3, §6.2).
--   - Satu transaksi: stok dikurangi, harga dan nama barang dikunci, pesanan dibuat, keranjang
--     dikosongkan. Kalau ada satu saja yang bermasalah, tidak ada yang berubah.
--   - Urutan kunci: profil pelanggan, lalu varian urut id. Pembatalan: pesanan, lalu varian urut id.
--     Urutan yang sama di semua jalur mencegah deadlock.

create function public.checkout(
  p_pickup_name text,
  p_pickup_whatsapp text,
  p_note text,
  p_expected_total int,
  p_profile_whatsapp text default null
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_name text := btrim(coalesce(p_pickup_name, ''));
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_settings public.store_settings;
  v_profile_whatsapp text;
  v_variants uuid[];
  v_units int;
  v_bad text;
  v_total bigint;
  v_order uuid;
  v_code text;
begin
  if v_user is null or public.current_app_role() is distinct from 'customer' then
    raise exception 'not_customer' using errcode = 'P0001';
  end if;

  if char_length(v_name) not between 1 and 80 then
    raise exception 'invalid_name' using errcode = 'P0001';
  end if;
  if p_pickup_whatsapp is null or p_pickup_whatsapp !~ '^62[0-9]{8,13}$' then
    raise exception 'invalid_whatsapp' using errcode = 'P0001';
  end if;
  if char_length(v_note) > 200 then
    raise exception 'note_too_long' using errcode = 'P0001';
  end if;

  -- Menyerialkan checkout dan perubahan keranjang satu akun, supaya dua tab tidak bisa melewati
  -- batas pesanan aktif.
  select p.whatsapp into v_profile_whatsapp
    from public.profiles p where p.id = v_user for no key update;

  -- Staf mungkin perlu menghubungi pelanggan (A4). Nomor yang sudah ada tidak pernah ditimpa.
  if v_profile_whatsapp is null then
    if p_profile_whatsapp is null then
      raise exception 'whatsapp_required' using errcode = 'P0001';
    end if;
    if p_profile_whatsapp !~ '^62[0-9]{8,13}$' then
      raise exception 'invalid_whatsapp' using errcode = 'P0001';
    end if;
    update public.profiles set whatsapp = p_profile_whatsapp where id = v_user;
  end if;

  select * into v_settings from public.store_settings limit 1;
  if (
    select count(*)
    from public.orders o
    where o.customer_id = v_user and o.status in ('pending', 'preparing', 'ready')
  ) >= v_settings.max_active_orders then
    raise exception 'order_limit' using errcode = 'P0001';
  end if;

  select array_agg(c.variant_id), sum(c.qty)::int into v_variants, v_units
    from public.cart_items c
    where c.customer_id = v_user;
  if v_variants is null then
    raise exception 'cart_empty' using errcode = 'P0001';
  end if;
  if v_units > v_settings.max_units_per_order then
    raise exception 'order_units_limit' using errcode = 'P0001';
  end if;

  perform 1 from public.product_variants v
    where v.id = any (v_variants)
    order by v.id
    for no key update;

  select string_agg(x::text, ',' order by x) into v_bad
    from unnest(v_variants) as x
    where not public.is_variant_sellable(x);
  if v_bad is not null then
    raise exception 'not_sellable' using errcode = 'P0001', detail = v_bad;
  end if;

  select string_agg(v.id::text, ',' order by v.id) into v_bad
    from public.cart_items c
    join public.product_variants v on v.id = c.variant_id
    where c.customer_id = v_user and v.stock_qty < c.qty;
  if v_bad is not null then
    raise exception 'stock_short' using errcode = 'P0001', detail = v_bad;
  end if;

  -- Pelanggan tidak pernah membayar total yang belum ia lihat (C5).
  select sum(v.price_idr::bigint * c.qty) into v_total
    from public.cart_items c
    join public.product_variants v on v.id = c.variant_id
    where c.customer_id = v_user;
  if v_total is distinct from p_expected_total then
    raise exception 'price_changed' using errcode = 'P0001';
  end if;

  v_code := public.new_order_code();
  insert into public.orders
    (code, customer_id, pickup_name, pickup_whatsapp, note, total_idr)
    values (v_code, v_user, v_name, p_pickup_whatsapp, v_note, v_total::int)
    returning id into v_order;

  insert into public.order_items (order_id, variant_id, qty, unit_price_idr, item_name)
    select v_order, v.id, c.qty, v.price_idr, b.name || ' ' || p.model_name || ' · ' || v.name
    from public.cart_items c
    join public.product_variants v on v.id = c.variant_id
    join public.products p on p.id = v.product_id
    join public.brands b on b.id = p.brand_id
    where c.customer_id = v_user;

  update public.product_variants v
    set stock_qty = v.stock_qty - c.qty
    from public.cart_items c
    where c.customer_id = v_user and c.variant_id = v.id;

  insert into public.stock_movements (variant_id, delta, reason, actor, order_id)
    select i.variant_id, -i.qty, 'order', v_user, v_order
    from public.order_items i
    where i.order_id = v_order;

  delete from public.cart_items c where c.customer_id = v_user;
  return v_code;
end;
$$;

-- Pelanggan membatalkan pesanannya sendiri selama masih Menunggu disiapkan. Baris pesanan dikunci
-- dulu, supaya batal dan "mulai disiapkan" (1D-2) tidak bisa sama-sama berhasil.
create function public.cancel_order(p_code text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_order uuid;
  v_status public.order_status;
begin
  if v_user is null or public.current_app_role() is distinct from 'customer' then
    raise exception 'not_customer' using errcode = 'P0001';
  end if;

  select o.id, o.status into v_order, v_status
    from public.orders o
    where o.code = p_code and o.customer_id = v_user
    for update;
  if v_order is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if v_status <> 'pending' then
    raise exception 'not_cancellable' using errcode = 'P0001';
  end if;

  perform 1 from public.product_variants v
    where v.id in (select i.variant_id from public.order_items i where i.order_id = v_order)
    order by v.id
    for no key update;

  update public.orders
    set status = 'cancelled', cancelled_by = 'customer'
    where id = v_order;

  update public.product_variants v
    set stock_qty = v.stock_qty + i.qty
    from public.order_items i
    where i.order_id = v_order and i.variant_id = v.id;

  insert into public.stock_movements (variant_id, delta, reason, actor, order_id)
    select i.variant_id, i.qty, 'order_cancelled', v_user, v_order
    from public.order_items i
    where i.order_id = v_order;
end;
$$;

revoke execute on function public.checkout(text, text, text, int, text) from public, anon;
revoke execute on function public.cancel_order(text) from public, anon;
grant execute on function public.checkout(text, text, text, int, text) to authenticated;
grant execute on function public.cancel_order(text) to authenticated;
