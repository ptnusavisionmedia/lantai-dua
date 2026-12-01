-- Fase 1C-4: isi peta dan petunjuk toko di database yang seed-nya sudah pernah dijalankan.
-- `db push --include-seed` hanya memperbarui hash seed yang berubah, tanpa menjalankannya lagi.
-- Nilai yang sama ada di seed.sql untuk database baru. Nilai yang sudah diisi pemilik tidak ditimpa.

update public.store_settings
set
  maps_url = coalesce(maps_url, 'https://www.google.com/maps/search/?api=1&query=Surabaya'),
  directions = coalesce(
    directions,
    'Parkir motor di depan toko. Masuk lewat lantai 1, lalu naik tangga ke lantai 2. Meja demo ada di sebelah kanan tangga.'
  );
