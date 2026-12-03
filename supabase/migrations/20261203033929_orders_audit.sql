-- Fase 1D-1, temuan review akhir: perubahan status pesanan masuk log aktivitas (PRD PM6), sama seperti
-- reservations. `cancelled_by` di tabel hanya menyimpan pihaknya; pelakunya ada di audit_logs.
-- Nama, WhatsApp, dan catatan pengambil tidak disalin ke log.
create trigger audit_orders after insert or update or delete on public.orders
  for each row execute function public.audit_row_change('code,status,total_idr,cancelled_by');
