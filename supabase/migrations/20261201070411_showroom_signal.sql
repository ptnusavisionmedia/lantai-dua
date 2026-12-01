-- Fase 1C-4: sinyal showroom (PRD §9.8 S3, §13; desain 1C-4 §5.6, §6.3, §6.4).
--   - Setiap perubahan pemakaian unit, status unit, kursi, atau status reservasi mengirim sinyal
--     kosong `changed` ke saluran privat `showroom` lewat realtime.send. Halaman tamu lalu mengambil
--     ulang data dari server. Isi sinyal kosong, jadi tidak ada data reservasi yang ikut terkirim.
--   - Trigger per pernyataan: satu perintah yang mengubah banyak baris cukup mengirim satu sinyal.
--   - realtime.send menulis ke realtime.messages, jadi sinyal ikut transaksi: terkirim saat commit,
--     dan tidak terkirim kalau transaksi dibatalkan.
--   - Semua orang (anon dan authenticated) boleh mendengar saluran ini. Tidak ada policy insert, jadi
--     tidak ada klien yang bisa mengirim; hanya database yang mengirim.

create function public.notify_showroom()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform realtime.send('{}'::jsonb, 'changed', 'showroom', true);
  exception when others then
    -- Sinyal hanya pemberitahuan. Kegagalannya tidak boleh membatalkan perubahan yang memicunya.
    raise warning 'notify_showroom: %', sqlerrm;
  end;
  return null;
end;
$$;

revoke execute on function public.notify_showroom() from public, anon, authenticated;

create trigger demo_unit_occupancy_notify_showroom
  after insert or update or delete on public.demo_unit_occupancy
  for each statement execute function public.notify_showroom();

create trigger demo_units_notify_showroom
  after insert or update or delete on public.demo_units
  for each statement execute function public.notify_showroom();

create trigger reservation_seats_notify_showroom
  after insert or update or delete on public.reservation_seats
  for each statement execute function public.notify_showroom();

-- Check-in dan urungkan check-in tidak mengubah pemakaian unit maupun status unit, padahal mengubah
-- penanda sesi lewat waktu di halaman showroom.
create trigger reservations_notify_showroom
  after update of status on public.reservations
  for each statement execute function public.notify_showroom();

create policy "showroom: semua boleh mendengar" on realtime.messages
  for select to anon, authenticated
  using (realtime.topic() = 'showroom' and realtime.messages.extension = 'broadcast');
