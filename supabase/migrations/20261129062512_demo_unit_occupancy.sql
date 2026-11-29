-- Fase 1C-3: masa servis menutup unit (desain 1C-3 §5.4, §6.1, §6.2, §6.4; PRD §11.1 poin 1).
--   - demo_units mendapat perkiraan selesai servis (service_until) dan waktu perubahan status.
--   - Masa servis dan pensiun disimpan di demo_unit_blocks.
--   - demo_unit_occupancy berisi setiap pemakaian unit: item reservasi aktif dan blok yang sedang
--     berjalan. Satu exclusion constraint menolak semua bentrok, dari jalur mana pun.
--   - Perencana memakai tabel pemakaian, jadi unit bisa direservasi lagi setelah perkiraan lewat.
--   - Item reservasi boleh tanpa unit (unit hilang karena servis). Prosesnya ditambahkan di migrasi
--     berikutnya. Di migrasi ini, servis yang bentrok dengan reservasi aktif masih ditolak.

-- ── Kolom baru ────────────────────────────────────────────────────────────────

alter table public.demo_units
  add column service_until timestamptz,
  add column status_changed_at timestamptz not null default now(),
  add constraint demo_units_service_until_only_servicing
    check (status = 'servicing' or service_until is null);

comment on column public.demo_units.service_until is
  'Perkiraan selesai servis. Kosong dengan status servicing berarti servis tanpa batas.';

alter table public.reservation_items
  alter column unit_id drop not null,
  add column lost_unit_id uuid references public.demo_units (id) on delete restrict,
  add constraint reservation_items_unit_or_lost check ((unit_id is null) <> (lost_unit_id is null));
create index reservation_items_lost_unit_id_idx on public.reservation_items (lost_unit_id);

comment on column public.reservation_items.lost_unit_id is
  'Unit yang hilang karena servis atau pensiun, dan belum ada penggantinya.';

-- Unit harus milik varian yang dipesan. Item tanpa unit dilewati.
create or replace function public.validate_reservation_item()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.unit_id is not null and not exists (
    select 1 from public.demo_units u where u.id = new.unit_id and u.variant_id = new.variant_id
  ) then
    raise exception 'Unit demo bukan milik varian ini.' using errcode = '22023';
  end if;
  return new;
end;
$$;

-- ── Blok servis dan pensiun ───────────────────────────────────────────────────

create table public.demo_unit_blocks (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.demo_units (id) on delete cascade,
  period tstzrange not null,
  kind text not null check (kind in ('service', 'retired')),
  -- Blok yang sedang berjalan. Blok yang selesai tetap disimpan sebagai riwayat.
  is_current boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index demo_unit_blocks_unit_id_idx on public.demo_unit_blocks (unit_id);
create unique index demo_unit_blocks_one_current on public.demo_unit_blocks (unit_id) where is_current;

comment on table public.demo_unit_blocks is
  'Masa servis dan pensiun unit demo. Hanya ditulis trigger pada demo_units.';

create trigger demo_unit_blocks_set_updated_at before update on public.demo_unit_blocks
  for each row execute function public.set_updated_at();

-- ── Tabel pemakaian unit ──────────────────────────────────────────────────────

create table public.demo_unit_occupancy (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.demo_units (id) on delete cascade,
  period tstzrange not null,
  item_id uuid unique references public.reservation_items (id) on delete cascade,
  block_id uuid unique references public.demo_unit_blocks (id) on delete cascade,
  constraint demo_unit_occupancy_one_source check ((item_id is null) <> (block_id is null)),
  constraint demo_unit_occupancy_no_overlap exclude using gist (
    unit_id with =,
    period with &&
  )
);

comment on table public.demo_unit_occupancy is
  'Internal: setiap pemakaian unit (item reservasi aktif atau blok berjalan). Dijaga trigger.';

-- Item reservasi aktif yang punya unit memegang unit itu.
create function public.sync_item_occupancy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_active and new.unit_id is not null then
    insert into public.demo_unit_occupancy (unit_id, period, item_id)
      values (new.unit_id, new.period, new.id)
      on conflict (item_id) do update
        set unit_id = excluded.unit_id, period = excluded.period
        where public.demo_unit_occupancy.unit_id is distinct from excluded.unit_id
          or public.demo_unit_occupancy.period is distinct from excluded.period;
  else
    delete from public.demo_unit_occupancy o where o.item_id = new.id;
  end if;
  return null;
end;
$$;

create trigger reservation_items_sync_occupancy
  after insert or update of unit_id, period, is_active on public.reservation_items
  for each row execute function public.sync_item_occupancy();

-- Blok yang sedang berjalan memegang unitnya. Blok yang selesai keluar dari tabel pemakaian.
create function public.sync_block_occupancy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_current then
    insert into public.demo_unit_occupancy (unit_id, period, block_id)
      values (new.unit_id, new.period, new.id)
      on conflict (block_id) do update
        set period = excluded.period
        where public.demo_unit_occupancy.period is distinct from excluded.period;
  else
    delete from public.demo_unit_occupancy o where o.block_id = new.id;
  end if;
  return null;
end;
$$;

create trigger demo_unit_blocks_sync_occupancy
  after insert or update of period, is_current on public.demo_unit_blocks
  for each row execute function public.sync_block_occupancy();

-- ── Status unit menjadi sumber blok ───────────────────────────────────────────

create function public.demo_units_before_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    new.status_changed_at := now();
  end if;
  -- Keluar dari servis tanpa menyebut perkiraan: perkiraan lama ikut dihapus.
  if tg_op = 'UPDATE' and new.status <> 'servicing'
    and new.service_until is not distinct from old.service_until then
    new.service_until := null;
  end if;
  if new.service_until is not null
    and (tg_op = 'INSERT' or new.service_until is distinct from old.service_until)
    and new.service_until <= now()
  then
    raise exception 'until_past' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger demo_units_before_status
  before insert or update of status, service_until on public.demo_units
  for each row execute function public.demo_units_before_status();

-- Menyesuaikan blok berjalan dengan status dan perkiraan unit.
create function public.demo_units_after_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_block public.demo_unit_blocks;
  v_kind text;
  v_until timestamptz;
begin
  select * into v_block from public.demo_unit_blocks b
    where b.unit_id = new.id and b.is_current
    for update;

  if new.status in ('servicing', 'retired') then
    v_kind := case new.status when 'retired' then 'retired' else 'service' end;
    v_until := coalesce(new.service_until, 'infinity'::timestamptz);

    if v_block.id is not null and v_block.kind = v_kind and upper(v_block.period) > now() then
      -- Blok yang sama masih berjalan: perkiraannya dimundurkan atau dimajukan.
      if upper(v_block.period) is distinct from v_until then
        update public.demo_unit_blocks
          set period = tstzrange(lower(period), v_until, '[)')
          where id = v_block.id;
      end if;
      return null;
    end if;

    if v_block.id is not null and v_block.kind = v_kind
      and tg_op = 'UPDATE' and new.service_until is not distinct from old.service_until then
      -- Perkiraan sudah lewat dan tidak diubah: blok lama dibiarkan.
      return null;
    end if;

    if v_block.id is not null then
      update public.demo_unit_blocks
        set is_current = false,
            period = tstzrange(lower(period), greatest(lower(period), least(upper(period), now())), '[)')
        where id = v_block.id;
    end if;
    insert into public.demo_unit_blocks (unit_id, period, kind, created_by)
      values (new.id, tstzrange(now(), v_until, '[)'), v_kind, auth.uid());
  elsif v_block.id is not null then
    update public.demo_unit_blocks
      set is_current = false,
          period = tstzrange(lower(period), greatest(lower(period), least(upper(period), now())), '[)')
      where id = v_block.id;
  end if;
  return null;
end;
$$;

create trigger demo_units_after_status
  after insert or update of status, service_until on public.demo_units
  for each row execute function public.demo_units_after_status();

-- ── Isi awal ──────────────────────────────────────────────────────────────────

insert into public.demo_unit_occupancy (unit_id, period, item_id)
  select i.unit_id, i.period, i.id
  from public.reservation_items i
  where i.is_active and i.unit_id is not null;

-- Unit yang sudah diservis atau pensiun menjadi blok tanpa batas (desain 1C-3 §6.1).
insert into public.demo_unit_blocks (unit_id, period, kind)
  select u.id, tstzrange(now(), 'infinity', '[)'),
    case u.status when 'retired' then 'retired' else 'service' end
  from public.demo_units u
  where u.status in ('servicing', 'retired');

-- ── Perencana ─────────────────────────────────────────────────────────────────

create or replace view public.reservable_unit_list as
  select u.id as unit_id, u.code, u.variant_id, u.area_id, u.status, u.service_until
  from public.demo_units u
  join public.demo_areas a on a.id = u.area_id and a.is_active and a.is_reservable
  join public.product_variants v on v.id = u.variant_id and v.is_active
  join public.products p on p.id = v.product_id and p.is_active and p.is_for_sale
  join public.categories c on c.id = p.category_id and c.is_active and c.try_mode = 'unit'
  where u.status in ('available', 'in_use', 'servicing');

-- Unit kosong = tidak ada baris pemakaian yang tumpang tindih. Status tidak lagi menentukan,
-- kecuali pensiun (tidak masuk daftar).
create or replace function public.plan_reservation(p_variant_ids uuid[], p_period tstzrange, p_customer uuid)
returns table (reason text, reason_variant_id uuid, plan jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_variant uuid;
  v_unit uuid;
  v_area uuid;
  v_free int;
  v_blocked int;
  v_total int;
  v_plan jsonb := '[]'::jsonb;
  v_seated uuid[] := '{}';
  v_desk_full boolean := false;
  v_servicing uuid;
  v_taken uuid;
begin
  if p_customer is not null and exists (
    select 1 from public.reservations r
    where r.customer_id = p_customer
      and r.status in ('scheduled', 'checked_in')
      and tstzrange(r.starts_at, r.ends_at, '[)') && p_period
  ) then
    return query select 'own_overlap'::text, null::uuid, null::jsonb;
    return;
  end if;

  if coalesce(array_length(p_variant_ids, 1), 0) = 0 then
    v_area := public.default_reservation_area();
    if v_area is null or not public.area_has_free_seat(v_area, p_period) then
      return query select 'desk_full'::text, null::uuid, null::jsonb;
    else
      return query select null::text, null::uuid, '[]'::jsonb;
    end if;
    return;
  end if;

  foreach v_variant in array p_variant_ids loop
    v_unit := null;
    v_area := null;
    select ru.unit_id, ru.area_id into v_unit, v_area
    from public.reservable_unit_list ru
    where ru.variant_id = v_variant
      and not exists (
        select 1 from public.demo_unit_occupancy o
        where o.unit_id = ru.unit_id and o.period && p_period
      )
      and (ru.area_id = any (v_seated) or public.area_has_free_seat(ru.area_id, p_period))
    order by ru.code
    limit 1;

    if v_unit is not null then
      v_plan := v_plan || jsonb_build_array(
        jsonb_build_object('variant_id', v_variant, 'unit_id', v_unit, 'area_id', v_area)
      );
      if not (v_area = any (v_seated)) then
        v_seated := v_seated || v_area;
      end if;
      continue;
    end if;

    -- Kenapa tidak ada unit: meja penuh, semua unit dalam masa servis, atau ada yang sudah dipesan.
    select
      (count(*) filter (
        where not exists (
          select 1 from public.demo_unit_occupancy o
          where o.unit_id = ru.unit_id and o.period && p_period
        )
      ))::int,
      (count(*) filter (
        where exists (
          select 1 from public.demo_unit_occupancy o
          where o.unit_id = ru.unit_id and o.block_id is not null and o.period && p_period
        )
      ))::int,
      count(*)::int
      into v_free, v_blocked, v_total
    from public.reservable_unit_list ru
    where ru.variant_id = v_variant;

    if v_free > 0 then
      v_desk_full := true;
    elsif v_blocked = v_total then
      v_servicing := coalesce(v_servicing, v_variant);
    else
      v_taken := coalesce(v_taken, v_variant);
    end if;
  end loop;

  if v_desk_full then
    return query select 'desk_full'::text, null::uuid, null::jsonb;
  elsif v_servicing is not null then
    return query select 'unit_servicing'::text, v_servicing, null::jsonb;
  elsif v_taken is not null then
    return query select 'unit_taken'::text, v_taken, null::jsonb;
  else
    return query select null::text, null::uuid, v_plan;
  end if;
end;
$$;

-- Bentuk hasil berubah (servicing_until), jadi fungsi dibuat ulang.
drop function public.reservable_variants();

create function public.reservable_variants()
returns table (
  variant_id uuid,
  sku text,
  variant_name text,
  product_slug text,
  model_name text,
  brand_name text,
  category_slug text,
  category_name text,
  category_sort int,
  area_id uuid,
  area_name text,
  assignable_units int,
  servicing_units int,
  servicing_until timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    v.id,
    v.sku,
    v.name,
    p.slug,
    p.model_name,
    b.name,
    c.slug,
    c.name,
    (g.sort_order * 1000 + c.sort_order)::int,
    (array_agg(ru.area_id order by ru.code))[1],
    (array_agg(a.name order by ru.code))[1],
    -- Servis tanpa perkiraan menutup unit sampai ada perkiraan (desain 1C-3 §5.4).
    (count(*) filter (where not (ru.status = 'servicing' and ru.service_until is null)))::int,
    (count(*) filter (where ru.status = 'servicing'))::int,
    case
      when bool_and(ru.status = 'servicing' and ru.service_until is not null)
        then min(ru.service_until)
    end
  from public.reservable_unit_list ru
  join public.product_variants v on v.id = ru.variant_id
  join public.products p on p.id = v.product_id
  join public.brands b on b.id = p.brand_id
  join public.categories c on c.id = p.category_id
  join public.category_groups g on g.id = c.group_id
  join public.demo_areas a on a.id = ru.area_id
  group by v.id, v.sku, v.name, v.sort_order, p.slug, p.model_name, b.name, c.slug, c.name,
    g.sort_order, c.sort_order
  order by g.sort_order, c.sort_order, b.name, p.model_name, v.sort_order, v.sku;
$$;

-- ── create_reservation: sama dengan 1C-2, ditambah pemetaan constraint pemakaian unit ──────

create or replace function public.create_reservation(
  p_variant_ids uuid[],
  p_starts_at timestamptz,
  p_note text default null
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_settings public.store_settings;
  v_count int;
  v_local timestamp;
  v_day date;
  v_minute int;
  v_open int;
  v_close int;
  v_ends timestamptz;
  v_period tstzrange;
  v_key text;
  v_reason text;
  v_reason_variant uuid;
  v_plan jsonb;
  v_id uuid;
  v_code text;
  v_item jsonb;
  v_area uuid;
  v_seat int;
  v_constraint text;
begin
  if v_user is null or public.current_app_role() is distinct from 'customer' then
    raise exception 'not_customer' using errcode = 'P0001';
  end if;

  -- Staf mungkin perlu menghubungi pelanggan (A4).
  if not exists (
    select 1 from public.profiles p where p.id = v_user and p.whatsapp is not null
  ) then
    raise exception 'whatsapp_required' using errcode = 'P0001';
  end if;

  select * into v_settings from public.store_settings limit 1;

  v_count := coalesce(array_length(p_variant_ids, 1), 0);
  if v_count < 1 or v_count > 4
    or (select count(distinct x) from unnest(p_variant_ids) as x) <> v_count
    or exists (
      select 1 from unnest(p_variant_ids) as x
      where x is null
        or not exists (select 1 from public.reservable_units() ru where ru.variant_id = x)
    )
  then
    raise exception 'invalid_items' using errcode = 'P0001';
  end if;

  -- Jadwal dalam WIB: tepat di slot, dalam jam buka, bukan hari libur.
  v_local := p_starts_at at time zone 'Asia/Jakarta';
  v_day := v_local::date;
  v_minute := extract(hour from v_local)::int * 60 + extract(minute from v_local)::int;
  select extract(hour from h.opens_at)::int * 60 + extract(minute from h.opens_at)::int,
         extract(hour from h.closes_at)::int * 60 + extract(minute from h.closes_at)::int
    into v_open, v_close
    from public.opening_hours h
    where h.isodow = extract(isodow from v_day)::int;
  if v_open is null
    or exists (select 1 from public.store_closures c where c.date = v_day)
    or extract(second from v_local) <> 0
    or v_minute < v_open
    or v_minute + v_settings.session_minutes > v_close
    or (v_minute - v_open) % v_settings.session_minutes <> 0
  then
    raise exception 'outside_hours' using errcode = 'P0001';
  end if;
  if p_starts_at < now() + make_interval(mins => v_settings.min_lead_minutes) then
    raise exception 'too_soon' using errcode = 'P0001';
  end if;
  if v_day > (now() at time zone 'Asia/Jakarta')::date + v_settings.max_days_ahead then
    raise exception 'too_far' using errcode = 'P0001';
  end if;

  v_ends := p_starts_at + make_interval(mins => v_settings.session_minutes);
  v_period := tstzrange(p_starts_at, v_ends, '[)');

  -- Kunci dalam urutan tetap: pelanggan, area slot ini, lalu varian. Constraint tetap penjaga terakhir.
  for v_key in
    select k from (
      select 'res-customer:' || v_user::text as k
      union
      select 'res-area:' || ru.area_id::text || ':' || extract(epoch from p_starts_at)::bigint::text
        from public.reservable_units() ru where ru.variant_id = any (p_variant_ids)
      union
      select 'res-variant:' || x::text from unnest(p_variant_ids) as x
    ) keys
    order by k
  loop
    perform pg_advisory_xact_lock(hashtextextended(v_key, 0));
  end loop;

  if (
    select count(*) from public.reservations r
    where r.customer_id = v_user and r.created_at > now() - interval '24 hours'
  ) >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  if (
    select count(*) from public.reservations r
    where r.customer_id = v_user
      and r.status in ('scheduled', 'checked_in')
      and r.ends_at > now()
  ) >= v_settings.max_active_reservations then
    raise exception 'too_many_active' using errcode = 'P0001';
  end if;

  select p.reason, p.reason_variant_id, p.plan into v_reason, v_reason_variant, v_plan
    from public.plan_reservation(p_variant_ids, v_period, v_user) p;
  if v_reason is not null then
    raise exception '%', v_reason using errcode = 'P0001', detail = coalesce(v_reason_variant::text, '');
  end if;

  begin
    v_code := public.new_reservation_code();
    insert into public.reservations (code, customer_id, starts_at, ends_at, note)
      values (v_code, v_user, p_starts_at, v_ends, nullif(left(btrim(coalesce(p_note, '')), 500), ''))
      returning id into v_id;

    for v_item in select * from jsonb_array_elements(v_plan) loop
      insert into public.reservation_items (reservation_id, variant_id, unit_id, period)
        values (v_id, (v_item ->> 'variant_id')::uuid, (v_item ->> 'unit_id')::uuid, v_period);
    end loop;

    for v_area in
      select distinct (e ->> 'area_id')::uuid from jsonb_array_elements(v_plan) as e
    loop
      select min(n) into v_seat
        from generate_series(1, (select a.capacity from public.demo_areas a where a.id = v_area)) as n
        where not exists (
          select 1 from public.reservation_seats s
          where s.area_id = v_area and s.seat_no = n and s.is_active and s.period && v_period
        );
      if v_seat is null then
        raise exception 'desk_full' using errcode = 'P0001';
      end if;
      insert into public.reservation_seats (reservation_id, area_id, seat_no, period)
        values (v_id, v_area, v_seat, v_period);
    end loop;
  exception when exclusion_violation then
    get stacked diagnostics v_constraint = constraint_name;
    raise exception '%', case v_constraint
      when 'reservation_items_no_unit_overlap' then 'unit_taken'
      when 'demo_unit_occupancy_no_overlap' then 'unit_taken'
      when 'reservation_seats_no_overlap' then 'desk_full'
      else 'own_overlap'
    end using errcode = 'P0001';
  end;

  return v_code;
end;
$$;

-- ── Hak akses ─────────────────────────────────────────────────────────────────

alter table public.demo_unit_blocks enable row level security;
alter table public.demo_unit_occupancy enable row level security;

create policy "demo_unit_blocks: staf baca" on public.demo_unit_blocks
  for select to authenticated
  using (public.is_staff());

-- Tabel pemakaian hanya dibaca fungsi database.
revoke all on public.demo_unit_occupancy from public, anon, authenticated;
revoke insert, update, delete, truncate on public.demo_unit_blocks from public, anon, authenticated;

-- View tetap internal (create or replace mempertahankan hak, ditulis ulang supaya jelas).
revoke all on public.reservable_unit_list from public, anon, authenticated;

revoke execute on function public.reservable_variants() from public;
grant execute on function public.reservable_variants() to anon, authenticated;
revoke execute on function public.plan_reservation(uuid[], tstzrange, uuid) from public, anon, authenticated;
revoke execute on function public.sync_item_occupancy() from public, anon, authenticated;
revoke execute on function public.sync_block_occupancy() from public, anon, authenticated;
revoke execute on function public.demo_units_before_status() from public, anon, authenticated;
revoke execute on function public.demo_units_after_status() from public, anon, authenticated;
