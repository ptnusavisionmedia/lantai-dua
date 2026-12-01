-- Policy baca audit_logs memanggil is_owner() untuk setiap baris. Setelah log tumbuh puluhan ribu
-- baris, query non-pemilik mendekati batas waktu 8 detik role authenticated. Dibungkus (select …)
-- supaya Postgres menghitungnya sekali per query. Siapa yang boleh membaca tidak berubah.

drop policy "audit_logs: pemilik baca" on public.audit_logs;

create policy "audit_logs: pemilik baca" on public.audit_logs
  for select to authenticated using ((select public.is_owner()));
