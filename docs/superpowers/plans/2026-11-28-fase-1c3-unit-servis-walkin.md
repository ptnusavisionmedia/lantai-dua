# Fase 1C-3 — Unit Demo, Servis, dan Walk-in: Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Operator mendapat kendali atas unit demo. Isinya:
- papan status unit di Hari ini, diperbarui realtime;
- ubah status Tersedia, Dipakai walk-in, dan Diservis dengan perkiraan selesai;
- pemindahan otomatis reservasi yang terdampak servis, peringatan, dan pemulihan;
- pilihan pelanggan Ganti jadwal, Tetap datang, atau Batalkan;
- unit yang aman dipinjamkan ke walk-in, dan pengembalian otomatis setelah toko tutup.

**Architecture:**
- **Database.** Tabel `demo_unit_occupancy` dengan satu exclusion constraint menjaga semua pemakaian unit: item reservasi aktif dan masa servis (`demo_unit_blocks`). Trigger pada `demo_units` menjalankan R6 setiap kali status atau `service_until` berubah, dari jalur mana pun, lalu menulis `demo_unit_events`. Operator memakai `staff_set_unit_status`. Job `pg_cron` mengembalikan unit walk-in.
- **Realtime.** `demo_units` dan `reservation_items` masuk publikasi. Hari ini berlangganan tiga tabel dengan pola 1C-2.
- **Kode bersama.** Keadaan unit, jendela pinjam, perkiraan bawaan, dan teks ada di `@lantai-dua/shared/reservation`.

**Tech Stack:** Sama dengan 1C-2. Tidak ada dependensi baru.

**Spec:** [`docs/superpowers/specs/2026-11-28-fase-1c3-unit-servis-walkin-design.md`](../specs/2026-11-28-fase-1c3-unit-servis-walkin-design.md). Desain 1C-1, desain 1C-2, dan PRD §9.6, §9.10, §10.3, §11, dan §15 ikut menjadi dasar.

## Global Constraints

- Semua Global Constraints Fase 0, 1A, 1B, 1C-1, dan 1C-2 tetap berlaku. Di antaranya:
  - Bahasa Indonesia di UI;
  - RLS di semua tabel;
  - secret key tidak pernah dipakai di kode web;
  - target sentuh ≥ 44 px;
  - tanpa scroll horizontal dari 360 px;
  - mode kurangi gerakan dihormati;
  - commit dengan baris `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  - `db push` memakai `--remote`;
  - `.claude/` tidak pernah di-commit (`git restore --staged .claude` setelah `git add -A`), dan `apps/web/test-results` tidak pernah di-commit.
- **Status unit hanya diubah operator lewat `staff_set_unit_status`.** R6 berjalan di trigger `demo_units`, jadi perubahan langsung oleh pemilik dan data contoh ikut aturan yang sama. Web tidak pernah memindahkan reservasi sendiri.
- **Waktu dalam WIB.** Rentang waktu selalu `[)`.
- **Angka tetap:**
  - perkiraan servis paling jauh 30 hari (`SERVICE_MAX_DAYS = 30`);
  - catatan unit paling banyak 200 karakter (`UNIT_NOTE_MAX = 200`);
  - riwayat unit 20 baris;
  - job walk-in setiap 15 menit.

  Angka dari `store_settings` 1C-1 dan 1C-2 tetap dipakai, terutama `session_minutes`, `min_lead_minutes`, `max_days_ahead`, dan `cancel_cutoff_minutes`.
- **O7:** nama dan WhatsApp pelanggan untuk staf tetap hanya lewat `reservation_contacts`. Nama staf di riwayat unit lewat `unit_history`.
- **Teks UI** persis seperti desain §5. Contohnya:
  - papan: `Unit demo`, `Papan unit`, `Meja dipesan: sekarang 2 dari 3 · berikutnya 3 dari 3`, `Tersedia · aman dipinjamkan`, `Tersedia · dipesan 14.30`, `Tersedia`, `Dipakai walk-in sejak 14.05`, `Dipakai sesi L2D-…`, `Sesi L2D-… lewat waktu, belum ditandai Selesai`, `Diservis sampai …`, `Diservis · lewat perkiraan (…)`, `Diservis · belum ada perkiraan`;
  - tombol `Pinjamkan`, `Selesai dipakai`, `Tandai tersedia`, tautan `Perpanjang`, `Cari unit lagi`, `Detail`;
  - halaman unit: `Ubah status`, `Tersedia`, `Dipakai walk-in`, `Diservis`, `Perkiraan selesai`, `Catatan (opsional)`, `Simpan`, `Reservasi unit ini`, `belum dapat unit`, `Riwayat`, `Sistem`, `Unit demo tidak ditemukan`, `Unit ini sudah pensiun.`;
  - peringatan: `Perlu perhatian`, `Reservasi belum dapat unit`, `Servis perlu dicek`, `Sedang berjalan`, `belum dapat unit (DM-K-003 diservis)`;
  - pelanggan: `Unit belum tersedia`, `Ganti jadwal`, `Tetap datang tanpa unit ini`, `Batalkan reservasi`, `Staf toko akan membantu di lokasi.`, `⚠ Perlu tindakan: unit diservis`;
  - formulir: `Diservis sampai …`, `Sedang diservis`;
  - riwayat sistem: `Dikembalikan otomatis setelah toko tutup.`
- **Akun e2e:** tes unit masuk ke `operator.spec.ts` (serial, `operator1@` dan `pelanggan1@`). `reservation.spec.ts` tetap memakai `pelanggan2@` dan `pelanggan3@`. Ignix F1 · White, Ignix R1 Pro, dan HyperX Cloud II tidak boleh disentuh tes unit, karena `reservation.spec.ts` bergantung pada jumlah dan status unitnya.

## Review Focus

1. **Dua aksi pada unit dan jam yang sama di detik yang sama**, misalnya operator menandai unit Diservis saat pelanggan memesan slot unit itu, atau dua operator mengubah unit yang sama. Tidak pernah ada reservasi aktif yang memegang unit di dalam masa servis. Pihak yang kalah mendapat galat yang dipetakan, bukan halaman rusak. Dites di Task 1 dan Task 2 (DB, bersamaan).
2. **Tepi rentang waktu.** Sesi 14.30–15.00 terdampak servis sampai 15.00, sesi 15.00–15.30 tidak. Sesi yang berakhir tepat saat servis mulai tidak terdampak. Dites di Task 1 (DB, batas `[)`).
3. **Jam buka di tepi.** Jendela pinjam dan perkiraan bawaan sebelum buka, di slot terakhir, setelah tutup, di hari Minggu (12.00–20.00), dan di hari libur `store_closures`. Dites di Task 4 (unit, `now` tetap).
4. **Halaman yang sudah basi.** Pelanggan menekan Tetap datang padahal unitnya baru pulih, atau sesinya baru saja mulai. Operator menekan Pinjamkan padahal unit baru saja dipesan atau diservis di tab lain. Pesan jelas tampil dan data dimuat ulang. Dites di Task 2 (DB, galat dan `status_changed`), Task 5 (e2e papan basi), dan Task 6 (e2e `nothing_lost`).
5. **Keadaan yang terlupa.** Walk-in yang menyala sampai malam, servis yang lewat perkiraan, dan sesi Check-in yang tidak ditandai Selesai. Papan menampilkan peringatan yang benar, dan job aman dijalankan berulang. Dites di Task 3 (DB, job) dan Task 4 (unit, keadaan).

## Keputusan rencana (tambahan dari desain)

- **P1. Tiga migrasi:**
  - `demo_unit_occupancy` (Task 1): kolom unit, item boleh tanpa unit, blok, tabel pemakaian, trigger penyalin, perencana, dan pemetaan galat;
  - `demo_unit_service` (Task 2): proses R6, riwayat, dan fungsi staf serta pelanggan;
  - `demo_unit_walk_in` (Task 3): pengembalian walk-in, job, publikasi, dan pemeriksaan.
- **P2. Embed PostgREST dibuat eksplisit**, karena `reservation_items` punya dua foreign key ke `demo_units`: `unit:demo_units!reservation_items_unit_id_fkey(...)` dan `lost_unit:demo_units!reservation_items_lost_unit_id_fkey(code, service_until)`. Semua select item reservasi di web ikut diganti.
- **P3. Catatan dan pelaku untuk riwayat** diteruskan dari `staff_set_unit_status` ke trigger lewat `set_config('lantai_dua.unit_note', <catatan>, true)`. Pelaku adalah `auth.uid()`, kosong untuk job dan migrasi. Catatan tanpa perubahan status ditulis langsung oleh fungsi.
- **P4. Hasil `staff_set_unit_status`** berbentuk `table (kind text, reservation_code text, starts_at timestamptz, unit_code text)`. `kind` berisi `moved`, `lost`, atau `healed`. `unit_code` adalah unit baru untuk `moved` dan `healed`, dan kosong untuk `lost`. Trigger mengumpulkan baris ini di tabel sementara `pg_temp.unit_change_log` yang dibaca fungsi setelah update. **[Ruling penyusun rencana]**
- **P5. Data contoh.** Ignix F1 · White diganti G Pro X Superlight 2 · White di daftar unit kedua, karena `reservation.spec.ts` memakai F1 sebagai varian satu unit. Unit baru (status `available`):
  - `DM-M-005` Logitech G Pro X Superlight 2 · White;
  - `DM-M-006` Razer DeathAdder V3 Pro · Black;
  - `DM-K-005` PressPlay Essential 75 HE · Smokey Black;
  - `DM-K-006` Royal Kludge M75 · Fast Silver · Blue;
  - `DM-H-003` DBE Kumo GS1X Pro · Hitam.
- **P6. E2E memakai unit tes sendiri.** `DM-E-001` dan `DM-E-002` untuk DeathAdder V3 Pro · Black, dibuat di `beforeAll` dan dihapus di `afterAll`. Kodenya lebih kecil dari `DM-M-…`, jadi reservasi baru mendapat `DM-E-001` lebih dulu.
  - Kasus "dipindah" lewat UI.
  - Kasus "belum dapat unit" disiapkan admin: item diubah menjadi `unit_id = null, lost_unit_id = DM-E-002`, lalu `DM-E-002` diberi servis +3 jam. Logika R6-nya sudah dites di Task 2.
  - Tes walk-in (Pinjamkan) di-skip kalau toko tutup atau sisa jam buka kurang dari 60 menit.
- **P7. Format waktu pendek** `formatShortMoment(iso, now)`: "15.00" kalau hari WIB-nya sama dengan `now`, selain itu "Min, 29 Nov · 15.00". Dipakai di papan, Perlu perhatian, dan label formulir. Halaman pelanggan memakai `formatMoment` (dengan tahun dan "WIB").
- **P8. Aksi unit memakai Server Action** di `app/operator/unit-actions.ts`. Setelah selesai, aksi memanggil `refresh()`. Aksi pelanggan masuk ke `app/akun/reservasi/actions.ts` yang sudah ada.
- **P9. Realtime memakai satu channel** dengan tiga listener `postgres_changes`. Hitungan "reservasi baru" tetap hanya dari INSERT `reservations`.
- **P10. Data papan dihitung dari dua sumber:** unit non-pensiun (dengan varian, produk, merek, dan area) dan daftar reservasi hari ini dari `listTodayForOperator`. Item operator mendapat `unitId`, supaya pencocokan tidak bergantung pada kode.
- **P11. Perkiraan bawaan** butuh jam buka seminggu dan hari libur 14 hari ke depan. `getOpeningWeek(today)` di `operator-data.ts` mengembalikan keduanya.
- **P12. Menu operator tetap hanya "Hari ini".** Halaman unit dibuka dari papan dan dari Perlu perhatian.
- **P13. `staff_set_unit_status` mendapat parameter kelima `p_from demo_unit_status default null`.** Tombol cepat dan formulir mengirim status yang terlihat di layar. Kalau status di database sudah berbeda, fungsi menolak dengan `status_changed` ("Status unit ini baru saja berubah. Data sudah dimuat ulang."). Tanpa ini, tombol Pinjamkan di tab yang basi bisa mengakhiri servis yang baru saja ditandai operator lain (Review Focus 4). **[Ruling penyusun rencana]**
- **P14. Jumlah meja dihitung dari kursi.** `OperatorReservation` mendapat `seatAreaIds: string[]` dari `reservation_seats(area_id)`, supaya reservasi tanpa varian dan reservasi yang semua itemnya belum dapat unit tetap terhitung.

---

## Struktur file

```
supabase/migrations/<ts>_demo_unit_occupancy.sql     kolom unit, item tanpa unit, blok, pemakaian, planner, pemetaan galat
supabase/migrations/<ts>_demo_unit_service.sql       proses R6, riwayat, staff_set_unit_status, staff_retry_lost_units,
                                                     keep_reservation_without_lost, cancel_reservation, unit_history
supabase/migrations/<ts>_demo_unit_walk_in.sql       release_walk_in_units, job, publikasi, reservation_ops_check
packages/db-tests/src/reservation-fixture.ts         + setUnitAsAdmin, unitSet, itemsOf, hapus item tanpa unit
packages/db-tests/src/unit-occupancy.test.ts         Task 1
packages/db-tests/src/unit-service.test.ts           Task 2
packages/db-tests/src/unit-walk-in.test.ts           Task 3
packages/catalog-data/src/catalog.ts                 lima unit kedua
packages/shared/src/reservation/units.ts (+ .test.ts) keadaan unit, jendela pinjam, meja, perkiraan, teks, pesan WA
packages/shared/src/reservation/{types,rows,status,messages,time,testing,index}.ts
apps/web/src/lib/operator-data.ts                    unit papan, unit detail, riwayat, reservasi belum dapat unit, jam seminggu
apps/web/src/lib/reservation-data.ts                 embed eksplisit, lost_unit, servicing_until
apps/web/src/app/operator/{page.tsx,unit-actions.ts}
apps/web/src/app/operator/unit/[kode]/{page.tsx,not-found.tsx}
apps/web/src/app/operator/reservasi/[kode]/page.tsx
apps/web/src/components/operator/{unit-board,unit-quick-action,unit-status-form,attention-list,retry-lost}.tsx
apps/web/src/components/operator/{reservation-row,live-refresh}.tsx
apps/web/src/app/akun/reservasi/{actions.ts,page.tsx,[kode]/page.tsx}, apps/web/src/app/akun/page.tsx
apps/web/src/components/reservation/{lost-unit-notice,reservation-card,variant-picker}.tsx
apps/web/e2e/{admin.ts,operator.spec.ts,reservation.spec.ts}
```

---

### Task 1: Masa servis menutup unit (tabel pemakaian)

**Files:**
- Create: `supabase/migrations/<ts>_demo_unit_occupancy.sql` (`pnpm exec supabase migration new demo_unit_occupancy`)
- Modify: `packages/db-tests/src/reservation-fixture.ts`
- Test: `packages/db-tests/src/unit-occupancy.test.ts`
- Modify: `packages/shared/src/database.types.ts` (`pnpm db:types`)

**Interfaces:**
- Consumes:
  - dari 1C-1: `demo_units`, `reservation_items`, `reservation_seats`, `reservable_unit_list`, `plan_reservation`, `reservable_variants`, `reservation_slots`, `validate_reservation_item`;
  - isi lengkap `create_reservation` dari `20261127092759_reservation_staff.sql`, untuk disalin lalu diganti;
  - dari 1C-2: pemetaan `23P01` → `slot_conflict` di `staff_set_reservation_status` (tidak diubah).
- Produces (SQL):

**`demo_units`**
- `service_until timestamptz`, dengan check `status = 'servicing' or service_until is null`;
- `status_changed_at timestamptz not null default now()`.

**`reservation_items`**
- `unit_id` menjadi nullable;
- `lost_unit_id uuid references demo_units (id) on delete restrict`;
- check `(unit_id is null) <> (lost_unit_id is null)`;
- trigger `validate_reservation_item` hanya memeriksa kalau `unit_id` terisi.

**`demo_unit_blocks`**: `id uuid pk`, `unit_id uuid not null references demo_units on delete cascade`, `period tstzrange not null` (batas atas boleh tak hingga), `kind text not null check (kind in ('service','retired'))`, `created_by uuid references auth.users on delete set null`, `created_at`, `updated_at`. RLS: staf baca. Tidak ada policy tulis.

**`demo_unit_occupancy`**: `id uuid pk`, `unit_id uuid not null references demo_units on delete cascade`, `period tstzrange not null`, `item_id uuid unique references reservation_items on delete cascade`, `block_id uuid unique references demo_unit_blocks on delete cascade`, check tepat satu dari `item_id` dan `block_id` terisi, dan `constraint demo_unit_occupancy_no_overlap exclude using gist (unit_id with =, period with &&)`. RLS aktif tanpa policy. Semua hak dicabut dari `anon` dan `authenticated`.

**Trigger penyalin**
- `reservation_items` (after insert, update, delete): baris pemakaian ada jika dan hanya jika `is_active and unit_id is not null`, dengan `period` item.
- `demo_unit_blocks` (after insert, update): baris pemakaian mengikuti `period` blok. Blok yang selesai (unit keluar dari `servicing` atau `retired`) dihapus dari `demo_unit_occupancy`, sedangkan barisnya di `demo_unit_blocks` tetap ada.
- `demo_units` (before insert, update of `status`, `service_until`), versi Task 1:
  - isi `status_changed_at = now()` kalau status berubah;
  - tolak `service_until` baru yang `<= now()` (`until_past`);
  - masuk `servicing` atau `retired`: buat blok `[now(), coalesce(service_until, 'infinity'))` dengan `kind` yang sesuai;
  - `servicing` tetap, `service_until` berubah: ubah batas atas blok yang sedang berjalan. Kalau perkiraan lama sudah lewat, buat blok baru mulai `now()`;
  - keluar dari `servicing` atau `retired`: blok berjalan diberi batas atas `least(upper, now())`, lalu baris pemakaiannya dihapus.
  - Di Task 1, item yang bentrok membuat update gagal dengan `23P01`. Task 2 menambah proses R6 sebelum blok disalin.
- Migrasi mengisi `demo_unit_occupancy` untuk semua item aktif yang sudah ada, lalu membuat blok tanpa batas untuk unit yang sudah `servicing` atau `retired`. Unit yang sudah diservis tidak diberi perkiraan (desain §6.1).

**Perencana**
- `plan_reservation`: unit kosong kalau tidak ada baris `demo_unit_occupancy` yang tumpang tindih dengan `p_period`. Syarat `status in ('available','in_use')` dihapus. Alasan saat tidak ada unit: `desk_full` kalau ada unit kosong tetapi meja penuh; `unit_servicing` kalau setiap unit varian itu bertabrakan dengan blok; selain itu `unit_taken`.
- `reservable_variants` dibuat ulang (drop + create, hak akses diberikan lagi) dengan kolom tambahan `servicing_until timestamptz`:
  - `assignable_units` = unit yang bukan (`servicing` dan `service_until is null`);
  - `servicing_units` = unit berstatus `servicing`;
  - `servicing_until` = `min(service_until)` kalau semua unit varian itu `servicing` dengan perkiraan, selain itu null.
- `create_reservation` (`create or replace`, isi 1C-2): constraint `demo_unit_occupancy_no_overlap` dipetakan ke `unit_taken`.

**Fixture** (`reservation-fixture.ts`):
- `setUnitAsAdmin(unitId: string, patch: { status?: string; service_until?: string | null }): Promise<{ error: { message: string; code?: string } | null }>`.
- `deleteReservationFixture` juga menghapus item yang `lost_unit_id`-nya milik fixture.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// unit-occupancy.test.ts — beforeAll: createReservationFixture(prefix 'rls-<run>-uo-'), D = weekdayAhead(2)
// afterEach: deleteReservationsOf([customer, customer2]); kembalikan semua unit fixture ke status awal (admin)
describe('masa servis menutup unit', () => {
  it('blocks every slot of a unit serviced without an estimate', async () => {
    /* vServ (status servicing dari fixture): reservation_slots(D, D, [vServ]) semua reason 'unit_servicing' */
  });
  it('blocks only the slots before the estimate', async () => {
    /* vSolo: setUnitAsAdmin(servicing, service_until = slotAt(D,'15.00')) →
       slot 14.30 'unit_servicing', slot 15.00 available; reserve 14.30 → 'unit_servicing', reserve 15.00 ok */
  });
  it('books slots after a lapsed estimate while the unit is still in service', async () => {
    /* service_until = now + 2 detik; tunggu 2,5 detik; status masih servicing; reserve slot D 10.00 ok */
  });
  it('rejects a reservation item inserted directly into a service period', async () => {
    /* admin insert reservation_items pada unit vSolo yang diservis → error code '23P01' */
  });
  it('rejects an estimate in the past', async () => {
    /* setUnitAsAdmin(servicing, minutesFromNow(-1)) → message 'until_past' */
  });
  it('fails a direct service change that collides with an active reservation (before R6)', async () => {
    /* reserve vSolo D 11.00; setUnitAsAdmin(servicing, slotAt(D,'12.00')) → code '23P01'. Tes ini diganti di Task 2. */
  });
  it('ends the block when the unit is available again, keeping its history', async () => {
    /* servicing → available: demo_unit_blocks punya 1 baris dengan upper <= now; reserve slot sebelumnya-tertutup ok */
  });
  it('starts a new block when a lapsed estimate is extended', async () => {
    /* service_until = now + 2 detik, tunggu 2,5 detik → set service_until baru: 2 baris blok, yang baru lower ≈ now */
  });
  it('fills status_changed_at only when the status changes', async () => { /* … */ });
});
describe('perencana', () => {
  it('treats in_use units as assignable', async () => { /* vDuo dengan satu unit in_use: dua pelanggan di slot sama ok */ });
  it('reports unit_taken when some units are reserved and the rest serviced', async () => {
    /* vDuo: unit A dipesan customer di D 13.00, unit B diservis s/d D 18.00 → slot 13.00 untuk customer2 'unit_taken' */
  });
  it('gives servicing_until when every unit is serviced with an estimate', async () => {
    /* vSolo servicing s/d X → reservable_variants: assignable_units 1, servicing_units 1, servicing_until X;
       vServ (tanpa perkiraan) → assignable_units 0, servicing_until null */
  });
  it('maps a lost race to unit_taken', async () => {
    /* Promise.all([reserve customer vSolo D 16.00, setUnitAsAdmin(servicing, slotAt(D,'17.00'))]):
       tidak pernah keduanya berhasil; kalau reserve gagal, message 'unit_taken' atau 'unit_servicing' */
  });
});
describe('reservasi yang diaktifkan lagi', () => {
  it('cannot return to check-in while its unit is serviced', async () => {
    /* booked(-10) vSolo → no_show (admin); setUnitAsAdmin(servicing, +60 menit) setelah item nonaktif;
       staffSet('operator', code, 'checked_in') → 'slot_conflict' */
  });
});
describe('akses', () => {
  it('hides occupancy from everyone but the database', async () => {
    /* operator & anon select demo_unit_occupancy → error atau [] */
  });
  it('lets staff read blocks and nobody write them', async () => {
    /* operator select demo_unit_blocks ok; operator/owner insert → error atau 0 baris; anon select → [] */
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/db-tests exec vitest run src/unit-occupancy.test.ts`
Expected: FAIL, karena kolom `service_until` dan tabel `demo_unit_blocks` belum ada.

- [ ] **Step 3: Tulis migrasi, lalu kirim**

Run: `pnpm exec supabase db push --remote --yes`

- [ ] **Step 4: Jalankan semua tes database dan generate ulang tipe**

Run: `pnpm test:rls && pnpm db:types && pnpm typecheck`
Expected: PASS. Tes 1C-1, 1C-2, showroom, dan seed-catalog tetap lulus. `reservation-slots.test.ts` tetap mendapat `servicing_units` yang sama. `database.types.ts` memuat kolom dan tabel baru. Kalau typecheck gagal karena embed `unit:demo_units` sekarang ambigu, perbaiki select di `reservation-data.ts` dan `operator-data.ts` dengan nama foreign key (P2), tanpa mengubah perilaku.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: masa servis menutup unit lewat tabel pemakaian unit"
```

---

### Task 2: Proses R6, riwayat unit, dan fungsi staf serta pelanggan

**Files:**
- Create: `supabase/migrations/<ts>_demo_unit_service.sql`
- Modify: `packages/db-tests/src/reservation-fixture.ts`, `packages/db-tests/src/unit-occupancy.test.ts` (ganti tes "before R6")
- Test: `packages/db-tests/src/unit-service.test.ts`
- Modify: `packages/shared/src/database.types.ts`

**Interfaces:**
- Consumes: semua yang dibuat Task 1, `cancel_reservation` 1C-1, `public.is_staff()`, `profiles.full_name`.
- Produces (SQL):

**Proses R6 di trigger `demo_units`** (versi lengkap; mengganti versi Task 1):
- **Masa baru tertutup** (masuk `servicing`/`retired`, atau `service_until` dimundurkan): item terdampak adalah item `is_active` pada unit itu yang `period`-nya bertabrakan dengan bagian yang baru tertutup.
- Untuk setiap item, urut `lower(period)`: cari pengganti dengan varian dan area sama, dari `reservable_unit_list`, bukan unit itu sendiri, tanpa baris pemakaian yang bertabrakan, urut `code`. Untuk item yang `period`-nya memuat `now()`, pengganti wajib `status = 'available'`.
  - Pengganti ditulis di subblok `begin … exception when exclusion_violation` per kandidat. Kalau kalah balapan, kandidat berikutnya dicoba.
  - Kalau dapat: `unit_id = pengganti` dan baris `moved` dicatat.
  - Kalau tidak: `unit_id = null, lost_unit_id = unit itu` dan baris `lost` dicatat.
- Lalu blok disalin ke `demo_unit_occupancy` (Task 1).
- **Masa memendek atau selesai**: setelah blok diubah, item dengan `lost_unit_id = unit itu` yang reservasinya aktif dan `upper(period) > now()` dicoba dipulihkan, mulai dari unit itu sendiri lalu unit lain dengan varian dan area sama. Yang berhasil: `unit_id = …, lost_unit_id = null`, dan baris `healed` dicatat.
- **Riwayat:** setiap perubahan `status` atau `service_until` menulis `demo_unit_events (unit_id, old_status, new_status, service_until, note, actor_id, created_at)`. `note` dari `current_setting('lantai_dua.unit_note', true)`, dan `actor_id` dari `auth.uid()`.

**`demo_unit_events`**: kolom seperti di atas, `unit_id … on delete cascade`, `note text check (char_length(note) <= 200)`, `actor_id uuid references auth.users on delete set null`. RLS: staf baca. Tidak ada policy tulis.

**`public.staff_set_unit_status(p_code text, p_status public.demo_unit_status, p_until timestamptz default null, p_note text default null, p_from public.demo_unit_status default null) returns table (kind text, reservation_code text, starts_at timestamptz, unit_code text)`**
- `volatile`, `security definer`, `set search_path = ''`.
- Urutan galat: `not_staff`; `not_found` (baris unit dikunci `for update`); `unit_retired`; `status_changed` (`p_from` terisi dan berbeda dari status sekarang, P13); `invalid_transition` (`p_status = 'retired'`); `note_too_long` (setelah `btrim`, lebih dari 200); untuk `servicing`: `until_required`, `until_past`, `until_too_far` (lebih dari `now() + 30 days`).
- Status lain menulis `service_until = null`.
- Tidak ada perubahan dan tidak ada catatan: tidak menulis apa pun dan tidak mengembalikan baris.
- Catatan tanpa perubahan menulis satu baris riwayat dengan status lama = baru.
- Mengembalikan isi `pg_temp.unit_change_log` dari trigger (P4).
- Execute untuk `authenticated`.

**`public.staff_retry_lost_units(p_code text) returns int`**: staf (`not_staff`), reservasi ada (`not_found`). Mencoba memulihkan setiap item belum dapat unit dari reservasi aktif yang sesinya belum berakhir, ke unit mana pun dengan varian dan area sama. Mengembalikan jumlah yang berhasil.

**`public.keep_reservation_without_lost(p_code text) returns void`**: pemilik reservasi (`not_found`), `scheduled` dan `now() < starts_at` (`not_cancellable`), ada item belum dapat unit (`nothing_lost`), ada item yang punya unit (`nothing_left`). Menghapus item belum dapat unit. Kursi area yang tidak punya item lagi ikut dihapus.

**`cancel_reservation`** (`create or replace`): kalau reservasi punya item belum dapat unit, batas `cancel_cutoff_minutes` diganti `now() < starts_at`. Galat lain tidak berubah.

**`public.unit_history(p_code text) returns table (created_at timestamptz, old_status demo_unit_status, new_status demo_unit_status, service_until timestamptz, note text, actor_name text)`**: staf, 20 baris terbaru, `actor_name` dari `profiles.full_name` (null untuk sistem).

**Fixture**:
- `unitSet(who: Persona | 'anon', code: string, status: string, opts?: { until?: Date | null; note?: string; from?: string }): Promise<{ data: { kind: string; reservation_code: string; starts_at: string; unit_code: string | null }[]; error: { message: string } | null }>`;
- `itemsOf(code: string): Promise<{ variant_id: string; unit_id: string | null; lost_unit_id: string | null }[]>` (admin);
- `unitCodeOf(unitId: string): Promise<string>`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// unit-service.test.ts — beforeAll: createReservationFixture(prefix 'rls-<run>-us-'), D = weekdayAhead(2)
// afterEach: deleteReservationsOf([customer, customer2]); kembalikan unit fixture (admin)
// "unit pertama vDuo" = unit yang ditugaskan create_reservation; "unit kedua" = unit vDuo lainnya.
describe('servis memindahkan reservasi', () => {
  it('moves an affected reservation to a free unit of the same variant', async () => {
    /* customer vDuo D 11.00 → unitSet operator servicing (unit item) s/d slotAt(D,'12.00')
       → hasil [{kind:'moved', reservation_code, unit_code: unit kedua}]; itemsOf: unit_id = unit kedua */
  });
  it('marks the item lost when no unit is free', async () => {
    /* customer vDuo + customer2 vDuo di D 11.00 (dua unit terpakai); servis unit customer →
       kind 'lost'; itemsOf: unit_id null, lost_unit_id = unit itu; reservasi tetap scheduled; kursi tetap aktif */
  });
  it('leaves reservations outside the service period alone', async () => {
    /* servis s/d slotAt(D,'11.00'): reservasi D 11.00 tidak tersentuh, D 10.30 terdampak (batas [) ) */
  });
  it('only processes the newly closed part when extended', async () => {
    /* servis s/d 11.00 (hasil: 10.30 moved) → perpanjang s/d 12.00 → hasil hanya reservasi 11.00/11.30 */
  });
  it('moves a running check-in session only to an available unit', async () => {
    /* booked(-10) vDuo, checked_in; unit lain vDuo berstatus in_use → servis unit item → kind 'lost' (bukan moved);
       ulangi dengan unit lain available → kind 'moved' */
  });
  it('processes a direct change by the owner and a retirement the same way', async () => {
    /* owner update demo_units set status 'servicing', service_until X (langsung) → item moved;
       admin set status 'retired' → item lain lost; masing-masing menulis demo_unit_events */
  });
  it('never leaves a reservation holding a unit inside its service period when racing a booking', async () => {
    /* Promise.all([reserve customer2 vSolo D 15.00, unitSet operator servicing vSolo s/d slotAt(D,'16.00')]) ×5 putaran:
       setelah itu tidak ada item aktif dengan unit_id vSolo dan period && masa servis */
  });
});
describe('pemulihan', () => {
  it('gives the unit back when the service ends early', async () => {
    /* lost (seperti di atas) → unitSet operator available → kind 'healed', unit_code = unit lama; lost_unit_id null */
  });
  it('restores a running session after a mis-tapped service', async () => {
    /* booked(-10) vSolo checked_in → servis (lost) → available → item kembali ke unit vSolo */
  });
  it('heals when the estimate is moved earlier', async () => { /* s/d 12.00 → s/d 10.30: reservasi 11.00 healed */ });
  it('finds a newly freed unit on retry', async () => {
    /* lost karena unit kedua dipakai customer2 → customer2 batal → staff_retry_lost_units(code) = 1 */
  });
});
describe('staff_set_unit_status', () => {
  it.each([
    ['servicing', null, 'until_required'],
    ['servicing', -1, 'until_past'],
    ['servicing', 31 * 24 * 60, 'until_too_far'],
    ['retired', null, 'invalid_transition'],
  ])('rejects %s with %s', async () => { /* … */ });
  it('rejects a note over 200 characters and trims it otherwise', async () => { /* … */ });
  it.each(['customer', 'operatorInactive'] as const)('blocks %s', async (p) => { /* 'not_staff' */ });
  it('blocks guests and reports unknown or retired units', async () => { /* anon error; kode acak 'not_found'; pensiun 'unit_retired' */ });
  it('writes one history row per change and per note', async () => {
    /* available → in_use (note 'Walk-in') → in_use (note saja) → available: 3 baris; note & actor_id benar */
  });
  it('does nothing for the same status without a note', async () => { /* 0 baris hasil, 0 baris riwayat baru */ });
  it('refuses a change made from a stale status', async () => {
    /* unit servicing; unitSet operator in_use dengan p_from 'available' → 'status_changed'; unit tetap servicing */
  });
  it('returns history with staff names', async () => { /* unit_history → actor_name 'Tes operator' */ });
});
describe('pilihan pelanggan', () => {
  it('drops lost items and keeps the rest', async () => {
    /* reservasi [vDuo (lost), vSolo] → keep_reservation_without_lost → 1 item tersisa, reservasi scheduled */
  });
  it.each(['not_found', 'not_cancellable', 'nothing_lost', 'nothing_left'])('reports %s', async (code) => { /* … */ });
  it('lets an affected customer cancel inside the usual cutoff', async () => {
    /* lost + shiftReservation(+30 menit) → cancel_reservation ok; reservasi biasa +30 menit → 'cancel_too_late' */
  });
});
describe('akses riwayat', () => {
  it('lets staff read events and nobody write them', async () => { /* operator select ok, insert error; anon [] */ });
});
```

Di `unit-occupancy.test.ts`, tes "fails a direct service change that collides with an active reservation (before R6)" diganti menjadi "processes a direct service change instead of failing" (item `moved` atau `lost`, update berhasil).

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/db-tests exec vitest run src/unit-service.test.ts`
Expected: FAIL, karena `staff_set_unit_status` tidak ditemukan.

- [ ] **Step 3: Tulis migrasi, lalu kirim**

Run: `pnpm exec supabase db push --remote --yes`

- [ ] **Step 4: Jalankan semua tes database dan generate ulang tipe**

Run: `pnpm test:rls && pnpm db:types && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: servis memindahkan reservasi terdampak, riwayat unit, dan pilihan pelanggan"
```

---

### Task 3: Pengembalian walk-in, publikasi realtime, dan data contoh

**Files:**
- Create: `supabase/migrations/<ts>_demo_unit_walk_in.sql`
- Modify: `packages/catalog-data/src/catalog.ts`, `packages/db-tests/src/reservation-auto-close.test.ts` (pemeriksaan publikasi dan job)
- Test: `packages/db-tests/src/unit-walk-in.test.ts`, `packages/catalog-data/src/catalog.test.ts`

**Interfaces:**
- Consumes: trigger riwayat Task 2 (`lantai_dua.unit_note`), `opening_hours`, `store_closures`, `reservation_ops_check` 1C-2.
- Produces (SQL):
  - `public.release_walk_in_units() returns int`: unit `in_use` yang `now() >=` jam tutup hari WIB `status_changed_at` (atau tengah malam WIB berikutnya kalau hari itu tutup atau libur) menjadi `available`, dengan catatan `Dikembalikan otomatis setelah toko tutup.` dan tanpa pelaku. `for update skip locked`. Execute hanya `service_role`.
  - `cron.schedule('lepas-unit-walk-in', '*/15 * * * *', 'select public.release_walk_in_units()')`.
  - `alter publication supabase_realtime add table public.demo_units, public.reservation_items`.
  - `reservation_ops_check()` dibuat ulang dengan kolom tambahan `walk_in_job_schedule text`, `walk_in_job_active boolean`, `units_published boolean`, `items_published boolean`. Hanya `service_role`.
  - `catalog.ts`: lima unit P5, status `available`, di `meja-kontrol`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// unit-walk-in.test.ts — fixture prefix 'rls-<run>-uw-'
it('returns a walk-in unit after closing time of the day it was lent', async () => {
  /* admin: status in_use, status_changed_at = kemarin 15.00 WIB → release (service_role) ≥ 1;
     unit available; demo_unit_events baris terakhir note 'Dikembalikan otomatis setelah toko tutup.', actor_id null */
});
it('keeps a unit lent today before closing time', async () => { /* status_changed_at = now() (jam buka) → tetap in_use */ });
it('uses midnight for a day the store was closed', async () => { /* tanggal libur (store_closures tes) → kembali setelah 00.00 */ });
it('is safe to run twice', async () => { /* panggilan kedua tidak mengubah unit itu lagi */ });
it('cannot be called by signed-in users', async () => { /* operator rpc → error */ });
it('is scheduled and the unit tables are published', async () => {
  /* reservation_ops_check: walk_in_job_schedule '*/15 * * * *', active, units_published, items_published */
});
it('lets staff receive unit changes over realtime', async () => {
  /* realtimeFor('operator') subscribe demo_units → update unit fixture → event diterima ≤ 10 detik */
});
// catalog.test.ts
it('has 15 demo units with a second unit for five variants', () => { /* … */ });
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/db-tests exec vitest run src/unit-walk-in.test.ts && pnpm --filter @lantai-dua/catalog-data test`
Expected: FAIL, karena `release_walk_in_units` belum ada dan unit data contoh masih 10.

- [ ] **Step 3: Tulis migrasi dan data contoh, kirim, lalu isi data**

Run: `pnpm exec supabase db push --remote --yes && pnpm db:seed-catalog`
Expected: laporan seed `unitsCreated: 5`.

- [ ] **Step 4: Jalankan semua tes database dan tipe**

Run: `pnpm test:rls && pnpm test && pnpm db:types && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: walk-in kembali otomatis setelah tutup, realtime unit, dan 15 unit demo"
```

---

### Task 4: Logika bersama untuk unit, peringatan, dan pemberitahuan

**Files:**
- Create: `packages/shared/src/reservation/units.ts`, `packages/shared/src/reservation/units.test.ts`
- Modify: `packages/shared/src/reservation/{types,rows,status,messages,time,testing,index}.ts` dan tesnya

**Interfaces:**
- Consumes: tipe `database.types.ts` dari Task 1–3, `slotTime`, `formatDay`, `formatMoment`, `wibDate`, `addDays`, `formatWhatsapp`.
- Produces (TypeScript):

```ts
// types.ts
export type DemoUnitStatus = 'available' | 'in_use' | 'servicing' | 'retired';
export type BoardUnit = {
  id: string; code: string; name: string; areaId: string; areaName: string; areaReservable: boolean;
  areaCapacity: number; status: DemoUnitStatus; serviceUntil: string | null; statusChangedAt: string;
};
export type OpeningDay = { opens: string; closes: string } | null; // "10.00"
export type OpeningWeek = { byIsoDow: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, OpeningDay>; closures: string[] };
export type UnitState =
  | { kind: 'servicing'; until: string }
  | { kind: 'servicing_lapsed'; until: string }
  | { kind: 'servicing_open' }
  | { kind: 'walk_in'; since: string }
  | { kind: 'in_session'; code: string }
  | { kind: 'session_overdue'; code: string }
  | { kind: 'lendable' }
  | { kind: 'booked'; at: string }
  | { kind: 'available' };
export type LostInfo = { unitCode: string; serviceUntil: string | null };
// ReservationItemView dan OperatorItem mendapat: unitId: string | null; lost: LostInfo | null
// OperatorReservation mendapat: seatAreaIds: string[] (P14)
// ReservableVariant mendapat: servicingUntil: string | null
export type UnitChange = { kind: 'moved' | 'lost' | 'healed'; reservationCode: string; startsAt: string; unitCode: string | null };
export type UnitEvent = { createdAt: string; oldStatus: DemoUnitStatus; newStatus: DemoUnitStatus; serviceUntil: string | null; note: string | null; actorName: string | null };

// units.ts
export const SERVICE_MAX_DAYS = 30;
export const UNIT_NOTE_MAX = 200;
export function lendWindow(today: OpeningDay, sessionMinutes: number, now: Date): { start: Date; end: Date } | null;
export function unitState(u: BoardUnit, today: OperatorReservation[], window: { start: Date; end: Date } | null, now: Date): UnitState;
export function unitStateText(s: UnitState, now: Date): string;
export function seatsBooked(areaId: string, today: OperatorReservation[], window: { start: Date; end: Date } | null, sessionMinutes: number): { now: number; next: number };
export function defaultServiceUntil(week: OpeningWeek, now: Date): Date;
export function unitErrorText(code: string): string;
export function keepErrorText(code: string): string;
export function hasLost(r: { items: { lost: LostInfo | null }[] }): boolean;
export function lostNoticeText(name: string, lost: LostInfo): string;
export function lostWhatsappText(input: { customerName: string; itemName: string; code: string; startsAt: string; url: string }): string;
export function unitChangeSummary(changes: UnitChange[]): string[];

// time.ts
export function formatShortMoment(iso: string, now: Date): string;

// status.ts — canCancel(r, s, now) menerima r dengan items; reservasi dengan item lost memakai batas starts_at
// rows.ts — fromReservationRow/fromOperatorRow membaca `unit` (dengan id) dan `lost_unit`; fromReservableRow servicingUntil;
//   fromBoardUnitRow(row): BoardUnit; fromUnitChangeRow(row): UnitChange; fromUnitEventRow(row): UnitEvent
```

Aturan yang tidak ditentukan tanda tangan:
- `lendWindow`: slot sekarang = slot kisi `[opens + k·session, …)` yang memuat `now`; jendela = `[now, akhir slot berikutnya)`, dipotong di jam tutup; null sebelum buka, sesudah tutup, atau saat hari tutup (`today = null`).
- `unitState`, urutan pemeriksaan: status `servicing` (dengan perkiraan di depan, lewat, atau kosong); `in_use`; ada reservasi `checked_in` yang memakai unit ini (`in_session` kalau `now < endsAt`, selain itu `session_overdue`); `available` dan `window = null` → `available`; ada reservasi `scheduled`/`checked_in` di unit ini yang bertabrakan dengan jendela → `booked` (jam mulai paling awal); selain itu `lendable`.
- `defaultServiceUntil`: jam tutup hari ini kalau `now` sebelum jam tutup dan hari ini bukan libur; selain itu jam tutup hari buka berikutnya dalam 14 hari; selain itu `now + 24 jam`.
- Teks galat `unitErrorText`:
  - `until_required` → "Isi perkiraan selesai servis.";
  - `until_past` → "Perkiraan selesai harus setelah sekarang.";
  - `until_too_far` → "Perkiraan selesai paling lama 30 hari dari sekarang.";
  - `note_too_long` → "Catatan paling banyak 200 karakter.";
  - `unit_retired` → "Unit ini sudah pensiun.";
  - `not_found` → "Unit demo tidak ditemukan.";
  - `invalid_transition` → "Status ini tidak bisa dipilih.";
  - `status_changed` → "Status unit ini baru saja berubah. Data sudah dimuat ulang.";
  - `not_staff` → "Aksi ini hanya untuk staf toko.";
  - lainnya → "Gagal menyimpan. Coba lagi sebentar."
- Teks galat `keepErrorText`:
  - `nothing_lost` → "Unit di reservasi ini sudah tersedia lagi. Data sudah dimuat ulang.";
  - `nothing_left` → "Semua unit di reservasi ini sedang diservis. Pilih Ganti jadwal atau Batalkan.";
  - `not_cancellable` → "Reservasi ini sudah tidak bisa diubah.";
  - lainnya → "Gagal menyimpan. Coba lagi sebentar."
- `slotReasonText` dan `createErrorText` tidak berubah.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// units.test.ts — SETTINGS dari testing.ts; jam buka Sabtu 10.00–21.00, Minggu 12.00–20.00
describe('lendWindow', () => {
  it.each([
    ['09.59', null], ['10.00', ['10.00', '11.00']], ['14.10', ['14.10', '15.00']],
    ['20.40', ['20.40', '21.00']], ['21.00', null],
  ])('on Saturday at %s', () => { /* … */ });
  it.each([['11.59', null], ['12.00', ['12.00', '13.00']], ['19.50', ['19.50', '20.00']]])(
    'on Sunday at %s', () => { /* jam buka 12.00–20.00 */ });
  it('is null on a closed day', () => { /* today = null */ });
});
describe('unitState', () => {
  it('shows servicing, lapsed, and open-ended service', () => { /* … */ });
  it('shows a walk-in before a check-in session on the same unit', () => { /* … */ });
  it('shows in_session during the session and session_overdue after it', () => { /* … */ });
  it('is booked when a reservation touches the window, lendable otherwise', () => {
    /* reservasi 14.30 & now 14.10 (jendela s/d 15.00) → booked '14.30'; reservasi 15.00 → lendable */
  });
  it('ignores cancelled and no-show reservations', () => { /* … */ });
  it('is plain available while the store is closed', () => { /* … */ });
});
describe('unitStateText', () => { it('matches the design wording', () => { /* setiap kind → teks Global Constraints */ }); });
describe('seatsBooked', () => {
  it('counts active reservations per slot in the area', () => { /* now 2, next 3 */ });
  it('counts a reservation whose items all lost their unit, and one without variants', () => { /* lewat seatAreaIds */ });
});
describe('defaultServiceUntil', () => {
  it.each([
    ['Sab 13.00', 'Sab 21.00'], ['Sab 21.30', 'Min 20.00'], ['Sab 13.00 libur', 'Min 20.00'],
  ])('from %s is %s', () => { /* … */ });
});
describe('teks', () => {
  it('formats short moments for today and other days', () => { /* '15.00' / 'Min, 29 Nov · 15.00' */ });
  it('builds the lost notice with and without an estimate', () => { /* … */ });
  it('builds the WhatsApp message', () => { /* memuat nama, item, kode, jadwal, url */ });
  it('summarises moved, lost, and healed changes', () => { /* 3 kalimat sesuai desain §5.3 */ });
  it('maps every unit and keep error code', () => { /* … */ });
});
// status.test.ts
it('lets a reservation with a lost item be cancelled until it starts', () => { /* +30 menit → true; biasa → false */ });
// rows.test.ts
it('reads lost units and the explicit unit embed', () => { /* lost_unit {code, service_until} → lost */ });
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/shared test`
Expected: FAIL, karena `units.ts` belum ada.

- [ ] **Step 3: Tulis `units.ts` dan perubahan di modul lain sesuai Interfaces**

- [ ] **Step 4: Jalankan tes dan tipe**

Run: `pnpm --filter @lantai-dua/shared test && pnpm typecheck && pnpm check`
Expected: PASS. Kalau web gagal typecheck karena tipe item baru, isi `unitId` dan `lost` di loader web tanpa mengubah tampilan (tampilan baru di Task 5 dan 6).

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: logika bersama keadaan unit, jendela pinjam, dan pemberitahuan servis"
```

---

### Task 5: Papan unit, halaman unit, dan Perlu perhatian di sisi operator

**Files:**
- Modify: `apps/web/src/lib/operator-data.ts`, `apps/web/src/app/operator/page.tsx`, `apps/web/src/app/operator/reservasi/[kode]/page.tsx`, `apps/web/src/components/operator/{reservation-row,live-refresh}.tsx`
- Create: `apps/web/src/app/operator/unit-actions.ts`, `apps/web/src/app/operator/unit/[kode]/{page.tsx,not-found.tsx}`, `apps/web/src/components/operator/{unit-board,unit-quick-action,unit-status-form,attention-list,retry-lost}.tsx`
- Modify: `apps/web/e2e/admin.ts`
- Test: `apps/web/e2e/operator.spec.ts`

**Interfaces:**
- Consumes: Task 2 (`staff_set_unit_status`, `staff_retry_lost_units`, `unit_history`), Task 4 (semua di `units.ts`, `formatShortMoment`, tipe baru), `useNow`, pola `runStaffAction`.
- Produces:
  - `operator-data.ts`: `listBoardUnits(): Promise<BoardUnit[]>`; `getBoardUnit(code: string): Promise<BoardUnit | null>`; `listUnitReservations(unitId: string, today: string): Promise<OperatorReservation[]>` (item aktif pada unit itu dan item dengan `lost_unit_id` unit itu, sampai `max_days_ahead`); `getUnitHistory(code: string): Promise<UnitEvent[]>`; `listLostReservations(): Promise<OperatorReservation[]>`; `getOpeningWeek(today: string): Promise<OpeningWeek>`. `OPERATOR_SELECT` memakai embed eksplisit (P2) dan menambah `reservation_seats(area_id)` (P14).
  - `unit-actions.ts`: `runUnitAction(input: { code: string; status: DemoUnitStatus; from: DemoUnitStatus; until?: string; note?: string }): Promise<{ ok: true; summary: string[] } | { ok: false; error: string }>` dan `retryLostUnits(code: string): Promise<{ ok: true; found: number } | { ok: false; error: string }>`.
  - `e2e/admin.ts`: `createTestUnit(code: string, sku: string): Promise<string>`, `deleteTestUnits(codes: string[]): Promise<void>`, `setUnitStatus(code: string, status: string, serviceUntil?: Date | null): Promise<void>`, `markItemLost(reservationCode: string, sku: string, unitCode: string): Promise<void>`, `unitOfItem(reservationCode: string, sku: string): Promise<string | null>`.

- [ ] **Step 1: Tulis tes e2e yang gagal**

```ts
// operator.spec.ts — describe 'unit demo' (serial, setelah tes 1C-2)
// beforeAll: createTestUnit('DM-E-001', DAV3) dan createTestUnit('DM-E-002', DAV3); afterAll: deleteTestUnits; clearReservations(CUSTOMER)
// beforeEach: clearReservations(CUSTOMER); setUnitStatus DM-E-001 dan DM-E-002 ke 'available'
test('marks a unit as serviced and moves the reservation to another unit', async ({ page }) => {
  /* make([DAV3], at(+180)) → unitOfItem = DM-E-001; operator /operator/unit/DM-E-001: Diservis, perkiraan +4 jam, Simpan
     → teks "1 reservasi dipindah ke unit lain: L2D-… (DM-E-002)"; detail reservasi operator menampilkan DM-E-002 */
});
test('shows a reservation without a unit under Perlu perhatian and heals it', async ({ page }) => {
  /* make([DAV3, HEADSET], at(+180)); markItemLost(code, DAV3, 'DM-E-002'); setUnitStatus('DM-E-002', servicing, +3 jam)
     → /operator: "Reservasi belum dapat unit (1)", baris memuat "belum dapat unit (DM-E-002 diservis)" dan tautan wa.me
       berisi text=; papan DM-E-002 "Diservis sampai …"; Tandai tersedia lewat halaman unit → "1 reservasi dapat unitnya lagi" */
});
test('lends a safe unit to a walk-in and takes it back', async ({ page }) => {
  /* test.skip(toko tutup atau sisa < 60 menit); papan: DM-E-001 "Tersedia · aman dipinjamkan" → Pinjamkan
     → "Dipakai walk-in sejak …" → Selesai dipakai → aman lagi */
});
test('does not offer Pinjamkan for a unit booked in the lending window', async ({ page }) => {
  /* test.skip seperti di atas; make([DAV3], at(+10)) → DM-E-001 "Tersedia · dipesan …", tanpa tombol Pinjamkan */
});
test('shows a checked-in unit as in session', async ({ page }) => { /* make([DAV3], at(-5)) + Check-in → "Dipakai sesi L2D-…" */ });
test('updates the board in another tab without reloading', async ({ browser }) => {
  /* dua tab operator; tab A Pinjamkan / setUnitStatus admin → tab B berubah ≤ 10 detik */
});
test('refuses a quick action from a stale board', async ({ browser }) => {
  /* dua tab; tab A tandai DM-E-001 Diservis lewat halaman unit; tab B (belum dimuat ulang) Pinjamkan
     → "Status unit ini baru saja berubah. Data sudah dimuat ulang."; DM-E-001 tetap Diservis */
});
test('lists units that need a service check', async ({ page }) => {
  /* setUnitStatus('DM-E-002', servicing, null) → "Servis perlu dicek" memuat DM-E-002 "belum ada perkiraan" */
});
test('rejects a bad estimate with a message', async ({ page }) => { /* perkiraan kemarin → "Perkiraan selesai harus setelah sekarang." */ });
test('returns 404 for an unknown unit and keeps customers out', async ({ page }) => { /* DM-Z-999 → "Unit demo tidak ditemukan" */ });
test('fits 360 px without horizontal scroll', async ({ page }) => { /* /operator dan /operator/unit/DM-E-001 */ });
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/web exec playwright test e2e/operator.spec.ts`
Expected: FAIL, karena `/operator/unit/DM-E-001` belum ada (tes 1C-2 tetap lulus).

- [ ] **Step 3: Tulis loader, aksi, komponen, dan halaman sesuai desain §5.2, §5.3, §5.6, dan §5.9**

Urutan bagian di Hari ini: kepala (dengan tautan `#unit` "Papan unit"), kolom kode, Perlu perhatian, Perlu dikoreksi, linimasa, lalu Unit demo. `LiveRefresh` menambah listener `demo_units` dan `reservation_items` (P9). Baris Perlu perhatian untuk sesi yang sudah mulai memakai label "Sedang berjalan" dan tautan WhatsApp tanpa `text=`.

- [ ] **Step 4: Jalankan e2e dan pemeriksaan**

Run: `pnpm --filter @lantai-dua/web exec playwright test e2e/operator.spec.ts && pnpm check && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: papan unit, halaman unit, dan peringatan servis untuk operator"
```

---

### Task 6: Sisi pelanggan dan formulir reservasi

**Files:**
- Create: `apps/web/src/components/reservation/lost-unit-notice.tsx`
- Modify: `apps/web/src/app/akun/reservasi/{actions.ts,page.tsx,[kode]/page.tsx}`, `apps/web/src/app/akun/page.tsx`, `apps/web/src/components/reservation/{reservation-card,variant-picker}.tsx`, `apps/web/src/lib/reservation-data.ts`
- Test: `apps/web/e2e/operator.spec.ts` (pelanggan1, alur pelanggan untuk reservasi yang belum dapat unit), `apps/web/e2e/reservation.spec.ts` (formulir)

**Interfaces:**
- Consumes: Task 2 (`keep_reservation_without_lost`, `cancel_reservation`), Task 4 (`hasLost`, `lostNoticeText`, `keepErrorText`, `canCancel`, `formatShortMoment`, `ReservableVariant.servicingUntil`), Task 5 (`markItemLost`, `setUnitStatus`, unit tes).
- Produces: `keepWithoutLost(code: string): Promise<{ ok: true } | { ok: false; error: string }>` dan `rescheduleReservation(code: string): Promise<{ ok: false; error: string } | never>` di `akun/reservasi/actions.ts`. `rescheduleReservation` membatalkan lalu `redirect('/reservasi/baru?varian=…')` dengan SKU semua item.

- [ ] **Step 1: Tulis tes e2e yang gagal**

```ts
// operator.spec.ts — describe 'pelanggan dengan unit diservis' (serial, unit tes dari Task 5)
test('offers the three choices before the session and keeps the rest of the reservation', async ({ page }) => {
  /* make([DAV3, HEADSET], at(+180)); markItemLost(DAV3, 'DM-E-002'); servis DM-E-002 +3 jam
     → pelanggan1 /akun/reservasi/<kode>: pemberitahuan "… sedang diservis sampai …, dan unit penggantinya belum ada."
       DAV3 "Unit belum tersedia"; Tetap datang tanpa unit ini → konfirmasi → pemberitahuan hilang, 1 item */
});
test('reschedules with the same variants', async ({ page }) => {
  /* seperti di atas → Ganti jadwal → konfirmasi → URL /reservasi/baru?varian=<DAV3>,<HEADSET>; reservasi lama cancelled */
});
test('lets an affected customer cancel 30 minutes before the session', async ({ page }) => {
  /* lost + at(+30) → Batalkan reservasi → cancelled */
});
test('hides the choices once the session has started', async ({ page }) => {
  /* lost + at(-5) → pemberitahuan tanpa tombol, memuat "Staf toko akan membantu di lokasi." */
});
test('shows a message when the unit came back meanwhile', async ({ page }) => {
  /* halaman terbuka, admin setUnitStatus('DM-E-002','available') (pulih) → Tetap datang → "Unit di reservasi ini sudah tersedia lagi. …" */
});
test('flags the reservation card', async ({ page }) => { /* /akun/reservasi memuat "⚠ Perlu tindakan: unit diservis" */ });
// reservation.spec.ts — formulir (pelanggan2)
test('lets a customer pick a variant whose units are all serviced with an estimate', async ({ page }) => {
  /* unit tes DM-E-003 untuk PressPlay Essential 75 HE · Clear White (varian tanpa unit data contoh),
     dibuat di tes ini lalu diberi servis s/d besok 15.00, dan dihapus di akhir tes. HyperX Cloud II tidak dipakai.
     + Tambah menampilkan "Diservis sampai …" dan bisa dipilih; slot besok 14.30 nonaktif, 15.00 aktif */
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/web exec playwright test e2e/operator.spec.ts e2e/reservation.spec.ts`
Expected: FAIL pada tes baru. Tes lama tetap lulus.

- [ ] **Step 3: Tulis komponen dan perubahan halaman sesuai desain §5.7 dan §5.8**

- [ ] **Step 4: Jalankan seluruh pemeriksaan**

Run: `pnpm check && pnpm typecheck && pnpm test && pnpm test:rls && pnpm e2e`
Expected: PASS semua.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: pilihan pelanggan untuk unit diservis dan label servis di formulir"
```

---

## Cakupan desain

| Desain | Task |
|---|---|
| §5.1 Keadaan unit | 4, 5 |
| §5.2 Papan unit | 4, 5 |
| §5.3 Halaman unit | 2, 5 |
| §5.4 Servis dan reservasi terdampak | 1, 2 |
| §5.5 Walk-in | 3, 4, 5 |
| §5.6 Peringatan operator | 4, 5 |
| §5.7 Sisi pelanggan | 2, 4, 6 |
| §5.8 Formulir reservasi | 1, 6 |
| §5.9 Realtime | 3, 5 |
| §6.1–§6.4 Data dan fungsi | 1, 2, 3 |
| §6.5 Kode bersama | 4 |
| §6.6 Data contoh | 3 |
| §8 Kriteria selesai | tes di setiap task |
