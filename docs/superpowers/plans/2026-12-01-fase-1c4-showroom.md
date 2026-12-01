# Fase 1C-4 — Halaman Showroom: Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Halaman publik `/showroom` memberi tahu pengunjung apakah unit demo yang mau dicoba bisa dipakai sekarang (atau saat toko buka lagi). Isinya:
- status buka dan jam buka;
- daftar unit per varian yang diperbarui realtime tanpa membuka data reservasi;
- cara ke lokasi dan tombol WhatsApp;
- bagian Kunjungi showroom di beranda dan info toko di footer.

**Architecture:**
- **Database.**
  - Dua fungsi `security definer` membuka hanya yang dibutuhkan tamu: `showroom_units` (unit, varian, area, penanda sesi lewat waktu, dan jam pakai) dan `showroom_seats` (jam pakai meja).
  - Trigger per pernyataan di empat tabel memanggil `notify_showroom()`, yang mengirim sinyal kosong lewat `realtime.send` ke saluran privat `showroom`.
  - Policy `realtime.messages` membolehkan semua orang mendengar dan tidak membolehkan siapa pun mengirim.
- **Kode bersama.** Status buka, waktu pandang, status baris varian, baris meja, jadwal muat ulang karena waktu, tabel jam buka, dan teksnya ada di `@lantai-dua/shared/reservation` (`showroom.ts`).
- **Web.**
  - Halaman server dirender per permintaan.
  - `ShowroomLive` (klien) memuat ulang data saat ada sinyal (paling lambat 1 detik setelah sinyal pertama, tidak bisa ditunda sinyal berikutnya), saat tab aktif lagi, saat tersambung ulang, dan tepat saat status berubah karena waktu.

**Tech Stack:** Sama dengan 1C-3. Tidak ada dependensi baru.

**Spec:** [`docs/superpowers/specs/2026-11-29-fase-1c4-showroom-design.md`](../specs/2026-11-29-fase-1c4-showroom-design.md). Dasar lain:
- desain 1C-3, terutama §5.1 urutan keadaan unit dan pelajaran review I1;
- PRD §6.2, §7, §9.1 (L5, L6), §9.8 (S1–S5), dan §13.

## Global Constraints

- **Aturan fase sebelumnya tetap berlaku.** Semua Global Constraints Fase 0, 1A, 1B, 1C-1, 1C-2, dan 1C-3. Di antaranya:
  - Bahasa Indonesia di UI;
  - RLS di semua tabel;
  - secret key tidak pernah dipakai di kode web;
  - target sentuh ≥ 44 px;
  - tanpa scroll horizontal dari 360 px;
  - mode kurangi gerakan dihormati;
  - commit dengan baris `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  - `.claude/` tidak pernah di-commit (`git restore --staged .claude` setelah `git add -A`), dan `apps/web/test-results` tidak pernah di-commit.
- **Migrasi.**
  - Dikirim dengan `pnpm exec supabase db push --remote --yes`, atau `pnpm db:push --yes` kalau seed ikut.
  - Kalau CLI menolak dengan `HostedMutationConsentRequiredError`, berhenti dan minta izin pemilik.
  - Tidak ada tulis-langsung ke database hosted lewat `supabase db query`.
- **Data yang tidak boleh sampai ke tamu**, lewat fungsi, halaman, maupun sinyal: kode reservasi, id reservasi atau item, nomor meja, pemesan, dan kode unit (`DM-…`). Tamu tetap tidak bisa membaca `reservations`, `reservation_items`, `reservation_seats`, dan `demo_unit_occupancy`.
- **Waktu.**
  - Semua waktu dalam WIB. Rentang selalu `[)`.
  - Tepat pukul tutup sudah dihitung tutup, sama dengan `lendWindow`.
- **Angka tetap:**
  - batas jadwal yang dibuka fungsi: 8 hari (`interval '8 days'`);
  - mencari hari buka berikutnya: paling jauh 8 hari;
  - libur khusus yang tampil: 30 hari ke depan;
  - jeda muat ulang setelah sinyal: 1000 ms (`SIGNAL_REFRESH_MS`);
  - muat ulang karena waktu: `nextChangeAt` + 1000 ms;
  - penanda koneksi: pola `liveState` 1C-2, termasuk `OFFLINE_AFTER_MS`.
- **Nama tetap:**
  - saluran `showroom`, privat;
  - event `changed`;
  - payload `{}`;
  - kolom baru `store_settings.directions`;
  - parameter URL `?kategori=<slug>`.
- **Seed:**
  - `maps_url` = `https://www.google.com/maps/search/?api=1&query=Surabaya`;
  - `directions` = `Parkir motor di depan toko. Masuk lewat lantai 1, lalu naik tangga ke lantai 2. Meja demo ada di sebelah kanan tangga.`
- **Teks UI** persis seperti desain §5. Contohnya:
  - status buka: `Buka sekarang · tutup 20.00`, `Tutup · buka lagi hari ini 12.00`, `Tutup · buka lagi besok 10.00`, `Tutup · buka lagi Senin 10.00`, `Tutup · libur Natal · buka lagi …`, `Tutup sementara`;
  - baris unit saat buka: `Tersedia · dipesan mulai 19.00`, `Tersedia · 2 unit`, `Tersedia`, `Dipakai · kosong lagi 19.00`, `Penuh sampai tutup`, `Dipakai`, `Diservis · perkiraan selesai …`, `Diservis`;
  - baris unit saat tutup: `Tersedia saat buka …`, `Dipesan saat buka · kosong lagi 10.30`, `Penuh hari itu`;
  - baris meja: `Meja dipesan sekarang: 2 dari 3`, `Meja dipesan saat buka: 2 dari 3`, `· ada yang kosong 19.00`, `· penuh sampai tutup`, `· penuh hari itu`;
  - judul area saat tutup: `Status untuk Senin 10.00`;
  - kosong: `Belum ada unit demo yang bisa dilihat.`;
  - area bebas: `Meja Permukaan · coba bebas, tanpa reservasi`;
  - reservasi: tombol `Lihat Jadwal Demo` (varian `demo`) dan catatan `Biar pasti kebagian, reservasi dulu.`;
  - penanda: `Diperbarui otomatis`, `Menyambung ulang…`, `Terputus`, tombol `Muat ulang`, dan pengumuman `Status unit diperbarui`;
  - cara ke sini: `Cara ke sini`, `Buka peta`, dan teks alternatif `Ilustrasi lantai dua LANTAI DUA: meja demo dengan mouse, keyboard, dan headset`;
  - jam buka: `Jam buka (WIB)`, `(hari ini)`, `Tutup`, `Libur khusus`, `Jum, 25 Des · Natal`;
  - WhatsApp: `Chat WhatsApp`, dengan pesan `Halo LANTAI DUA, mau tanya soal showroom.`;
  - beranda: `Kunjungi showroom`, `Cek unit demo sekarang`.
- **Akun dan unit e2e.**
  - `showroom.spec.ts` berjalan serial, memakai akun baru `pelanggan4@lantaidua.test` dan unit tes `DM-S-001`, `DM-S-002` untuk varian `L2-LOG-GPXS2-BLK` (Logitech G Pro X Superlight 2 · Black, belum punya unit di data contoh).
  - Unit data contoh dan akun `pelanggan1`–`3` tidak disentuh, karena `operator.spec.ts`, `reservation.spec.ts`, `home.spec.ts`, dan `product.spec.ts` berjalan paralel dan bergantung padanya.
- **Next.js 16.** Sebelum menulis kode halaman, baca dokumen di `apps/web/node_modules/next/dist/docs/` untuk fitur yang dipakai:
  - `connection()`;
  - file `error.tsx`;
  - metadata (`generate-metadata.md`);
  - `searchParams` sebagai Promise.

## Review Focus

1. **Sinyal beruntun.** Contohnya: R6 memindahkan banyak item sekaligus, job walk-in mengembalikan banyak unit, atau sinyal datang terus-menerus. Halaman tetap memuat ulang paling lambat ±1 detik setelah sinyal pertama, sekali per gelombang, dan tidak pernah tertunda tanpa batas. Dites di Task 6 (`refreshGate`, unit).
2. **Tepi waktu.**
   - Periode yang mulai tepat di T0 berarti dipakai. Periode yang berakhir tepat di T0 berarti kosong.
   - Rangkaian periode bersambung sampai melewati T1 berarti penuh.
   - Tepat pukul tutup berarti tutup.
   - Perkiraan servis yang sudah lewat tidak ditulis.

   Dites di Task 3 dan Task 4 (unit, `now` tetap).
3. **Toko lama tutup atau data jam aneh.** Contohnya: tidak ada hari buka dalam 8 hari, libur tanpa alasan, atau semua hari `null`. Halaman tetap tampil dengan `Tutup sementara`, tanpa baris meja dan tanpa status baris, dan tidak galat. Dites di Task 3 dan Task 4 (unit).
4. **Unit yang tidak boleh terlihat.** Unit pensiun, area nonaktif, varian atau produk nonaktif, produk tidak dijual, atau jadwal di luar 8 hari tidak muncul di fungsi publik. `p_until` di masa lalu tidak membuat fungsi galat. Dites di Task 2 (DB).
5. **Kebocoran lewat halaman.** HTML dan payload RSC `/showroom` tidak memuat kode unit `DM-…` maupun kode reservasi `L2D-…`, walaupun ada reservasi aktif. Dites di Task 5 (e2e).

Satu hal hanya ditinjau lewat kode: sinyal yang gagal tidak membatalkan perubahan yang memicunya. `realtime.send` milik Supabase tidak bisa dibuat gagal dari tes tanpa mengubah skema `realtime`, dan desain mengizinkan tinjauan kode untuk ini (§10, keputusan penyusun 18). Peninjau memeriksa blok `exception` di `notify_showroom()`.

## Keputusan rencana (tambahan dari desain)

- **P1. Dua migrasi:**
  - `showroom_signal` (Task 1): `notify_showroom`, empat trigger, dan policy `realtime.messages`;
  - `showroom_data` (Task 2): kolom `directions`, `showroom_units`, dan `showroom_seats`.
- **P2. `busy` dan `seats` dikembalikan sebagai `jsonb`**, berupa array `[{"from": timestamptz, "to": timestamptz}]` urut menurut `from`, bukan `tstzrange[]`.
  - Alasannya: PostgREST mengirim `tstzrange` sebagai teks yang harus diurai sendiri.
  - Isi dan batasnya sama dengan desain §6.2 dan §6.2a. **[Ruling penyusun rencana]**
- **P3. Alasan libur di `OpeningWeek`.**
  - `OpeningWeek` mendapat kolom opsional `reasons?: Record<string, string>` (tanggal → alasan yang tidak kosong).
  - Mapper bersama `fromOpeningRows(hours, closures)` dipakai loader showroom, dan `getOpeningWeek` operator diubah memakainya tanpa mengubah perilaku.
- **P4. Tanda tangan fungsi bersama disesuaikan dengan data yang dibutuhkan:**
  - `showroomView(state, now)`;
  - `showroomRowText(units, view, now)` untuk unit satu varian;
  - `seatLine(seats, view, now)`;
  - `nextShowroomChangeAt(units, seats, state, now)`, yang ikut menghitung batas periode meja dan tengah malam WIB, karena "hari ini" dan "besok" di status buka berganti saat itu;
  - `upcomingClosures(week, today, days)`.
- **P5. Kata hari di status buka.**
  - Hari yang sama: `hari ini 12.00`. Besok: `besok 10.00`.
  - 2–6 hari lagi: nama hari lengkap, misalnya `Senin 10.00`.
  - 7–8 hari lagi: `formatShortDay`, misalnya `Sen, 7 Des 10.00`, supaya tidak tertukar dengan hari yang sama minggu ini.
  - Libur hari ini tanpa alasan ditulis `libur khusus`.
  - Contoh desain "buka lagi Sab 10.00" jadi `besok 10.00` atau `Sabtu 10.00` mengikuti aturan ini.
- **P6. Perkiraan servis di baris.** Kalau hari WIB-nya sama dengan sekarang, ditulis `Diservis · perkiraan selesai 17.00`. Selain itu `Diservis · perkiraan selesai Sel, 1 Des`, tanpa jam, sesuai contoh desain.
- **P7. Tidak ada hari buka dalam 8 hari.**
  - `showroomView` mengembalikan null.
  - Baris varian tampil tanpa status, baris meja tidak tampil, dan status buka `Tutup sementara`.
- **P8. Error boundary baru** `app/(public)/showroom/error.tsx` dengan `Data showroom gagal dimuat.` dan tombol `Coba lagi`. Desain §5.12 menganggap sudah ada, padahal belum ada `error.tsx` di aplikasi.
- **P9. Pembaruan langsung.**
  - Penjadwal muat ulang yang tidak bisa ditunda dipisah ke `apps/web/src/lib/refresh-gate.ts`, supaya bisa dites dengan timer palsu.
  - Pengumuman `Status unit diperbarui` hanya dibacakan saat teks status di halaman berubah. Halaman mengirim `statusKey`, gabungan semua teks status.
- **P10. E2E.**
  - Akun baru `pelanggan4@lantaidua.test` (Putri Maharani, `6281234500004`) ditambahkan di `scripts/seed-users.ts`.
  - Reservasi tes dibuat di **slot yang bisa dipesan berikutnya**, bukan digeser ke slot sekarang. Menggeser ke sekarang bisa bertabrakan nomor meja dengan reservasi `operator.spec.ts` yang berjalan paralel.
  - Perubahan status unit dibuat lewat admin, jalur trigger yang sama dengan `staff_set_unit_status`. UI operator sudah dites di 1C-3.
  - Jumlah meja yang tepat dites di DB dan unit, karena tes lain mengubah pemesanan meja. E2E hanya memeriksa format baris meja.
  - Tes toko tutup dijalankan hanya kalau toko memang sedang tutup. Jam server tidak bisa dipalsukan dari browser. **[Ruling penyusun rencana]**
- **P11. Footer tahan galat.** Kalau data toko gagal dimuat, footer tampil seperti sekarang tanpa info toko, dan galatnya dicatat di log server. Galat ini tidak boleh merusak semua halaman publik.
- **P12. Kalimat area bebas** dibentuk dari nama kategori bebas yang aktif, masing-masing menjadi tautan: `Mousepad kain, Glasspad, dan Deskmat dicoba langsung di meja ini selama toko buka.`
- **P13. Judul bagian.** Di `/showroom`: h2 `Unit demo`, `Cara ke sini`, dan `Jam buka (WIB)`. Di beranda: h2 `Kunjungi showroom`. Tanda `↗ Lantai 2` di samping alamat memakai ikon `ArrowUpRight` dengan warna tembaga.

---

## Struktur file

```
supabase/migrations/<ts>_showroom_signal.sql          notify_showroom, trigger, policy realtime.messages
supabase/migrations/<ts>_showroom_data.sql            store_settings.directions, showroom_units, showroom_seats
supabase/seed.sql                                     maps_url, directions
scripts/seed-users.ts                                 pelanggan4
packages/db-tests/src/showroom-signal.test.ts         Task 1
packages/db-tests/src/showroom-units.test.ts          Task 2
packages/db-tests/src/seed.test.ts                    maps_url, directions
packages/shared/src/reservation/showroom.ts (+ .test.ts)  status buka, jam, unit, meja, jadwal muat ulang
packages/shared/src/reservation/{types,rows,testing,index}.ts
packages/shared/src/database.types.ts                 pnpm db:types
apps/web/src/lib/showroom-data.ts                     getStoreVisit, getShowroomUnits
apps/web/src/lib/operator-data.ts                     getOpeningWeek memakai fromOpeningRows
apps/web/src/lib/refresh-gate.ts (+ .test.ts)
apps/web/src/app/(public)/showroom/{page.tsx,error.tsx}
apps/web/src/components/showroom/{open-status,category-chips,unit-list,free-area-card,directions,
  floor-illustration,opening-hours,whatsapp-button,showroom-live}.tsx
apps/web/src/components/home/visit-showroom.tsx, apps/web/src/app/(public)/page.tsx
apps/web/src/components/site-footer.tsx
apps/web/e2e/{showroom.spec.ts,home.spec.ts}
```

---

### Task 1: Sinyal showroom di saluran privat

Task ini sengaja paling awal. Desain §11 menyebut pengiriman ujung ke ujung ke tamu belum pernah dites.

**Files:**
- Create: `supabase/migrations/<ts>_showroom_signal.sql` (`pnpm exec supabase migration new showroom_signal`)
- Test: `packages/db-tests/src/showroom-signal.test.ts`

**Interfaces:**
- Consumes:
  - `createReservationFixture`, `reserve`, `staffSet`, `shiftReservation`, `minutesFromNow`, `unitSet`, `unitCodeOf`, `setUnitAsAdmin`, `deleteReservationsOf`, `deleteReservationFixture` dari `reservation-fixture.ts`;
  - `anonClient`, `realtimeFor`, `userIdOf` dari `clients.ts`;
  - `realtime.send(jsonb, text, text, boolean)`, yang sudah ada di database dev.
- Produces:
  - fungsi trigger `public.notify_showroom()`;
  - trigger `notify_showroom` per pernyataan di `demo_unit_occupancy`, `demo_units`, dan `reservation_seats` (after insert, update, delete), serta di `reservations` (after update of status);
  - policy `"showroom: semua boleh mendengar"` di `realtime.messages`;
  - kontrak klien: `supabase.channel('showroom', { config: { private: true } }).on('broadcast', { event: 'changed' }, …)`.

Isi migrasi (semantiknya ditetapkan desain §6.3 dan §6.4):

```sql
create function public.notify_showroom() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform realtime.send('{}'::jsonb, 'changed', 'showroom', true);
  exception when others then
    -- Sinyal hanya pemberitahuan. Kegagalannya tidak boleh membatalkan perubahan (desain §6.3).
    raise warning 'notify_showroom: %', sqlerrm;
  end;
  return null;
end;
$$;
revoke execute on function public.notify_showroom() from public, anon, authenticated;
-- create trigger … after insert or update or delete on public.<tabel> for each statement …
-- create trigger … after update of status on public.reservations for each statement …
create policy "showroom: semua boleh mendengar" on realtime.messages
  for select to anon, authenticated
  using (realtime.topic() = 'showroom' and realtime.messages.extension = 'broadcast');
```

Tidak ada policy `insert` di `realtime.messages`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// showroom-signal.test.ts. beforeAll: f = createReservationFixture(admin, `rls-${runId()}-ss-`), D = weekdayAhead(2).
// afterEach: deleteReservationsOf([customer, customer2]); kembalikan unit fixture ke status awal (setUnitAsAdmin).
// listen(client): channel('showroom', { config: { private: true } }), simpan setiap pesan broadcast `changed`
//   ke array; tunggu SUBSCRIBED (≤ 10 detik, gagal kalau CHANNEL_ERROR atau TIMED_OUT), lalu jeda 1,5 detik.
// Tamu = anonClient() + await realtime.setAuth(). Pelanggan = realtimeFor('customer').
describe('sinyal showroom', () => {
  it('lets a guest join the private showroom channel', async () => { /* listen(tamu) berhasil SUBSCRIBED */ });
  it('signals a guest when a reservation is created', async () => {
    /* kosongkan pesan; reserve('customer', [f.vSolo], slotAt(D,'11.00')) → ≥ 1 pesan dalam 10 detik */
  });
  it('signals a guest when a reservation is cancelled', async () => {
    /* reserve; kosongkan; clientFor('customer').rpc('cancel_reservation', { p_code: code }) → ≥ 1 pesan */
  });
  it('signals a guest on check-in', async () => {
    /* reserve slotAt(D,'12.00'); shiftReservation(code, minutesFromNow(-5)); kosongkan;
       staffSet('operator', code, 'checked_in') → ≥ 1 pesan */
  });
  it('signals a guest when a unit goes into service', async () => {
    /* kosongkan; unitSet('operator', <kode unit vSoloB>, 'servicing', { until: minutesFromNow(120), from: 'available' }) → ≥ 1 pesan */
  });
  it('signals a guest when a unit is lent to a walk-in', async () => {
    /* kosongkan; unitSet('operator', <kode unit vSoloB2>, 'in_use', { from: 'available' }) → ≥ 1 pesan */
  });
  it('carries no reservation data', async () => {
    /* kosongkan; reserve('customer', [f.vSolo], slotAt(D,'14.00')); tunggu ≥ 1 pesan;
       JSON.stringify setiap payload tidak memuat kode reservasi itu, id unit fixture, atau userIdOf('customer');
       kunci payload kosong, atau hanya kunci teknis Realtime (mis. 'id') */
  });
});
describe('saluran hanya bisa didengar', () => {
  it('drops messages a guest tries to send', async () => {
    /* pendengar tamu A; tamu B subscribe lalu channel.send({ type: 'broadcast', event: 'changed',
       payload: { spoof: tag } }); juga send dari klien tamu yang belum subscribe (jalur REST);
       tunggu 3 detik → A tidak menerima pesan berisi tag */
  });
  it('drops messages a signed-in customer tries to send', async () => { /* sama, pengirim realtimeFor('customer') */ });
  it('keeps notify_showroom out of the API', async () => {
    /* anonClient().rpc('notify_showroom') → error */
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/db-tests exec vitest run src/showroom-signal.test.ts`
Expected: FAIL. Tamu tidak bisa bergabung ke saluran privat karena belum ada policy, atau tidak ada pesan karena trigger belum ada.

- [ ] **Step 3: Tulis migrasi, lalu kirim**

Run: `pnpm exec supabase db push --remote --yes`

- [ ] **Step 4: Jalankan tes sinyal**

Run: `pnpm --filter @lantai-dua/db-tests exec vitest run src/showroom-signal.test.ts`
Expected: PASS.

Kalau gagal karena platform, ikuti urutan cadangan desain §11. Catat sebagai `Ruling:` di ledger dan di pesan akhir.
- **(a) Tamu tidak bisa bergabung ke saluran privat** (`CHANNEL_ERROR` walaupun policy sudah ada):
  - `realtime.send(…, false)`, dan klien memakai `channel('showroom')` tanpa `private`;
  - policy dihapus;
  - tes "hanya bisa didengar" diganti tes yang memastikan sinyal palsu paling banyak memicu satu muat ulang per detik (sudah dijamin `refreshGate` di Task 6).
- **(b) Sinyal sama sekali tidak sampai, di saluran privat maupun publik:**
  - trigger dan fungsi dihapus di migrasi berikutnya;
  - `ShowroomLive` (Task 6) berlangganan `postgres_changes` di `demo_units` ditambah muat ulang berkala 60 detik (pendekatan 2 desain §4);
  - catat bahwa reservasi baru baru terlihat dalam ±60 detik.

- [ ] **Step 5: Semua tes database tetap lulus**

Run: `pnpm test:rls`
Expected: PASS. Tes 1C-1 sampai 1C-3 tidak berubah. Trigger hanya menambah pesan, tidak mengubah data.

- [ ] **Step 6: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: sinyal showroom dari database lewat saluran realtime privat"
```

---

### Task 2: Data showroom untuk tamu

**Files:**
- Create: `supabase/migrations/<ts>_showroom_data.sql` (`pnpm exec supabase migration new showroom_data`)
- Modify: `supabase/seed.sql` (upsert `store_settings` ikut mengisi `maps_url` dan `directions`)
- Modify: `packages/db-tests/src/seed.test.ts`
- Test: `packages/db-tests/src/showroom-units.test.ts`
- Modify: `packages/shared/src/database.types.ts` (`pnpm db:types`)

**Interfaces:**
- Consumes: fixture yang sama dengan Task 1, ditambah `setStatusAsAdmin`. Fixture menghasilkan area A dan B (meja, bisa direservasi) dengan vSolo, vDuo (satu unit `in_use`), vSoloB, vSoloB2, dan vServ (`servicing`).
- Produces (SQL):
  - `store_settings.directions text`, boleh kosong.
  - `public.showroom_units(p_until timestamptz)` → `table (unit_id uuid, status public.demo_unit_status, service_until timestamptz, variant_id uuid, sku text, variant_name text, product_slug text, model_name text, brand_name text, category_slug text, category_name text, category_sort int, try_mode public.try_mode, area_id uuid, area_name text, area_kind public.demo_area_kind, area_capacity int, area_reservable boolean, area_sort int, overdue_session boolean, busy jsonb)`.
  - `public.showroom_seats(p_until timestamptz)` → `table (area_id uuid, capacity int, seats jsonb, overdue_sessions int)`.
  - Keduanya `language sql stable security definer set search_path = ''`. Execute dicabut dari `public`, diberikan ke `anon, authenticated`.

Aturan isi (desain §6.2 dan §6.2a, dengan P2):
- **Batas waktu**: `w = tstzrange(now(), greatest(now(), least(p_until, now() + interval '8 days')), '[)')`. Jadi `p_until` di masa lalu atau `null` tidak membuat fungsi galat.
- **Unit yang tampil**: unit belum `retired`, area `is_active`, varian `is_active`, produk `is_active and is_for_sale`, dan kategori `is_active`. Tidak dibatasi `try_mode` atau `is_reservable`.
- **`category_sort`** = `g.sort_order * 1000 + c.sort_order`.
- **`overdue_session`** = ada item aktif unit itu dari reservasi `checked_in` dengan `ends_at <= now()`.
- **`busy`** = `coalesce(jsonb_agg(jsonb_build_object('from', lower(o.period), 'to', upper(o.period)) order by lower(o.period)), '[]')`, dari `demo_unit_occupancy` unit itu dengan `item_id is not null and period && w`.
- **`showroom_seats`**: satu baris per area `is_active and is_reservable`, urut `sort_order`.
  - `seats` dari `reservation_seats` yang `is_active`, milik reservasi `scheduled` atau `checked_in`, dan `period && w`.
  - `overdue_sessions` = jumlah reservasi `checked_in` dengan `ends_at <= now()` yang punya kursi aktif di area itu.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// showroom-units.test.ts. Fixture seperti Task 1 (prefix 'ss2-'). until = slotAt(D,'21.00').
// row(unitId) = baris showroom_units milik unit itu (dipanggil anon).
describe('showroom_units', () => {
  it('lets a guest list fixture units with their variant and area', async () => {
    /* anon rpc('showroom_units', { p_until: until }): enam unit fixture muncul; vSolo punya sku, product_slug,
       brand_name, area_name 'Meja tes A', area_kind 'desk', area_capacity 2, area_reservable true, try_mode 'unit' */
  });
  it('hides retired units, inactive areas, and hidden variants or products', async () => {
    /* Masing-masing diubah lewat admin lalu dikembalikan di finally:
       unit vSoloB2 → retired: unit itu hilang;
       area B is_active=false: unit vSoloB dan vSoloB2 hilang;
       varian vDuo is_active=false: kedua unit vDuo hilang;
       produk fixture is_for_sale=false: semua unit fixture hilang */
  });
  it('lists only active reservation periods inside the window', async () => {
    /* reserve customer vSolo D 11.00 dan customer2 vSolo D 13.00 (lalu dibatalkan) →
       busy vSolo = [{from: 11.00, to: 11.30}] saja (dibandingkan dengan Date.parse) */
  });
  it('leaves service blocks out of busy', async () => {
    /* setUnitAsAdmin(unit vSolo, servicing, service_until = slotAt(D,'15.00')) →
       status 'servicing', service_until terisi, busy [] */
  });
  it('caps the window at 8 days and survives a past p_until', async () => {
    /* reserve vSolo di slotAt(weekdayAhead(9),'11.00') (≥ 9 hari, masih dalam max_days_ahead 14);
       p_until = +20 hari → periode itu tidak ada di busy; p_until = now()-1 jam → busy [] tanpa error */
  });
  it('flags an overdue checked-in session until it is completed', async () => {
    /* reserve vSolo; shiftReservation(code, minutesFromNow(-40)); setStatusAsAdmin(code,'checked_in') →
       overdue_session true; setStatusAsAdmin(code,'completed') → false */
  });
  it('returns no reservation codes, item ids, or customer data', async () => {
    /* JSON.stringify(seluruh hasil) tidak memuat kode reservasi, id item (admin select), atau userIdOf('customer') */
  });
});
describe('showroom_seats', () => {
  it('counts active desk periods of an area for a guest', async () => {
    /* reserve customer vSolo D 11.00 + customer2 vDuo D 11.00 → area A: capacity 2, seats 2 periode 11.00–11.30;
       area B ada dengan seats [] */
  });
  it('ignores cancelled reservations and periods outside the window', async () => { /* … */ });
  it('counts overdue checked-in sessions per area', async () => {
    /* sesi Check-in lewat waktu di area A → overdue_sessions 1; area B 0 */
  });
  it('reveals no seat numbers or reservation ids', async () => {
    /* kunci baris tepat ['area_id','capacity','overdue_sessions','seats']; kunci periode tepat ['from','to'] */
  });
  it('keeps reservation tables closed to guests', async () => {
    /* anon select reservation_seats, reservations, reservation_items, demo_unit_occupancy → error atau [] */
  });
});
describe('store_settings', () => {
  it('lets a guest read directions', async () => { /* anon select('directions').single() tanpa error */ });
});
// seed.test.ts: 'seeds the fictional store settings' ikut memeriksa maps_url dan directions (nilai Global Constraints).
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/db-tests exec vitest run src/showroom-units.test.ts src/seed.test.ts`
Expected: FAIL, karena fungsi `showroom_units` dan kolom `directions` belum ada.

- [ ] **Step 3: Tulis migrasi dan seed, lalu kirim beserta seed**

Run: `pnpm db:push --yes`
Expected: migrasi diterapkan dan `supabase/seed.sql` dijalankan. Kalau CLI melewati seed karena sudah pernah diterapkan, catat `Ruling:`. Isi kedua nilai itu sekali lewat migrasi `showroom_data` dengan `update public.store_settings set maps_url = coalesce(maps_url, …), directions = coalesce(directions, …)`, lalu kirim ulang. Seed tetap diubah untuk database baru.

- [ ] **Step 4: Tes lulus, tipe dibuat ulang**

Run: `pnpm test:rls && pnpm db:types && pnpm typecheck`
Expected: PASS. `database.types.ts` memuat `showroom_units`, `showroom_seats`, dan `directions`.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: fungsi data showroom untuk tamu dan petunjuk lokasi toko"
```

---

### Task 3: Status buka, jam buka, dan libur (logika bersama)

**Files:**
- Create: `packages/shared/src/reservation/showroom.ts`
- Test: `packages/shared/src/reservation/showroom.test.ts`
- Modify: `packages/shared/src/reservation/{types,rows,index}.ts`
- Modify: `apps/web/src/lib/operator-data.ts` (`getOpeningWeek` memakai `fromOpeningRows`, perilaku sama)

**Interfaces:**
- Consumes: `openingOn`, `wibDate`, `addDays`, `slotTime`, `formatShortDay`, `msUntilWibMidnight`, `OpeningWeek`, `OpeningDay`, `LiveState`, dan `WEEK` dari `testing.ts`.
- Produces:
  - `OpeningWeek` + `reasons?: Record<string, string>`.
  - `type OpenState = { kind: 'open'; closes: Date } | { kind: 'closed'; opens: Date; closesThen: Date; reason: string | null } | { kind: 'closed_long'; reason: string | null }`. `reason` adalah alasan libur **hari ini**: null kalau hari ini bukan libur, `''` kalau libur tanpa alasan.
  - `type ShowroomView = { from: Date; to: Date; closed: boolean }`.
  - `fromOpeningRows(hours: { isodow: number; opens_at: string | null; closes_at: string | null }[], closures: { date: string; reason?: string | null }[]): OpeningWeek`.
  - `openState(week: OpeningWeek, now: Date): OpenState`. Hari buka berikutnya dicari dari hari ini sampai +8 hari.
  - `openingWhenText(at: Date, now: Date): string` → `hari ini 12.00`, `besok 10.00`, `Senin 10.00`, `Sen, 7 Des 10.00` (P5).
  - `openStateText(state: OpenState, now: Date): string`.
  - `openStateTone(state: OpenState): Tone` → `ok` kalau buka, `none` kalau tutup.
  - `showroomView(state: OpenState, now: Date): ShowroomView | null`. Saat buka: `{ from: now, to: closes, closed: false }`. Saat tutup: `{ from: opens, to: closesThen, closed: true }`. Saat `closed_long`: null.
  - `hoursTable(week: OpeningWeek, today: string): { label: string; hours: string; today: boolean }[]`.
  - `hoursSummary(week: OpeningWeek): string` → `Senin–Sabtu 10.00–21.00 · Minggu 12.00–20.00`.
  - `todayHoursText(week: OpeningWeek, today: string): string` → `Hari ini 10.00–21.00 WIB` atau `Hari ini tutup`.
  - `upcomingClosures(week: OpeningWeek, today: string, days: number): { date: string; text: string }[]`.
  - `showroomWhatsappText(): string`.
  - `SHOWROOM_LIVE_TEXT: Record<LiveState, string>`.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// showroom.test.ts. at(date, hhmm) = new Date(`${date}T${hhmm.replace('.', ':')}:00+07:00`).
// Minggu = 2026-11-29, Senin = 2026-11-30, Jumat = 2026-12-25.
describe('openState', () => {
  it('is open until closing', () => { /* WEEK, Senin 14.00 → 'Buka sekarang · tutup 21.00' */ });
  it('waits for opening later today', () => { /* Minggu 09.00 → 'Tutup · buka lagi hari ini 12.00' */ });
  it('counts closing time itself as closed', () => { /* Senin 21.00 → 'Tutup · buka lagi besok 10.00' */ });
  it('names the weekday two or more days ahead', () => {
    /* closures ['2026-12-06'], Sabtu 2026-12-05 21.30 → 'Tutup · buka lagi Senin 10.00' */
  });
  it('writes a short date a week or more ahead', () => {
    /* closures 1–6 Des, Senin 2026-11-30 22.00 → 'Tutup · buka lagi Sen, 7 Des 10.00' */
  });
  it('gives the closure reason of today', () => {
    /* closures ['2026-12-25'], reasons { '2026-12-25': 'Natal' }, Jumat 11.00 → 'Tutup · libur Natal · buka lagi besok 10.00';
       tanpa reasons → 'Tutup · libur khusus · buka lagi besok 10.00' */
  });
  it('is closed for a while when no day opens within 8 days', () => {
    /* semua byIsoDow null → 'Tutup sementara', showroomView null */
  });
});
describe('showroomView', () => {
  it('looks from now to closing while open', () => { /* Senin 14.00 → { from: 14.00, to: 21.00, closed: false } */ });
  it('looks at the next opening while closed', () => { /* Senin 22.00 → { from: Sel 10.00, to: Sel 21.00, closed: true } */ });
});
describe('jam buka', () => {
  it('merges consecutive days with the same hours', () => {
    /* WEEK, today Senin → [{label:'Senin–Sabtu', hours:'10.00–21.00', today:true}, {label:'Minggu', hours:'12.00–20.00', today:false}];
       hoursSummary → 'Senin–Sabtu 10.00–21.00 · Minggu 12.00–20.00' */
  });
  it('splits around a closed weekday', () => {
    /* Rabu null → Senin–Selasa, Rabu 'Tutup', Kamis–Sabtu, Minggu */
  });
  it('marks the row holding today', () => { /* today Minggu → baris Minggu today true */ });
  it('writes today\'s hours', () => {
    /* todayHoursText(WEEK, Senin) 'Hari ini 10.00–21.00 WIB'; dengan libur hari ini 'Hari ini tutup' */
  });
  it('lists closures in the next 30 days with their reasons', () => {
    /* closures ['2026-11-20','2026-12-25','2027-01-01'], reasons Natal, Tahun Baru; today '2026-12-01' →
       [{ date:'2026-12-25', text:'Jum, 25 Des · Natal' }]; today '2026-12-05' → juga 'Jum, 1 Jan · Tahun Baru';
       tanpa alasan → 'Jum, 25 Des' */
  });
});
describe('fromOpeningRows', () => {
  it('maps hours and keeps only non-empty reasons', () => {
    /* [{isodow:7, opens_at:'12:00:00', closes_at:'20:00:00'}, {isodow:3, opens_at:null, closes_at:null}] →
       byIsoDow[7] {opens:'12.00', closes:'20.00'}, byIsoDow[3] null, hari tanpa baris null;
       closures [{date:'2026-12-25', reason:'Natal'}, {date:'2026-12-31', reason:''}] → closures dua tanggal, reasons hanya Natal */
  });
});
it('greets the store about the showroom', () => {
  /* showroomWhatsappText() === 'Halo LANTAI DUA, mau tanya soal showroom.';
     SHOWROOM_LIVE_TEXT = { live:'Diperbarui otomatis', reconnecting:'Menyambung ulang…', offline:'Terputus' } */
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/shared exec vitest run src/reservation/showroom.test.ts`
Expected: FAIL, modul `./showroom` belum ada.

- [ ] **Step 3: Implementasikan**

Nama hari: `Senin, Selasa, Rabu, Kamis, Jumat, Sabtu, Minggu`. Jam dari `OpeningDay` ditulis apa adanya (`10.00`). Ekspor semuanya lewat `reservation/index.ts`. Lalu ubah `getOpeningWeek` di `operator-data.ts` supaya memakai `fromOpeningRows` (select `date` saja, jadi `reasons` kosong).

- [ ] **Step 4: Tes lulus**

Run: `pnpm --filter @lantai-dua/shared test && pnpm typecheck`
Expected: PASS. Tes `units.test.ts` tetap lulus.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: logika bersama status buka, jam buka, dan libur showroom"
```

---

### Task 4: Status unit, baris meja, dan jadwal muat ulang (logika bersama)

**Files:**
- Modify: `packages/shared/src/reservation/{showroom.ts,showroom.test.ts,types.ts,rows.ts,testing.ts,index.ts}`

**Interfaces:**
- Consumes: Task 2 (bentuk hasil RPC, P2) dan Task 3 (`OpenState`, `ShowroomView`, `openingWhenText`). `Tone` dari `@lantai-dua/shared/catalog`.
- Produces:
  - `type Period = { from: string; to: string }`.
  - `type ShowroomUnit = { unitId: string; status: DemoUnitStatus; serviceUntil: string | null; variantId: string; sku: string; variantName: string; productSlug: string; modelName: string; brandName: string; categorySlug: string; categoryName: string; categorySort: number; tryMode: string; areaId: string; areaName: string; areaKind: 'desk' | 'station' | 'free'; areaCapacity: number; areaReservable: boolean; areaSort: number; overdueSession: boolean; busy: Period[] }`.
  - `type ShowroomSeats = { areaId: string; capacity: number; seats: Period[]; overdueSessions: number }`.
  - `type RowStatus = { text: string; tone: Tone }`.
  - `type ShowroomRow = { variantId: string; sku: string; productSlug: string; categorySlug: string; categoryName: string; name: string; status: RowStatus | null }`. `name` berisi "Merek Model · Varian".
  - `type ShowroomArea = { id: string; name: string; reservable: boolean; capacity: number; rows: ShowroomRow[] }`.
  - `ShowroomUnitRow` dan `ShowroomSeatsRow` (bentuk baris RPC), `fromShowroomUnitRow`, `fromShowroomSeatsRow`. `busy` atau `seats` yang `null` atau bukan array menjadi `[]`.
  - `showroomRowText(units: ShowroomUnit[], view: ShowroomView, now: Date): RowStatus`, untuk unit satu varian.
  - `showroomAreas(units: ShowroomUnit[], view: ShowroomView | null, now: Date): ShowroomArea[]`.
  - `showroomCategories(areas: ShowroomArea[]): { slug: string; name: string }[]`.
  - `seatLine(seats: ShowroomSeats, view: ShowroomView | null, now: Date): RowStatus | null`.
  - `nextShowroomChangeAt(units: ShowroomUnit[], seats: ShowroomSeats[], state: OpenState, now: Date): Date | null`.
  - `makeShowroomUnit(overrides)` dan `makeShowroomSeats(overrides)` di `testing.ts`.

**Algoritma** (desain §5.3 dan §5.3a; bagian yang tidak ditentukan tanda tangan):

```
keadaan satu unit pada [T0, T1) (T0 = view.from, T1 = view.to):
  servicing                                   → servis (perkiraan = serviceUntil kalau > now)
  in_use, atau overdueSession, dan !closed     → dipakai tanpa jam selesai
  lainnya (in_use/overdue saat closed ikut ini) → p = busy yang to > T0 dan from < T1, urut from
     ada p dengan from ≤ T0 < to → dipakai sampai E: E = p.to, lalu selama ada periode dengan from === E, E = periode itu.to
     selain itu                   → kosong sampai from pertama yang > T0 (dan < T1), atau sampai T1 (null)

status baris, diperiksa berurutan (S = "saat buka" kalau closed):
  1. ada unit kosong, dan unit kosong yang paling lama kosong punya batas (≠ null)
       → 'Tersedia[ saat buka] · dipesan mulai {jam batas itu}'                warn
  2. jumlah unit kosong sampai T1 ≥ 2 → 'Tersedia[ saat buka] · {n} unit'      ok
  3. ada unit kosong                   → 'Tersedia[ saat buka]'                  ok
  4. ada unit dipakai reservasi dengan E < T1
       → buka: 'Dipakai · kosong lagi {E paling awal}', tutup: 'Dipesan saat buka · kosong lagi {E}'  bad
  5. ada unit dipakai tanpa jam selesai → 'Dipakai'                                bad
  6. ada unit dipakai reservasi (semua E ≥ T1) → 'Penuh sampai tutup' / 'Penuh hari itu'            bad
  7. semua servis → 'Diservis · perkiraan selesai {P6}' dengan perkiraan paling awal yang > now, atau 'Diservis'   none

baris meja (view ≠ null):
  hitung(t) = jumlah seats dengan from ≤ t < to, ditambah overdueSessions kalau !closed
  n = min(hitung(T0), capacity); awalan 'Meja dipesan sekarang: ' / 'Meja dipesan saat buka: ' + `${n} dari ${capacity}`
  n < capacity → tone none, tanpa tambahan
  penuh → tone warn; t = 'to' paling awal di (T0, T1) dengan hitung(t) < capacity →
     ada t → ' · ada yang kosong {jam t}'; tidak ada t dan overdue ikut dihitung (> 0) → tanpa tambahan;
     selain itu → ' · penuh sampai tutup' / ' · penuh hari itu'

nextShowroomChangeAt: minimum dari waktu yang > now:
  tengah malam WIB berikutnya; open → closes; closed → opens; serviceUntil unit servis;
  hanya saat open: semua from/to di busy unit dan seats area yang ≤ closes.
```

`showroomAreas`:
- area urut `areaSort`, lalu nama;
- baris satu per varian, urut `categorySort`, merek, model, lalu nama varian (`localeCompare` `'id'`);
- `status` null kalau `view` null;
- area tanpa unit tidak ada.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// Tambahan showroom.test.ts. Buka: now = Senin 14.00, view = { from: 14.00, to: 21.00, closed: false }.
// Tutup: now = Senin 22.00, view = { from: Sel 10.00, to: Sel 21.00, closed: true }. p(a, b) = periode Senin a–b.
describe('showroomRowText saat buka', () => {
  it('counts two fully free units', () => { /* 2 unit tanpa busy → 'Tersedia · 2 unit' ok */ });
  it('shows one free unit', () => { /* 1 unit → 'Tersedia' ok */ });
  it('warns when the only free unit is booked later', () => { /* busy p(19.00,19.30) → 'Tersedia · dipesan mulai 19.00' warn */ });
  it('prefers the unit that stays free longest', () => {
    /* A p(15.00,15.30), B kosong → 'Tersedia'; A p(15.00,…), B p(19.00,…) → 'Tersedia · dipesan mulai 19.00' */
  });
  it('follows back-to-back periods', () => { /* p(13.45,14.15) + p(14.15,14.45) → 'Dipakai · kosong lagi 14.45' bad */ });
  it('treats a period starting at T0 as busy and one ending at T0 as free', () => {
    /* p(14.00,14.30) → 'Dipakai · kosong lagi 14.30'; p(13.30,14.00) → 'Tersedia' */
  });
  it('is full when periods chain to closing', () => { /* p(14.00,17.00)+p(17.00,21.00) → 'Penuh sampai tutup' bad */ });
  it('shows walk-ins and overdue sessions as in use without an end', () => {
    /* in_use → 'Dipakai'; available + overdueSession → 'Dipakai' */
  });
  it('gives the reserved unit\'s time when a walk-in is also in use', () => {
    /* in_use + unit p(13.30,15.00) → 'Dipakai · kosong lagi 15.00' */
  });
  it('counts a serviced unit as not free', () => { /* in_use + servicing → 'Dipakai' */ });
  it('describes service estimates', () => {
    /* semua servicing: serviceUntil Sel 12.00 → 'Diservis · perkiraan selesai Sel, 1 Des' none;
       Senin 17.00 → 'Diservis · perkiraan selesai 17.00'; dua unit → perkiraan paling awal;
       lewat (Senin 13.00) atau null → 'Diservis' */
  });
});
describe('showroomRowText saat tutup', () => {
  it('uses the next opening', () => {
    /* kosong → 'Tersedia saat buka'; dua → 'Tersedia saat buka · 2 unit';
       busy Sel 11.00 → 'Tersedia saat buka · dipesan mulai 11.00' */
  });
  it('frees walk-ins and overdue sessions for the next opening', () => {
    /* in_use → 'Tersedia saat buka'; overdueSession → 'Tersedia saat buka' */
  });
  it('reports booked and full days', () => {
    /* busy Sel 10.00–10.30 → 'Dipesan saat buka · kosong lagi 10.30'; Sel 10.00–21.00 → 'Penuh hari itu' */
  });
});
describe('showroomAreas', () => {
  it('groups variants by area in order', () => {
    /* dua area (areaSort 2 dan 1), tiga varian beda kategori/merek → urutan area dan baris sesuai aturan;
       dua unit varian sama → satu baris; name 'Merek Model · Varian' */
  });
  it('leaves rows without status when no day opens soon', () => { /* view null → status null */ });
  it('lists categories that have rows', () => { /* showroomCategories urut categorySort, tanpa duplikat */ });
});
describe('seatLine', () => {
  it('counts desks taken now', () => {
    /* capacity 3, 2 seats meliputi 14.00 → 'Meja dipesan sekarang: 2 dari 3' none; tanpa seats → '0 dari 3' */
  });
  it('tells when a desk frees up', () => {
    /* 3 seats, satu berakhir 14.30 → 'Meja dipesan sekarang: 3 dari 3 · ada yang kosong 14.30' warn;
       seat baru mulai 14.30 → berikutnya 15.00 */
  });
  it('is full until closing', () => { /* 3 seats sampai 21.00 → '… · penuh sampai tutup' warn */ });
  it('adds overdue sessions without promising a time', () => {
    /* overdue 1 + 2 seats sampai 21.00 → 'Meja dipesan sekarang: 3 dari 3' warn tanpa tambahan;
       overdue 2 + 3 seats → '3 dari 3' (dibatasi kapasitas) */
  });
  it('looks at the next opening while closed', () => {
    /* closed: overdue diabaikan; 1 seat Sel 10.00 → 'Meja dipesan saat buka: 1 dari 3';
       3 seats Sel 10.00–21.00 → '… · penuh hari itu' */
  });
  it('is hidden without a view', () => { /* view null → null */ });
});
describe('nextShowroomChangeAt', () => {
  it('waits for closing when nothing else changes', () => { /* buka Senin 14.00 → Senin 21.00 */ });
  it('wakes at the nearest period edge or service estimate', () => {
    /* busy p(15.00,15.30) → 15.00; busy p(13.30,14.30) → 14.30; seats berakhir 14.45 → 14.45;
       servicing sampai 16.00 → 16.00 (dengan busy lain lebih jauh); perkiraan lewat diabaikan */
  });
  it('waits for midnight or opening while closed', () => {
    /* tutup Senin 22.00, busy hari Selasa → Selasa 00.00 WIB (tengah malam lebih dulu dari 10.00) */
  });
  it('wakes at midnight when closed for a while', () => { /* closed_long → tengah malam berikutnya */ });
});
describe('rows', () => {
  it('maps showroom_units rows and tolerates empty busy', () => {
    /* busy null → []; busy [{from,to}] dipertahankan; kolom snake_case → camelCase */
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/shared exec vitest run src/reservation/showroom.test.ts`
Expected: FAIL. Tes Task 3 tetap lulus, tes baru gagal karena fungsinya belum ada.

- [ ] **Step 3: Implementasikan sesuai algoritma di atas**

- [ ] **Step 4: Tes lulus**

Run: `pnpm --filter @lantai-dua/shared test && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: logika bersama status unit, baris meja, dan jadwal muat ulang showroom"
```

---

### Task 5: Halaman `/showroom`

**Files:**
- Create: `apps/web/src/lib/showroom-data.ts`
- Modify: `apps/web/src/app/(public)/showroom/page.tsx`; Create: `apps/web/src/app/(public)/showroom/error.tsx`
- Create: `apps/web/src/components/showroom/{open-status,category-chips,unit-list,free-area-card,directions,floor-illustration,opening-hours,whatsapp-button}.tsx`
- Modify: `scripts/seed-users.ts` (pelanggan4, P10)
- Test: `apps/web/e2e/showroom.spec.ts`

**Interfaces:**
- Consumes:
  - Task 2: RPC dan kolom `directions`.
  - Task 3 dan Task 4: fungsi bersama.
  - `StatusLine`, `ButtonLink`, `ArrowUpRight`, `formatWhatsapp`, `whatsappLink`, dan `createServerSupabase`.
  - Helper e2e `createTestUnit`, `deleteTestUnits`, `setUnitStatus`, `reserveAs`, `clearReservations`, `openMinutesToday`, `startsAtOn`, `wibDateIn`, `variantLabelOf`.
- Produces:
  - `type StoreVisit = { address: string; whatsapp: string | null; mapsUrl: string | null; directions: string | null; week: OpeningWeek }`. `week` memuat libur 30 hari beserta alasannya.
  - `getStoreVisit = cache(async (): Promise<StoreVisit>)`, dipakai juga oleh beranda dan footer di Task 7.
  - `getShowroomUnits = cache(async (until: string): Promise<{ units: ShowroomUnit[]; seats: ShowroomSeats[]; freeAreas: string[]; freeCategories: { slug: string; name: string }[] }>)`. `freeCategories` adalah kategori aktif `try_mode = 'free'`, urut rak × 1000 + kategori.
  - Komponen `OpenStatus({ state, now })`, `UnitList({ areas, seats, view, now })`, `CategoryChips({ categories, selected })`, `FreeAreaCard({ names, categories })`, `Directions({ visit })`, `FloorIllustration()`, `OpeningHours({ week, today })`, dan `WhatsappButton({ whatsapp })`.
  - Halaman menyiapkan `nextChangeAt` dan `statusKey` untuk `ShowroomLive` di Task 6.

Alur halaman:
1. `await connection()`, lalu `now = new Date()`.
2. `visit = await getStoreVisit()`, `state = openState(visit.week, now)`, `view = showroomView(state, now)`.
3. `getShowroomUnits(view ? view.to.toISOString() : now.toISOString())`.
4. `areas = showroomAreas(…)`, lalu kategori dari `?kategori=`. Slug yang tidak dikenal menjadi Semua.
5. Render sesuai susunan desain §5.1.

Rinciannya:
- **Area.** Judul area adalah nama area. Saat `view.closed`, judul diberi keterangan `Status untuk ${openingWhenText(view.from, now)}`. Area yang bisa direservasi menampilkan `seatLine` di bawah judul.
- **Baris.**
  - Isinya: label kategori, tautan nama ke `/produk/<slug>?varian=<sku>`, dan `StatusLine`. `StatusLine` tidak ditampilkan kalau status null.
  - Kalau tidak ada area dengan unit, daftar diganti `Belum ada unit demo yang bisa dilihat.`
- **Bagian kosong.** WhatsApp, URL peta, atau petunjuk yang kosong membuat bagiannya disembunyikan. Libur khusus tidak tampil kalau tidak ada libur.
- Chip adalah `Link` dengan `scroll={false}` dan `aria-current="true"` pada chip aktif.
- Kartu area bebas disembunyikan saat satu kategori dipilih, juga kalau tidak ada area bebas.
- Tombol peta: `target="_blank" rel="noopener noreferrer"`.
- WhatsApp: `${whatsappLink(n)}?text=${encodeURIComponent(showroomWhatsappText())}`, dan nomornya juga ditulis `formatWhatsapp(n)`.
- Ilustrasi adalah SVG 16 : 9 dengan `role="img"`, `aria-label` sesuai Global Constraints, dan kelas garis bergaya `ProductIllustration`.
- Metadata: `title: 'Showroom'`, `description` dan `openGraph` satu kalimat tentang cek unit demo, jam buka, dan lokasi lantai dua.

- [ ] **Step 1: Tambahkan pelanggan4 dan jalankan seed akun**

Run: `pnpm db:seed-users`
Expected: laporan menyebut `pelanggan4@lantaidua.test` dibuat atau sudah ada.

- [ ] **Step 2: Tulis tes e2e yang gagal**

```ts
// showroom.spec.ts. Serial. SKU = 'L2-LOG-GPXS2-BLK', NAME = variantLabelOf(SKU), CUSTOMER = 'pelanggan4@lantaidua.test'.
// beforeAll: clearReservations([CUSTOMER]); createTestUnit('DM-S-001', SKU); createTestUnit('DM-S-002', SKU).
// afterAll: clearReservations([CUSTOMER]); deleteTestUnits(['DM-S-001','DM-S-002']).
// row(page) = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: NAME }) }).
// nextSlot(): slot 30 menit pertama dari jam buka yang ≥ sekarang + 60 menit (min_lead), atau null kalau slot + 30 menit lewat jam tutup.
test('shows open status, address, and units by variant to a guest', async ({ page }) => {
  /* goto('/showroom'): h1 'Showroom'; teks /^(Buka sekarang · tutup|Tutup)/; alamat seed; teks 'Lantai 2';
     row: link href `/produk/<slug>?varian=${SKU}`, status /^Tersedia( saat buka)? · 2 unit$/ */
});
test('shows the desk line in the reservable area', async ({ page }) => {
  /* region 'Meja Kontrol' memuat teks /^Meja dipesan (sekarang|saat buka): [0-3] dari 3/ */
});
test('reflects bookings, walk-ins, and service', async ({ page }) => {
  /* skip kalau toko tutup atau nextSlot() null.
     reserveAs(CUSTOMER, [SKU], S) → reload → 'Tersedia';
     setUnitStatus('DM-S-002','servicing', +3 jam) → reload → `Tersedia · dipesan mulai ${jam S}`;
     setUnitStatus('DM-S-001','in_use') → reload → 'Dipakai';
     setUnitStatus('DM-S-001','servicing') → reload → /^Diservis · perkiraan selesai /.
     Kembalikan kedua unit ke available di finally. */
});
test('filters by category through the URL', async ({ page }) => {
  /* klik chip 'Keyboard' → URL ?kategori=keyboard, chip aria-current, tidak ada baris mouse, kartu Meja Permukaan hilang;
     klik 'Semua' → URL /showroom, kartu kembali; goto('/showroom?kategori=tidak-ada') → baris mouse dan keyboard tampil */
});
test('offers the free-try area, directions, hours, and WhatsApp', async ({ page }) => {
  /* teks 'Meja Permukaan · coba bebas, tanpa reservasi'; link 'Mousepad kain' href '/katalog/mousepad?demo=1';
     region 'Cara ke sini': img dengan nama alt, teks directions seed, link 'Buka peta' href maps_url seed dan target _blank;
     region 'Jam buka (WIB)': 'Senin–Sabtu', '10.00–21.00', '(hari ini)';
     link 'Chat WhatsApp' href 'https://wa.me/6281200000000?text=Halo%20LANTAI%20DUA%2C%20mau%20tanya%20soal%20showroom.';
     link 'Lihat Jadwal Demo' href '/reservasi/baru' dan teks 'Biar pasti kebagian, reservasi dulu.' */
});
test('never shows unit or reservation codes (Review Focus 5)', async ({ page }) => {
  /* reservasi aktif CUSTOMER ada (dari tes sebelumnya, atau buat baru kalau nextSlot ada);
     page.content() tidak cocok /DM-[A-Z]-\d{3}/ dan tidak memuat kode reservasinya */
});
test('describes the next opening while the store is closed', async ({ page }) => {
  /* skip kalau openMinutesToday() buka sekarang. Teks /^Tutup/ dan judul area /^Status untuk / */
});
test('fits 360 px without horizontal scroll', async ({ page }) => { /* viewport 360, scrollWidth ≤ 360 */ });
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/web exec playwright test e2e/showroom.spec.ts`
Expected: FAIL, karena halaman masih "sedang disiapkan".

- [ ] **Step 4: Implementasikan loader, halaman, komponen, dan error boundary**

- [ ] **Step 5: Tes lulus**

Run: `pnpm --filter @lantai-dua/web exec playwright test e2e/showroom.spec.ts e2e/public.spec.ts && pnpm typecheck && pnpm check`
Expected: PASS. Tes navigasi Showroom di `public.spec.ts` tetap menemukan h1.

- [ ] **Step 6: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: halaman showroom dengan status unit per varian, lokasi, jam buka, dan WhatsApp"
```

---

### Task 6: Pembaruan langsung di halaman showroom

**Files:**
- Create: `apps/web/src/lib/refresh-gate.ts`; Test: `apps/web/src/lib/refresh-gate.test.ts`
- Create: `apps/web/src/components/showroom/showroom-live.tsx`
- Modify: `apps/web/src/app/(public)/showroom/page.tsx`
- Test: `apps/web/e2e/showroom.spec.ts`

**Interfaces:**
- Consumes:
  - Task 1: saluran `showroom`, privat, event `changed`;
  - Task 4: `nextShowroomChangeAt`;
  - Task 3: `SHOWROOM_LIVE_TEXT`;
  - `liveState`, `createBrowserSupabase`, `StatusLine`, `Button`.
- Produces:
  - `refreshGate(delayMs: number, run: () => void): { trigger(): void; cancel(): void }`. Pemicu pertama menjadwalkan `run` `delayMs` kemudian. Pemicu berikutnya sebelum `run` berjalan diabaikan.
  - `SIGNAL_REFRESH_MS = 1000`.
  - `ShowroomLive({ nextChangeAt, statusKey }: { nextChangeAt: string | null; statusKey: string })`.

Perilaku `ShowroomLive` (pola `LiveRefresh`, dengan perbedaan berikut):
- **Gabung ke saluran.** Sebelum membuat channel, keluarkan channel lama bertopik `realtime:showroom` dari `supabase.getChannels()` dengan `await supabase.removeChannel(…)`. Topik saluran broadcast harus tepat `showroom`, sedangkan Strict Mode memasang efek dua kali.
- **Kirim token.** `await supabase.realtime.setAuth(session?.access_token ?? null)` sebelum `subscribe`.
- **Sinyal masuk.** Sinyal `changed` → `gate.trigger()`, dengan `gate = refreshGate(SIGNAL_REFRESH_MS, () => router.refresh())`.
- **Muat ulang lain.**
  - Tersambung lagi setelah putus, atau tab kembali aktif → `router.refresh()`.
  - `nextChangeAt` → timer `max(0, nextChangeAt − now) + 1000`.
  - Tidak ada timer tengah malam terpisah. Tengah malam sudah termasuk `nextChangeAt`.
- **Pengumuman.** Wilayah `aria-live="polite"` berisi `Status unit diperbarui` saat `statusKey` berubah setelah render pertama. `statusKey` adalah gabungan teks status semua baris dan baris meja yang tampil.
- **Penanda.** `StatusLine` dengan `SHOWROOM_LIVE_TEXT` dan nada `{ live: 'ok', reconnecting: 'warn', offline: 'bad' }`. Tombol `Muat ulang` (`window.location.reload()`) saat `offline`.

- [ ] **Step 1: Tulis tes unit yang gagal**

```ts
// refresh-gate.test.ts (vi.useFakeTimers())
it('runs once for a burst of triggers', () => {
  /* trigger di 0, 500, 900 ms → run 0 kali di 999 ms, 1 kali di 1000 ms */
});
it('cannot be postponed by a steady stream of triggers (Review Focus 1)', () => {
  /* trigger setiap 200 ms selama 5000 ms → run ≥ 4 kali, dan run pertama tepat di 1000 ms */
});
it('runs again for a trigger after the previous run', () => { /* trigger 0 → run 1000; trigger 1100 → run 2100 */ });
it('cancels a pending run', () => { /* trigger, cancel, maju 2000 ms → run 0 kali */ });
```

- [ ] **Step 2: Tulis tes e2e yang gagal**

```ts
// showroom.spec.ts (lanjutan, serial)
test('updates a guest page without reloading when units and bookings change', async ({ page }) => {
  /* skip kalau toko tutup atau nextSlot() null. Siapkan: clearReservations([CUSTOMER]), kedua unit available.
     goto('/showroom'); teks 'Diperbarui otomatis'; page.evaluate(() => { window.__tetap = 1 }).
     setUnitStatus('DM-S-002','servicing', +3 jam) → row 'Tersedia' dalam 15 detik.
     reserveAs(CUSTOMER, [SKU], S) → row `Tersedia · dipesan mulai ${jam S}` dalam 15 detik.
     window.__tetap masih 1 (halaman tidak dimuat ulang). */
});
test('reloads by itself when a booking starts, even without realtime (review I1)', async ({ page }) => {
  /* skip kalau nextSlot() null. Reservasi CUSTOMER di S sudah ada dari tes sebelumnya.
     page.routeWebSocket(/\/realtime\/v1\/websocket/, ws => ws.close()); page.clock.install(); goto('/showroom');
     const reload = page.waitForRequest(r => pathname '/showroom' && header rsc === '1', { timeout: 15_000 });
     page.clock.fastForward(S − sekarang + 5 detik); await reload;
     lalu teks 'Terputus' dan tombol 'Muat ulang' tampil */
});
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/web exec vitest run src/lib/refresh-gate.test.ts && pnpm --filter @lantai-dua/web exec playwright test e2e/showroom.spec.ts`
Expected: FAIL. Modul `refresh-gate` belum ada, dan teks `Diperbarui otomatis` belum tampil.

- [ ] **Step 4: Implementasikan `refreshGate`, `ShowroomLive`, dan sambungkan di halaman**

`ShowroomLive` diletakkan tepat di atas tombol Lihat Jadwal Demo. `nextChangeAt` diisi dari `nextShowroomChangeAt(units, seats, state, now)?.toISOString() ?? null`.

- [ ] **Step 5: Tes lulus**

Run: `pnpm --filter @lantai-dua/web test && pnpm --filter @lantai-dua/web exec playwright test e2e/showroom.spec.ts && pnpm typecheck && pnpm check`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: pembaruan langsung halaman showroom dari sinyal database dan jadwal waktu"
```

---

### Task 7: Kunjungi showroom di beranda dan info toko di footer

**Files:**
- Create: `apps/web/src/components/home/visit-showroom.tsx`
- Modify: `apps/web/src/app/(public)/page.tsx`, `apps/web/src/components/site-footer.tsx`
- Test: `apps/web/e2e/home.spec.ts`

**Interfaces:**
- Consumes:
  - Task 5: `getStoreVisit`, `FloorIllustration`, `OpenStatus`;
  - Task 3: `openState`, `todayHoursText`, `hoursSummary`;
  - `formatWhatsapp`, `whatsappLink`, `ButtonLink`.
- Produces:
  - `VisitShowroom({ visit, nowIso }: { visit: StoreVisit; nowIso: string })`: section `aria-labelledby` dengan h2 `Kunjungi showroom`, ditambahkan setelah `RackDoors`.
  - `SiteFooter()` menjadi komponen server async.

Isi `VisitShowroom` (desain §5.10):
- ilustrasi;
- status buka (`OpenStatus`), lalu `todayHoursText`;
- alamat dengan tanda `↗ Lantai 2`;
- `ButtonLink variant="demo"` `Lihat Jadwal Demo` → `/reservasi/baru`;
- tautan `Cek unit demo sekarang` → `/showroom`.

Beranda tidak berlangganan realtime.

Footer (desain §5.11, P11):
- isi yang sudah ada;
- alamat;
- `Buka peta` (kalau ada `mapsUrl`, tab baru);
- nomor WhatsApp `formatWhatsapp`, ditautkan ke `whatsappLink`;
- `hoursSummary`.

`getStoreVisit` dibungkus `try/catch`. Kalau galat, `console.error` lalu footer tampil tanpa info toko.

- [ ] **Step 1: Tulis tes e2e yang gagal**

```ts
// home.spec.ts
test('invites visitors to the showroom', async ({ page }) => {
  /* goto('/'): region 'Kunjungi showroom' memuat teks /^(Buka sekarang · tutup|Tutup)/, /^Hari ini /,
     alamat seed; link 'Cek unit demo sekarang' href '/showroom'; link /Lihat Jadwal Demo/ href '/reservasi/baru' */
});
test('puts store contact and hours in the footer', async ({ page }) => {
  /* goto('/katalog'): contentinfo memuat alamat seed; link 'Buka peta' href maps_url seed;
     link '0812-0000-0000' href 'https://wa.me/6281200000000'; teks 'Senin–Sabtu 10.00–21.00 · Minggu 12.00–20.00';
     link 'Kebijakan privasi' tetap ada */
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/web exec playwright test e2e/home.spec.ts`
Expected: FAIL, karena region `Kunjungi showroom` belum ada.

- [ ] **Step 3: Implementasikan**

Di `showroom.spec.ts`, tautan `Buka peta` dan alamat sekarang muncul dua kali (halaman dan footer). Batasi pencarian tes Task 5 ke `page.getByRole('main')` kalau tes itu menjadi ambigu.

- [ ] **Step 4: Verifikasi penuh**

Run: `pnpm test && pnpm typecheck && pnpm check && pnpm test:rls && pnpm e2e`
Expected: PASS semua.
- Tes yang gagal karena mesin berat, misalnya login lebih dari 15 detik, dijalankan ulang sendiri dan dilaporkan apa adanya, seperti di 1C-3.
- Tes yang di-skip karena toko tutup disebut di laporan.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: ajakan kunjungi showroom di beranda dan info toko di footer"
```

---

## Cakupan desain

| Desain | Task |
|---|---|
| §5.1 susunan, metadata | 5 |
| §5.2 status buka | 3 (logika), 5 (tampil), 7 (beranda) |
| §5.3 daftar unit, waktu pandang, status baris | 2 (data), 4 (logika), 5 (tampil) |
| §5.3a baris meja | 2 (`showroom_seats`), 4, 5 |
| §5.4 filter kategori | 4 (`showroomCategories`), 5 |
| §5.5 area coba bebas | 5 (P12) |
| §5.6 pembaruan langsung | 1 (sinyal), 4 (`nextShowroomChangeAt`), 6 |
| §5.7 cara ke sini | 2 (kolom, seed), 5 |
| §5.8 jam buka, libur | 3, 5 |
| §5.9 WhatsApp | 3 (teks), 5 |
| §5.10 beranda L5 | 7 |
| §5.11 footer L6 | 7 (P11) |
| §5.12 kosong dan galat | 5 (P8), 6 (penanda), 7 (footer) |
| §6.1 `store_settings` | 2 |
| §6.2, §6.2a fungsi publik | 2 (P2) |
| §6.3, §6.4 sinyal dan saluran privat | 1 |
| §7 logika bersama | 3, 4 (P3, P4) |
| §8 web | 5, 6, 7 |
| §9 tampilan, `aria-live` | 5, 6 (P9) |
| §10 pengujian | 1, 2 (DB); 3, 4, 6 (unit); 5, 6, 7 (e2e) |
| §11 risiko dan cadangan | 1 (Step 4) |
