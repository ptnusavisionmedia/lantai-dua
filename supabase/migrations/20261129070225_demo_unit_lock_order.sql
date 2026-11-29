-- Fase 1C-3: urutan kunci staff_set_unit_status.
-- Sebelumnya fungsi ini mengunci baris unit dengan FOR UPDATE, lalu menunggu kunci varian.
-- create_reservation memegang kunci varian dan menunggu KEY SHARE pada baris unit yang sama
-- (pemeriksaan foreign key saat item disisipkan), jadi keduanya bisa deadlock.
-- Sekarang kunci varian diambil lebih dulu, dan baris unit dikunci FOR NO KEY UPDATE, yang tidak
-- bentrok dengan pemeriksaan foreign key. Perilaku lain tidak berubah.

create or replace function public.staff_set_unit_status(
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
  v_variant uuid;
  v_unit public.demo_units;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_until timestamptz;
  v_affected uuid[];
  v_lost uuid[];
begin
  if not public.is_staff() then
    raise exception 'not_staff' using errcode = 'P0001';
  end if;
  select u.variant_id into v_variant from public.demo_units u where u.code = p_code;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  -- Urutan kunci sama dengan create_reservation: kunci varian dulu, baru baris.
  perform public.lock_variant(v_variant);
  select * into v_unit from public.demo_units u where u.code = p_code for no key update;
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
