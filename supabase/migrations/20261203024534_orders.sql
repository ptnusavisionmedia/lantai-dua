-- Fase 1D-1: keranjang, pesanan ambil di toko, riwayat stok, dan wishlist (PRD §9.7, §9.9, §11;
-- desain 1D-1 §6).
--   - Semua aturan keranjang dan pesanan dijaga di sini. Web hanya memanggil fungsi.
--   - stock_qty tetap berarti stok yang bisa dibeli. Checkout menguranginya, batal mengembalikannya.
--   - Nilai enum untuk 1D-2 dan 1D-3 dibuat sekarang, supaya tidak perlu diubah lagi nanti.

create type public.order_status as enum (
  'pending', 'preparing', 'ready', 'completed', 'cancelled', 'expired'
);
create type public.payment_method as enum ('cash', 'qris', 'debit');
create type public.order_cancelled_by as enum ('customer', 'staff');
create type public.stock_reason as enum (
  'order', 'order_cancelled', 'order_expired', 'restock', 'opname', 'damaged', 'sold_in_store'
);

alter table public.store_settings
  add column max_active_orders int not null default 2 check (max_active_orders > 0),
  add column max_units_per_order int not null default 5 check (max_units_per_order > 0);

-- ── Tabel ─────────────────────────────────────────────────────────────────────

create table public.cart_items (
  customer_id uuid not null references public.profiles (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  qty int not null check (qty between 1 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (customer_id, variant_id)
);
create index cart_items_variant_id_idx on public.cart_items (variant_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^L2-[2-9A-HJKMNP-Z]{8}$'),
  -- Kosong setelah akun dihapus: riwayat dianonimkan, laporan tetap utuh (PRD A5).
  customer_id uuid references public.profiles (id) on delete set null,
  status public.order_status not null default 'pending',
  pickup_name text not null check (char_length(pickup_name) between 1 and 80),
  pickup_whatsapp text not null check (pickup_whatsapp ~ '^62[0-9]{8,13}$'),
  note text check (note is null or char_length(note) <= 200),
  total_idr int not null check (total_idr >= 0),
  preparing_at timestamptz,
  ready_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  expired_at timestamptz,
  -- Dipakai mulai 1D-2.
  pickup_deadline timestamptz,
  payment_method public.payment_method,
  cancel_reason text,
  cancelled_by public.order_cancelled_by,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_customer_status_idx on public.orders (customer_id, status);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete restrict,
  qty int not null check (qty between 1 and 3),
  unit_price_idr int not null check (unit_price_idr >= 0),
  -- Salinan "Merek Model · Varian" saat dipesan, supaya riwayat tetap terbaca.
  item_name text not null,
  unique (order_id, variant_id)
);
create index order_items_variant_id_idx on public.order_items (variant_id);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants (id) on delete restrict,
  delta int not null check (delta <> 0),
  reason public.stock_reason not null,
  actor uuid references auth.users (id) on delete set null,
  order_id uuid references public.orders (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index stock_movements_variant_created_idx
  on public.stock_movements (variant_id, created_at);
create index stock_movements_order_id_idx on public.stock_movements (order_id);

create table public.wishlist_items (
  customer_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (customer_id, product_id)
);
create index wishlist_items_product_id_idx on public.wishlist_items (product_id);

comment on table public.orders is 'Pesanan ambil di toko. Dibuat dan dibatalkan lewat fungsi.';
comment on table public.stock_movements is 'Riwayat stok. Hanya ditulis fungsi database.';

create trigger cart_items_set_updated_at before update on public.cart_items
  for each row execute function public.set_updated_at();
create trigger orders_set_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- ── Penjaga status dan kolom terkunci (C5, C7) ────────────────────────────────

create function public.orders_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.code <> old.code
    or new.total_idr <> old.total_idr
    or new.created_at <> old.created_at
    -- Pemilik hanya boleh menjadi kosong, yaitu saat akunnya dihapus.
    or (new.customer_id is not null and new.customer_id is distinct from old.customer_id)
  then
    raise exception 'order_locked' using errcode = 'P0001';
  end if;

  if new.status = old.status then
    return new;
  end if;

  -- Versi ketat. Langkah lompat, mundur, dan pemulihan diputuskan di 1D-2.
  if not (
    (old.status = 'pending' and new.status in ('preparing', 'cancelled'))
    or (old.status = 'preparing' and new.status in ('ready', 'cancelled'))
    or (old.status = 'ready' and new.status in ('completed', 'cancelled', 'expired'))
  ) then
    raise exception 'invalid_transition' using errcode = 'P0001';
  end if;

  case new.status
    when 'preparing' then new.preparing_at := now();
    when 'ready' then new.ready_at := now();
    when 'completed' then new.completed_at := now();
    when 'cancelled' then new.cancelled_at := now();
    when 'expired' then new.expired_at := now();
    else null;
  end case;
  return new;
end;
$$;

create trigger orders_guard before update on public.orders
  for each row execute function public.orders_guard();

create function public.order_items_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'order_locked' using errcode = 'P0001';
end;
$$;

create trigger order_items_guard before update on public.order_items
  for each row execute function public.order_items_guard();

-- Kode L2- + 8 karakter acak tanpa huruf mirip (pola new_reservation_code).
create function public.new_order_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_bytes bytea;
  v_code text;
  v_index int;
begin
  loop
    v_bytes := uuid_send(gen_random_uuid());
    v_code := 'L2-';
    foreach v_index in array array[0, 1, 2, 3, 4, 5, 10, 11] loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, v_index) % 31) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.orders o where o.code = v_code);
  end loop;
  return v_code;
end;
$$;

-- ── Keranjang ─────────────────────────────────────────────────────────────────

-- Varian yang masih dijual. Aturannya sama dengan catalog_items.
create function public.is_variant_sellable(p_variant_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.product_variants v
    join public.products p on p.id = v.product_id and p.is_active and p.is_for_sale
    join public.categories c on c.id = p.category_id and c.is_active
    where v.id = p_variant_id and v.is_active
  );
$$;

-- Baris keranjang milik sendiri, termasuk barang yang sudah disembunyikan RLS katalog, supaya
-- halaman bisa menandainya "Tidak dijual lagi".
create function public.cart_lines()
returns table (
  variant_id uuid,
  sku text,
  variant_name text,
  product_slug text,
  model_name text,
  brand_name text,
  category_slug text,
  image_path text,
  price_idr int,
  stock_qty int,
  sellable boolean,
  qty int,
  added_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if public.current_app_role() is distinct from 'customer' then
    raise exception 'not_customer' using errcode = 'P0001';
  end if;
  return query
    select
      v.id,
      v.sku,
      v.name,
      p.slug,
      p.model_name,
      b.name,
      c.slug,
      (
        select i.storage_path
        from public.product_images i
        where i.product_id = p.id
          and i.kind = 'main'
          and (i.variant_id = v.id or i.variant_id is null)
        order by (i.variant_id is null), i.sort_order, i.id
        limit 1
      ),
      v.price_idr,
      v.stock_qty,
      (v.is_active and p.is_active and p.is_for_sale and c.is_active),
      ci.qty,
      ci.created_at
    from public.cart_items ci
    join public.product_variants v on v.id = ci.variant_id
    join public.products p on p.id = v.product_id
    join public.brands b on b.id = p.brand_id
    join public.categories c on c.id = p.category_id
    where ci.customer_id = auth.uid()
    order by ci.created_at, v.sku;
end;
$$;

-- Menambah satu unit. Mengembalikan jumlah baru varian itu di keranjang.
create function public.cart_add(p_variant_id uuid)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_stock int;
  v_qty int;
  v_units int;
begin
  if v_user is null or public.current_app_role() is distinct from 'customer' then
    raise exception 'not_customer' using errcode = 'P0001';
  end if;
  -- Menyerialkan perubahan keranjang satu akun, supaya dua tab tidak bisa melewati batas unit.
  perform 1 from public.profiles p where p.id = v_user for no key update;

  if not public.is_variant_sellable(p_variant_id) then
    raise exception 'not_sellable' using errcode = 'P0001';
  end if;
  select v.stock_qty into v_stock from public.product_variants v where v.id = p_variant_id;
  if v_stock < 1 then
    raise exception 'out_of_stock' using errcode = 'P0001';
  end if;

  select coalesce(sum(c.qty), 0)::int,
    coalesce(sum(c.qty) filter (where c.variant_id = p_variant_id), 0)::int
    into v_units, v_qty
    from public.cart_items c
    where c.customer_id = v_user;
  if v_qty >= least(3, v_stock) then
    raise exception 'qty_limit' using errcode = 'P0001';
  end if;
  if v_units >= (select s.max_units_per_order from public.store_settings s) then
    raise exception 'order_units_limit' using errcode = 'P0001';
  end if;

  insert into public.cart_items as c (customer_id, variant_id, qty)
    values (v_user, p_variant_id, 1)
    on conflict (customer_id, variant_id) do update set qty = c.qty + 1;
  return v_qty + 1;
end;
$$;

-- Mengubah jumlah barang yang sudah ada di keranjang. 0 menghapusnya. Barang yang sudah dihapus di
-- tab lain tidak dihidupkan lagi.
create function public.cart_set_qty(p_variant_id uuid, p_qty int)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_qty int;
  v_others int;
begin
  if v_user is null or public.current_app_role() is distinct from 'customer' then
    raise exception 'not_customer' using errcode = 'P0001';
  end if;
  if p_qty is null or p_qty < 0 or p_qty > 3 then
    raise exception 'qty_limit' using errcode = 'P0001';
  end if;
  perform 1 from public.profiles p where p.id = v_user for no key update;

  if p_qty = 0 then
    delete from public.cart_items c where c.customer_id = v_user and c.variant_id = p_variant_id;
    return;
  end if;

  select c.qty into v_qty
    from public.cart_items c
    where c.customer_id = v_user and c.variant_id = p_variant_id;
  if v_qty is null then
    return;
  end if;

  -- Menurunkan selalu boleh, juga untuk barang yang stoknya kurang atau tidak dijual lagi.
  if p_qty > v_qty then
    if not public.is_variant_sellable(p_variant_id) then
      raise exception 'not_sellable' using errcode = 'P0001';
    end if;
    if p_qty > (select v.stock_qty from public.product_variants v where v.id = p_variant_id) then
      raise exception 'out_of_stock' using errcode = 'P0001';
    end if;
    select coalesce(sum(c.qty), 0)::int into v_others
      from public.cart_items c
      where c.customer_id = v_user and c.variant_id <> p_variant_id;
    if v_others + p_qty > (select s.max_units_per_order from public.store_settings s) then
      raise exception 'order_units_limit' using errcode = 'P0001';
    end if;
  end if;

  update public.cart_items c set qty = p_qty
    where c.customer_id = v_user and c.variant_id = p_variant_id;
end;
$$;

-- ── Akses ─────────────────────────────────────────────────────────────────────

alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.wishlist_items enable row level security;

revoke all on public.cart_items, public.orders, public.order_items, public.stock_movements,
  public.wishlist_items from public, anon, authenticated;
grant select on public.cart_items, public.orders, public.order_items, public.stock_movements
  to authenticated;
grant select, insert, delete on public.wishlist_items to authenticated;

create policy "cart_items: pelanggan baca miliknya" on public.cart_items
  for select to authenticated
  using (customer_id = (select auth.uid()));

create policy "orders: pelanggan baca miliknya, staf baca semua" on public.orders
  for select to authenticated
  using (customer_id = (select auth.uid()) or (select public.is_staff()));

create policy "order_items: baca kalau pesanannya terlihat" on public.order_items
  for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));

create policy "stock_movements: staf baca" on public.stock_movements
  for select to authenticated
  using ((select public.is_staff()));

create policy "wishlist_items: pelanggan baca miliknya" on public.wishlist_items
  for select to authenticated
  using (customer_id = (select auth.uid()));
create policy "wishlist_items: pelanggan simpan produk katalog" on public.wishlist_items
  for insert to authenticated
  with check (
    customer_id = (select auth.uid())
    and (select public.current_app_role()) = 'customer'
    and exists (select 1 from public.catalog_items ci where ci.id = wishlist_items.product_id)
  );
create policy "wishlist_items: pelanggan hapus miliknya" on public.wishlist_items
  for delete to authenticated
  using (customer_id = (select auth.uid()));

revoke execute on function public.orders_guard() from public, anon, authenticated;
revoke execute on function public.order_items_guard() from public, anon, authenticated;
revoke execute on function public.new_order_code() from public, anon, authenticated;
revoke execute on function public.is_variant_sellable(uuid) from public, anon, authenticated;
grant execute on function public.new_order_code() to service_role;
revoke execute on function public.cart_lines() from public, anon;
revoke execute on function public.cart_add(uuid) from public, anon;
revoke execute on function public.cart_set_qty(uuid, int) from public, anon;
grant execute on function public.cart_lines() to authenticated;
grant execute on function public.cart_add(uuid) to authenticated;
grant execute on function public.cart_set_qty(uuid, int) to authenticated;
