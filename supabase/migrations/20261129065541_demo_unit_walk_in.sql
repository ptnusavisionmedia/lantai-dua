-- Fase 1C-3: walk-in kembali otomatis dan realtime unit (PRD §9.6 R9, §9.10 O6; desain 1C-3 §5.5,
-- §5.9, §6.3).
--   - Unit yang masih Dipakai walk-in dikembalikan ke Tersedia setelah jam tutup hari ia
--     dipinjamkan. Hari tutup, atau unit yang dipinjamkan setelah jam tutup, memakai tengah malam WIB.
--   - Job pg_cron menjalankannya setiap 15 menit.
--   - demo_units dan reservation_items masuk publikasi realtime. RLS tetap berlaku.

-- Kapan unit yang dipinjamkan pada p_lent_at harus dikembalikan.
create function public.walk_in_release_at(p_lent_at timestamptz)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when h.closes_at is null
      or exists (select 1 from public.store_closures c where c.date = d.day)
      or d.local::time >= h.closes_at
      then (d.day + 1)::timestamp at time zone 'Asia/Jakarta'
    else (d.day + h.closes_at) at time zone 'Asia/Jakarta'
  end
  from (
    select (p_lent_at at time zone 'Asia/Jakarta') as local,
           (p_lent_at at time zone 'Asia/Jakarta')::date as day
  ) d
  left join public.opening_hours h on h.isodow = extract(isodow from d.day)::int;
$$;

create function public.release_walk_in_units()
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_count int := 0;
begin
  -- Catatan riwayat ditulis trigger demo_units; pelakunya kosong (sistem).
  perform set_config('lantai_dua.unit_note', 'Dikembalikan otomatis setelah toko tutup.', true);
  for v_id in
    select u.id from public.demo_units u
    where u.status = 'in_use' and now() >= public.walk_in_release_at(u.status_changed_at)
    for update skip locked
  loop
    update public.demo_units set status = 'available' where id = v_id;
    v_count := v_count + 1;
  end loop;
  perform set_config('lantai_dua.unit_note', '', true);
  return v_count;
end;
$$;

select cron.schedule(
  'lepas-unit-walk-in',
  '*/15 * * * *',
  $$select public.release_walk_in_units()$$
);

alter publication supabase_realtime add table public.demo_units, public.reservation_items;

-- Pemeriksaan untuk tes, diperluas dengan job walk-in dan publikasi tabel unit.
drop function public.reservation_ops_check();

create function public.reservation_ops_check()
returns table (
  job_schedule text,
  job_active boolean,
  realtime_published boolean,
  walk_in_job_schedule text,
  walk_in_job_active boolean,
  units_published boolean,
  items_published boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select j.schedule from cron.job j where j.jobname = 'tutup-reservasi-terlewat'),
    (select j.active from cron.job j where j.jobname = 'tutup-reservasi-terlewat'),
    exists (
      select 1 from pg_catalog.pg_publication_tables t
      where t.pubname = 'supabase_realtime' and t.schemaname = 'public' and t.tablename = 'reservations'
    ),
    (select j.schedule from cron.job j where j.jobname = 'lepas-unit-walk-in'),
    (select j.active from cron.job j where j.jobname = 'lepas-unit-walk-in'),
    exists (
      select 1 from pg_catalog.pg_publication_tables t
      where t.pubname = 'supabase_realtime' and t.schemaname = 'public' and t.tablename = 'demo_units'
    ),
    exists (
      select 1 from pg_catalog.pg_publication_tables t
      where t.pubname = 'supabase_realtime' and t.schemaname = 'public'
        and t.tablename = 'reservation_items'
    );
$$;

-- ── Hak akses ─────────────────────────────────────────────────────────────────

revoke execute on function public.walk_in_release_at(timestamptz) from public, anon, authenticated;
revoke execute on function public.release_walk_in_units() from public, anon, authenticated;
revoke execute on function public.reservation_ops_check() from public, anon, authenticated;
grant execute on function public.walk_in_release_at(timestamptz) to service_role;
grant execute on function public.release_walk_in_units() to service_role;
grant execute on function public.reservation_ops_check() to service_role;
