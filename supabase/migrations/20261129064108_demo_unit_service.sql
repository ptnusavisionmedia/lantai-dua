-- Fase 1C-3: servis memindahkan reservasi terdampak (PRD §9.6 R6, §9.10 O5, §11.1 poin 6;
-- desain 1C-3 §5.3, §5.4, §5.7, §6.2, §6.3).
--   - Setiap perubahan status atau perkiraan unit, dari jalur mana pun, memindahkan item reservasi
--     yang terdampak ke unit lain dengan varian dan area sama, atau menandainya belum dapat unit.
--   - Saat masa servis memendek atau selesai, item yang belum dapat unit dicoba dipulihkan.
--   - Setiap perubahan dicatat di demo_unit_events.
--   - Operator memakai staff_set_unit_status. Pelanggan bisa melepas item yang belum dapat unit.

-- ── Riwayat unit ──────────────────────────────────────────────────────────────

create table public.demo_unit_events (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.demo_units (id) on delete cascade,
  old_status public.demo_unit_status not null,
  new_status public.demo_unit_status not null,
  service_until timestamptz,
  note text check (note is null or char_length(note) <= 200),
  actor_id uuid references auth.users (id) on delete set null,
  -- clock_timestamp supaya beberapa baris dalam satu transaksi tetap berurutan.
  created_at timestamptz not null default clock_timestamp()
);
create index demo_unit_events_unit_created_idx on public.demo_unit_events (unit_id, created_at desc);

comment on table public.demo_unit_events is
  'Riwayat status unit demo. Hanya ditulis trigger dan fungsi staf. Catatan hanya terbaca staf.';

-- ── Pemindahan dan pemulihan item ─────────────────────────────────────────────

-- Kunci yang sama dengan create_reservation, supaya pemesanan dan servis untuk varian yang sama
-- berjalan bergantian dan masing-masing melihat hasil yang lain.
create function public.lock_variant(p_variant uuid)
returns void
language sql
volatile
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('res-variant:' || p_variant::text, 0));
$$;

-- Item aktif pada unit itu yang bertabrakan dengan p_period dipindah ke unit lain dengan varian dan
-- area sama, atau ditandai belum dapat unit. Sesi yang sedang berjalan hanya dipindah ke unit
-- available, karena unitnya harus bisa langsung diserahkan.
create function public.displace_unit_items(p_unit uuid, p_period tstzrange)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_unit public.demo_units;
  v_item record;
  v_cand uuid;
  v_moved boolean;
begin
  select * into v_unit from public.demo_units u where u.id = p_unit;
  perform public.lock_variant(v_unit.variant_id);

  for v_item in
    select i.id, i.variant_id, i.period
    from public.reservation_items i
    where i.unit_id = p_unit and i.is_active and i.period && p_period
    order by lower(i.period)
    for update
  loop
    v_moved := false;
    for v_cand in
      select ru.unit_id
      from public.reservable_unit_list ru
      where ru.variant_id = v_item.variant_id
        and ru.area_id = v_unit.area_id
        and ru.unit_id <> p_unit
        and (not (v_item.period @> now()) or ru.status = 'available')
        and not exists (
          select 1 from public.demo_unit_occupancy o
          where o.unit_id = ru.unit_id and o.period && v_item.period
        )
      order by ru.code
    loop
      begin
        update public.reservation_items set unit_id = v_cand where id = v_item.id;
        v_moved := true;
        exit;
      exception when exclusion_violation then
        -- Kalah balapan dengan reservasi lain: coba kandidat berikutnya.
        null;
      end;
    end loop;

    if not v_moved then
      update public.reservation_items
        set unit_id = null, lost_unit_id = p_unit
        where id = v_item.id;
    end if;
  end loop;
end;
$$;

-- Mencoba memberi unit kepada satu item yang belum dapat unit, mulai dari unit lamanya.
create function public.try_assign_lost_item(p_item uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_item public.reservation_items;
  v_area uuid;
  v_cand uuid;
begin
  select * into v_item from public.reservation_items i where i.id = p_item for update;
  if not found or v_item.unit_id is not null or not v_item.is_active
    or upper(v_item.period) <= now()
  then
    return false;
  end if;
  select u.area_id into v_area from public.demo_units u where u.id = v_item.lost_unit_id;
  perform public.lock_variant(v_item.variant_id);

  for v_cand in
    select ru.unit_id
    from public.reservable_unit_list ru
    where ru.variant_id = v_item.variant_id
      and ru.area_id = v_area
      and (not (v_item.period @> now()) or ru.status = 'available')
      and not exists (
        select 1 from public.demo_unit_occupancy o
        where o.unit_id = ru.unit_id and o.period && v_item.period
      )
    order by (ru.unit_id = v_item.lost_unit_id) desc, ru.code
  loop
    begin
      update public.reservation_items
        set unit_id = v_cand, lost_unit_id = null
        where id = p_item;
      return true;
    exception when exclusion_violation then
      null;
    end;
  end loop;
  return false;
end;
$$;

create function public.heal_unit_items(p_unit uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_item uuid;
begin
  for v_item in
    select i.id from public.reservation_items i
    where i.lost_unit_id = p_unit and i.is_active and upper(i.period) > now()
    order by lower(i.period)
  loop
    perform public.try_assign_lost_item(v_item);
  end loop;
end;
$$;

-- ── Trigger status unit, versi lengkap ────────────────────────────────────────

create or replace function public.demo_units_after_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_block public.demo_unit_blocks;
  v_kind text;
  v_until timestamptz;
  v_target tstzrange;
  v_heal boolean := false;
begin
  if tg_op = 'UPDATE' and (
    new.status is distinct from old.status or new.service_until is distinct from old.service_until
  ) then
    insert into public.demo_unit_events (unit_id, old_status, new_status, service_until, note, actor_id)
      values (
        new.id, old.status, new.status, new.service_until,
        nullif(current_setting('lantai_dua.unit_note', true), ''), auth.uid()
      );
  end if;

  select * into v_block from public.demo_unit_blocks b
    where b.unit_id = new.id and b.is_current
    for update;

  if new.status in ('servicing', 'retired') then
    v_kind := case new.status when 'retired' then 'retired' else 'service' end;
    v_until := coalesce(new.service_until, 'infinity'::timestamptz);

    if v_block.id is not null and v_block.kind = v_kind and upper(v_block.period) > now() then
      -- Blok yang sama masih berjalan: perkiraan dimundurkan (proses bagian baru) atau dimajukan.
      if upper(v_block.period) is distinct from v_until then
        v_target := tstzrange(lower(v_block.period), v_until, '[)');
        if v_until > upper(v_block.period) then
          perform public.displace_unit_items(new.id, v_target);
        else
          v_heal := true;
        end if;
        update public.demo_unit_blocks set period = v_target where id = v_block.id;
      end if;
    elsif v_block.id is not null and v_block.kind = v_kind
      and tg_op = 'UPDATE' and new.service_until is not distinct from old.service_until then
      -- Perkiraan sudah lewat dan tidak diubah: blok lama dibiarkan.
      null;
    else
      -- Masa baru mulai sekarang: unit baru diservis, perpanjangan setelah perkiraan lewat, atau pensiun.
      v_target := tstzrange(now(), v_until, '[)');
      perform public.displace_unit_items(new.id, v_target);
      if v_block.id is not null then
        update public.demo_unit_blocks
          set is_current = false,
              period = tstzrange(lower(period), greatest(lower(period), least(upper(period), now())), '[)')
          where id = v_block.id;
      end if;
      insert into public.demo_unit_blocks (unit_id, period, kind, created_by)
        values (new.id, v_target, v_kind, auth.uid());
    end if;
  elsif v_block.id is not null then
    update public.demo_unit_blocks
      set is_current = false,
          period = tstzrange(lower(period), greatest(lower(period), least(upper(period), now())), '[)')
      where id = v_block.id;
    v_heal := true;
  end if;

  if v_heal then
    perform public.heal_unit_items(new.id);
  end if;
  return null;
end;
$$;

-- ── Fungsi staf ───────────────────────────────────────────────────────────────

create function public.staff_set_unit_status(
  p_code text,
  p_status public.demo_unit_status,
  p_until timestamptz default null,
  p_note text default null,
  p_from public.demo_unit_status default null
)
returns table (kind text, reservation_code text, starts_at timestamptz, unit_code text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_unit public.demo_units;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_until timestamptz;
  v_affected uuid[];
  v_lost uuid[];
begin
  if not public.is_staff() then
    raise exception 'not_staff' using errcode = 'P0001';
  end if;
  select * into v_unit from public.demo_units u where u.code = p_code for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if v_unit.status = 'retired' then
    raise exception 'unit_retired' using errcode = 'P0001';
  end if;
  -- Tombol di layar yang sudah basi tidak boleh mengubah status yang baru diubah orang lain.
  if p_from is not null and p_from is distinct from v_unit.status then
    raise exception 'status_changed' using errcode = 'P0001';
  end if;
  if p_status = 'retired' then
    raise exception 'invalid_transition' using errcode = 'P0001';
  end if;
  if char_length(v_note) > 200 then
    raise exception 'note_too_long' using errcode = 'P0001';
  end if;
  if p_status = 'servicing' then
    if p_until is null then
      raise exception 'until_required' using errcode = 'P0001';
    end if;
    if p_until <= now() then
      raise exception 'until_past' using errcode = 'P0001';
    end if;
    if p_until > now() + interval '30 days' then
      raise exception 'until_too_far' using errcode = 'P0001';
    end if;
    v_until := p_until;
  end if;

  if p_status = v_unit.status and v_until is not distinct from v_unit.service_until then
    -- Status sama: hanya catatan yang disimpan, kalau ada.
    if v_note is not null then
      insert into public.demo_unit_events (unit_id, old_status, new_status, service_until, note, actor_id)
        values (v_unit.id, v_unit.status, v_unit.status, v_unit.service_until, v_note, auth.uid());
    end if;
    return;
  end if;

  perform public.lock_variant(v_unit.variant_id);
  if p_status = 'servicing' then
    select array_agg(i.id) into v_affected
      from public.reservation_items i
      where i.unit_id = v_unit.id and i.is_active and i.period && tstzrange(now(), v_until, '[)');
  end if;
  select array_agg(i.id) into v_lost
    from public.reservation_items i
    where i.lost_unit_id = v_unit.id;

  perform set_config('lantai_dua.unit_note', coalesce(v_note, ''), true);
  update public.demo_units set status = p_status, service_until = v_until where id = v_unit.id;
  perform set_config('lantai_dua.unit_note', '', true);

  return query
    select x.kind, x.reservation_code, x.starts_at, x.unit_code
    from (
      select
        case when i.unit_id is null then 'lost' else 'moved' end as kind,
        r.code as reservation_code,
        r.starts_at as starts_at,
        u.code as unit_code
      from public.reservation_items i
      join public.reservations r on r.id = i.reservation_id
      left join public.demo_units u on u.id = i.unit_id
      where i.id = any (coalesce(v_affected, '{}'))
      union all
      select 'healed', r.code, r.starts_at, u.code
      from public.reservation_items i
      join public.reservations r on r.id = i.reservation_id
      join public.demo_units u on u.id = i.unit_id
      where i.id = any (coalesce(v_lost, '{}'))
    ) x
    order by x.starts_at, x.reservation_code;
end;
$$;

create function public.staff_retry_lost_units(p_code text)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_item uuid;
  v_found int := 0;
begin
  if not public.is_staff() then
    raise exception 'not_staff' using errcode = 'P0001';
  end if;
  select r.id into v_id from public.reservations r where r.code = p_code;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  for v_item in
    select i.id from public.reservation_items i
    where i.reservation_id = v_id and i.unit_id is null
    order by i.variant_id
  loop
    if public.try_assign_lost_item(v_item) then
      v_found := v_found + 1;
    end if;
  end loop;
  return v_found;
end;
$$;

create function public.unit_history(p_code text)
returns table (
  created_at timestamptz,
  old_status public.demo_unit_status,
  new_status public.demo_unit_status,
  service_until timestamptz,
  note text,
  actor_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'not_staff' using errcode = 'P0001';
  end if;
  return query
    select e.created_at, e.old_status, e.new_status, e.service_until, e.note, p.full_name
    from public.demo_unit_events e
    join public.demo_units u on u.id = e.unit_id
    left join public.profiles p on p.id = e.actor_id
    where u.code = p_code
    order by e.created_at desc
    limit 20;
end;
$$;

-- ── Fungsi pelanggan ──────────────────────────────────────────────────────────

-- Tetap datang tanpa unit yang diservis (R6).
create function public.keep_reservation_without_lost(p_code text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_r public.reservations;
begin
  select * into v_r from public.reservations r
    where r.code = p_code and r.customer_id = auth.uid()
    for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if v_r.status <> 'scheduled' or now() >= v_r.starts_at then
    raise exception 'not_cancellable' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.reservation_items i where i.reservation_id = v_r.id and i.unit_id is null
  ) then
    raise exception 'nothing_lost' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.reservation_items i where i.reservation_id = v_r.id and i.unit_id is not null
  ) then
    raise exception 'nothing_left' using errcode = 'P0001';
  end if;

  delete from public.reservation_items i where i.reservation_id = v_r.id and i.unit_id is null;
  -- Kursi area yang tidak punya item lagi ikut dilepas.
  delete from public.reservation_seats s
    where s.reservation_id = v_r.id
      and not exists (
        select 1 from public.reservation_items i
        join public.demo_units u on u.id = i.unit_id
        where i.reservation_id = v_r.id and u.area_id = s.area_id
      );
end;
$$;

-- Sama dengan 1C-1, kecuali reservasi yang punya item belum dapat unit: boleh batal sampai mulai.
create or replace function public.cancel_reservation(p_code text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reservation public.reservations;
  v_cutoff int;
  v_deadline timestamptz;
begin
  select * into v_reservation from public.reservations r
    where r.code = p_code and r.customer_id = auth.uid()
    for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if v_reservation.status <> 'scheduled' then
    raise exception 'not_cancellable' using errcode = 'P0001';
  end if;
  select s.cancel_cutoff_minutes into v_cutoff from public.store_settings s limit 1;
  if exists (
    select 1 from public.reservation_items i
    where i.reservation_id = v_reservation.id and i.unit_id is null
  ) then
    v_deadline := v_reservation.starts_at;
  else
    v_deadline := v_reservation.starts_at - make_interval(mins => v_cutoff);
  end if;
  if now() >= v_deadline then
    raise exception 'cancel_too_late' using errcode = 'P0001';
  end if;
  update public.reservations
    set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid()
    where id = v_reservation.id;
end;
$$;

-- ── Hak akses ─────────────────────────────────────────────────────────────────

alter table public.demo_unit_events enable row level security;

create policy "demo_unit_events: staf baca" on public.demo_unit_events
  for select to authenticated
  using (public.is_staff());

revoke insert, update, delete, truncate on public.demo_unit_events from public, anon, authenticated;

revoke execute on function public.lock_variant(uuid) from public, anon, authenticated;
revoke execute on function public.displace_unit_items(uuid, tstzrange) from public, anon, authenticated;
revoke execute on function public.try_assign_lost_item(uuid) from public, anon, authenticated;
revoke execute on function public.heal_unit_items(uuid) from public, anon, authenticated;

revoke execute on function public.staff_set_unit_status(text, public.demo_unit_status, timestamptz, text, public.demo_unit_status)
  from public, anon;
revoke execute on function public.staff_retry_lost_units(text) from public, anon;
revoke execute on function public.unit_history(text) from public, anon;
revoke execute on function public.keep_reservation_without_lost(text) from public, anon;
grant execute on function public.staff_set_unit_status(text, public.demo_unit_status, timestamptz, text, public.demo_unit_status)
  to authenticated;
grant execute on function public.staff_retry_lost_units(text) to authenticated;
grant execute on function public.unit_history(text) to authenticated;
grant execute on function public.keep_reservation_without_lost(text) to authenticated;
