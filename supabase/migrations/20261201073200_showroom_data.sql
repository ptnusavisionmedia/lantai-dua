-- Fase 1C-4: data showroom untuk tamu (PRD §9.8 S1–S3; desain 1C-4 §6.1, §6.2, §6.2a).
--   - store_settings.directions: petunjuk ke lantai dua. Terbaca publik lewat policy yang sudah ada.
--   - showroom_units: unit demo yang terlihat publik beserta jam pakai reservasinya.
--   - showroom_seats: jam pakai meja per area yang bisa direservasi.
--   Tamu tetap tidak bisa membaca reservations, reservation_items, reservation_seats, dan
--   demo_unit_occupancy. Kedua fungsi hanya mengembalikan periode dan penanda, tanpa kode reservasi,
--   id item, nomor meja, atau pemesan. Jadwal dibatasi 8 hari ke depan.
--   Periode dikembalikan sebagai jsonb [{from, to}], karena PostgREST mengirim tstzrange sebagai teks.

alter table public.store_settings add column directions text;

create function public.showroom_units(p_until timestamptz)
returns table (
  unit_id uuid,
  status public.demo_unit_status,
  service_until timestamptz,
  variant_id uuid,
  sku text,
  variant_name text,
  product_slug text,
  model_name text,
  brand_name text,
  category_slug text,
  category_name text,
  category_sort int,
  try_mode public.try_mode,
  area_id uuid,
  area_name text,
  area_kind public.demo_area_kind,
  area_capacity int,
  area_reservable boolean,
  area_sort int,
  overdue_session boolean,
  busy jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  with w as (
    select tstzrange(now(), greatest(now(), least(p_until, now() + interval '8 days')), '[)') as span
  )
  select
    u.id,
    u.status,
    u.service_until,
    v.id,
    v.sku,
    v.name,
    p.slug,
    p.model_name,
    b.name,
    c.slug,
    c.name,
    (g.sort_order * 1000 + c.sort_order)::int,
    c.try_mode,
    a.id,
    a.name,
    a.kind,
    a.capacity,
    a.is_reservable,
    a.sort_order,
    -- Sesi Check-in yang slotnya sudah berakhir tetapi belum ditandai Selesai. Hanya penanda.
    exists (
      select 1
      from public.reservation_items i
      join public.reservations r on r.id = i.reservation_id
      where i.unit_id = u.id and i.is_active and r.status = 'checked_in' and r.ends_at <= now()
    ),
    -- Hanya pemakaian dari item reservasi. Blok servis sudah terlihat dari status dan service_until.
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object('from', lower(o.period), 'to', upper(o.period))
          order by lower(o.period)
        )
        from public.demo_unit_occupancy o, w
        where o.unit_id = u.id and o.item_id is not null and o.period && w.span
      ),
      '[]'::jsonb
    )
  from public.demo_units u
  join public.demo_areas a on a.id = u.area_id and a.is_active
  join public.product_variants v on v.id = u.variant_id and v.is_active
  join public.products p on p.id = v.product_id and p.is_active and p.is_for_sale
  join public.categories c on c.id = p.category_id and c.is_active
  join public.category_groups g on g.id = c.group_id
  join public.brands b on b.id = p.brand_id
  where u.status <> 'retired';
$$;

create function public.showroom_seats(p_until timestamptz)
returns table (area_id uuid, capacity int, seats jsonb, overdue_sessions int)
language sql
stable
security definer
set search_path = ''
as $$
  with w as (
    select tstzrange(now(), greatest(now(), least(p_until, now() + interval '8 days')), '[)') as span
  )
  select
    a.id,
    a.capacity,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object('from', lower(s.period), 'to', upper(s.period))
          order by lower(s.period)
        )
        from public.reservation_seats s
        join public.reservations r on r.id = s.reservation_id, w
        where s.area_id = a.id
          and s.is_active
          and r.status in ('scheduled', 'checked_in')
          and s.period && w.span
      ),
      '[]'::jsonb
    ),
    (
      select count(distinct r.id)
      from public.reservation_seats s
      join public.reservations r on r.id = s.reservation_id
      where s.area_id = a.id and s.is_active and r.status = 'checked_in' and r.ends_at <= now()
    )::int
  from public.demo_areas a
  where a.is_active and a.is_reservable
  order by a.sort_order;
$$;

revoke execute on function public.showroom_units(timestamptz) from public;
revoke execute on function public.showroom_seats(timestamptz) from public;
grant execute on function public.showroom_units(timestamptz) to anon, authenticated;
grant execute on function public.showroom_seats(timestamptz) to anon, authenticated;
