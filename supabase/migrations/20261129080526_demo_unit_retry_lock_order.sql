-- Fase 1C-3: urutan kunci try_assign_lost_item (temuan review I2).
-- Aturan urutan kunci untuk semua jalur unit demo: kunci varian (`lock_variant`) dulu, lalu baris
-- unit, lalu baris item reservasi. Sebelumnya fungsi ini mengunci baris item lebih dulu, lalu
-- menunggu kunci varian, sementara staff_set_unit_status memegang kunci varian dan menunggu baris
-- item yang sama saat memulihkan (Cari unit lagi bersamaan dengan Tandai tersedia: deadlock).
-- Perilaku lain tidak berubah.

create or replace function public.try_assign_lost_item(p_item uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_variant uuid;
  v_item public.reservation_items;
  v_area uuid;
  v_cand uuid;
begin
  select i.variant_id into v_variant from public.reservation_items i where i.id = p_item;
  if not found then
    return false;
  end if;
  perform public.lock_variant(v_variant);

  select * into v_item from public.reservation_items i where i.id = p_item for update;
  if not found or v_item.unit_id is not null or not v_item.is_active
    or upper(v_item.period) <= now()
  then
    return false;
  end if;
  select u.area_id into v_area from public.demo_units u where u.id = v_item.lost_unit_id;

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

revoke execute on function public.try_assign_lost_item(uuid) from public, anon, authenticated;
