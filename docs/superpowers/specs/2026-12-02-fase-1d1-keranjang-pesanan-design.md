# Fase 1D-1 — Keranjang, Pesanan, dan Wishlist (Sisi Pelanggan): Desain

| | |
|---|---|
| Tanggal | 2 Desember 2026 |
| Status | Disetujui pemilik produk, 2 Desember 2026 |
| Bagian dari | Fase 1 (Web MVP). Fase 1D dipecah tiga: 1D-1 (keranjang, checkout, pesanan, dan wishlist di sisi pelanggan, dokumen ini), 1D-2 (antrean pesanan, serah terima, dan kedaluwarsa di sisi operator), 1D-3 (stok dan penjualan langsung). |
| Dasar | [PRD](../../PRD.md) §6.2, §9.7 (C1–C10), §9.9 (U1, U3, U5), §9.12, §10.2, §11, §11.1 · [Desain 1A](2026-11-25-fase-1a-katalog-design.md) (status stok, wishlist dijanjikan ke 1D) · [Desain 1C-1](2026-11-27-fase-1c1-reservasi-design.md) (pola tamu → masuk, kode, QR, email ditunda) · [Design system](../../../design-system/lantai-dua/MASTER.md) |

> Tanda **[Usulan]** = keputusan penyusun, bukan pilihan langsung pemilik produk. Pemilik produk menyetujui seluruh dokumen ini, termasuk usulan-usulannya, pada 2 Desember 2026. Yang tidak bertanda sudah diputuskan pemilik produk (termasuk lewat ringkasan yang disetujui tanpa koreksi), atau sudah ada di PRD.

## 1. Maksud

Pelanggan yang sudah mencoba barang di lantai dua, atau yakin dari katalog, bisa memesan lalu mengambil dan membayar di toko. Pesanan mengunci stok saat dibuat, jadi barangnya pasti ada waktu diambil.

Contohnya: Nadia membuka Keychron K8 Pro · Brown, menekan **Tambah ke keranjang**, lalu **Checkout**. Nama dan WhatsApp-nya sudah terisi dari profil. Ia menekan **Buat pesanan** dan langsung melihat kode `L2-K7Q4M9TX` beserta QR, statusnya **Menunggu disiapkan**, dan keterangan "Bayar di toko saat mengambil: tunai, QRIS, atau debit." Stok K8 Pro · Brown di katalog berkurang satu. Sebelum operator mulai menyiapkan, Nadia masih bisa membatalkan pesanan itu, dan stoknya kembali.

## 2. Tujuan, non-tujuan, anti-tujuan

**Tujuan**
- Keranjang tersimpan di database per akun pelanggan (C1), dengan jumlah per varian 1–3 (C2).
- Checkout ambil dan bayar di toko (C3), dengan stok dikunci dan harga dikunci dalam satu transaksi (C4, C5).
- Kode pesanan dan QR (C6), dan status pesanan mengikuti alur C7.
- **Pesanan saya** (U3): daftar aktif dan riwayat, linimasa status, QR, dan batal selama belum mulai disiapkan. Pesanan aktif tampil di Ringkasan (U1).
- **Wishlist** (U5).
- Paling banyak 2 pesanan aktif per akun, dan paling banyak 5 unit per pesanan (semua varian dijumlah).

**Non-tujuan (dikerjakan di bagian lain, atau tidak dikerjakan)**
- Antrean pesanan dan perubahan status di sisi operator, serah terima, metode bayar, dan kedaluwarsa otomatis 2×24 jam. Semuanya 1D-2. Kolom datanya sudah disiapkan di 1D-1.
- Ubah stok oleh staf, riwayat stok di layar staf, peringatan stok menipis, dan penjualan langsung (1D-3).
- Email pesanan siap diambil dan hampir kedaluwarsa (C9, §9.12). Pengirimannya butuh SMTP yang dipasang saat deploy, sama seperti 1C. Di 1D-1 statusnya tampil di halaman detail pesanan.
- Pembayaran online. Tidak ada di versi ini (C3).
- "Kabari saya" saat stok kembali (D9, Fase 2).
- Keranjang untuk tamu yang belum masuk.

**Anti-tujuan**
- Stok menjadi negatif, atau dua pelanggan sama-sama berhasil memesan unit terakhir.
- Pelanggan membayar harga yang berbeda dari yang ia lihat saat menekan Buat pesanan.
- Satu akun mengunci banyak stok sekaligus.
- Menekan tautan atau membuka halaman menambah barang ke keranjang tanpa disengaja (misalnya karena prefetch tautan).
- Pelanggan bisa melihat keranjang atau pesanan akun lain, atau mengubah status pesanan selain membatalkan miliknya sendiri.

## 3. Batasan

- Semua Global Constraints fase sebelumnya tetap berlaku. Di antaranya: Bahasa Indonesia, RLS di semua tabel, secret key tidak pernah dipakai di web, target sentuh 44 px, tanpa scroll horizontal dari 360 px, dan menghormati mode kurangi gerakan.
- Waktu mengikuti WIB.
- Semua aturan pesanan dan stok dijaga database (PRD §11.1). Web hanya memanggil fungsi.
- Logika tampilan (status keranjang, label status pesanan, teks galat) ditulis di `packages/shared`, supaya bisa dipakai lagi oleh aplikasi Expo.
- `stock_qty` di `product_variants` tetap berarti **stok yang bisa dibeli**. Katalog, detail produk, dan Bandingkan tidak berubah.
- Foto resmi merek tidak dipakai (1A).

## 4. Pendekatan yang dipertimbangkan

**Pembagian Fase 1D** (diusulkan penyusun, tidak dikoreksi pemilik, 2 Desember 2026): 1D-1 sisi pelanggan, 1D-2 sisi operator, 1D-3 stok dan penjualan langsung, dikerjakan berurutan.

**Tamu yang menekan Tambah ke keranjang** (dipilih pemilik produk, 2 Desember 2026)

| Pilihan | Keterangan |
|---|---|
| **Masuk dulu, barang terbawa (dipilih)** | Tamu diarahkan ke Masuk atau Daftar. Setelah masuk, barangnya otomatis masuk keranjang lewat URL, sama dengan alur reservasi 1C-1. Tidak ada data di browser. |
| Keranjang tamu di browser | Tamu mengumpulkan barang tanpa akun, lalu isinya digabung saat masuk. Lebih nyaman untuk yang melihat-lihat, tetapi ada logika penggabungan dan pengecekan stok di dua tempat. |

**Batas pesanan aktif** (dipilih pemilik produk, 2 Desember 2026)

| Pilihan | Keterangan |
|---|---|
| **Paling banyak 2 pesanan aktif per akun (dipilih)** | Disimpan di `store_settings.max_active_orders`, bisa diubah pemilik di 1E. Mencegah satu akun mengunci stok. |
| Tanpa batas | Operator membatalkan pesanan yang mencurigakan. Stok bisa tertahan sampai operator sadar. |

**Batas unit per pesanan** (dipilih pemilik produk, 2 Desember 2026, dari pemeriksaan pembaca)

| Pilihan | Keterangan |
|---|---|
| **Paling banyak 5 unit per pesanan (dipilih)** | Semua varian dijumlah. Disimpan di `store_settings.max_units_per_order`, bisa diubah di 1E. Belanja wajar (mouse, keyboard, pad, headset) muat. Satu akun paling banyak memegang 10 unit. |
| Tanpa batas tambahan | Hanya batas 3 per varian dan 2 pesanan aktif. Satu pesanan bisa mengambil hampir seluruh stok katalog. |

**Cara mengunci stok** (dipilih pemilik produk, 2 Desember 2026)

| Pilihan | Keterangan |
|---|---|
| **Kurangi stok saat checkout (dipilih)** | Fungsi `checkout` mengunci baris varian, mengurangi `stock_qty`, dan mencatat riwayat stok. Batal atau kedaluwarsa mengembalikan stok. Katalog tidak berubah. Stok fisik = `stock_qty` + barang di pesanan aktif, yang ditampilkan di layar stok 1D-3. |
| Stok fisik + tahanan pesanan | Stok yang bisa dibeli dihitung dari stok fisik dikurangi pesanan aktif. Semua tampilan stok harus menghitung ulang. |

Ditolak: logika stok di Server Action dengan secret key (melanggar aturan proyek), dan pengecekan stok di browser (kalah balapan saat dua orang membeli unit terakhir).

## 5. Perilaku

### 5.1 Tambah ke keranjang

- Di detail produk, untuk varian dengan stok > 0:
  - **Pelanggan masuk:** tombol **Tambah ke keranjang** memanggil Server Action, lalu menampilkan "Masuk keranjang" dengan tautan **Lihat keranjang**. Tanpa pindah halaman.
  - **Tamu:** tombolnya tautan ke `/masuk?next=/keranjang?tambah=<sku>`.
  - **Staf:** tombol tidak tampil, diganti catatan kecil "Keranjang hanya untuk akun pelanggan." **[Usulan]**
- Varian dengan stok 0 tetap menampilkan tombol nonaktif (perilaku 1A).
- Menambah varian yang sudah ada di keranjang menaikkan jumlahnya satu, paling banyak 3 dan paling banyak sebesar stok. Kalau sudah di batas, tampil "Jumlah maksimal untuk varian ini sudah di keranjang." **[Usulan]**
- Keranjang paling banyak berisi 5 unit (batas satu pesanan). Kalau sudah 5, menambah apa pun ditolak dengan "Satu pesanan paling banyak 5 unit."
- **`/keranjang?tambah=<sku>`** setelah masuk: komponen klien memanggil aksi tambah **sekali** setelah halaman terpasang, lalu mengganti URL menjadi `/keranjang` (`router.replace`). Halaman server tidak pernah menambah barang saat dirender, jadi prefetch tautan tidak bisa mengubah keranjang. SKU yang tidak dikenal atau tidak dijual menampilkan pesan, tanpa galat. **[Usulan]**

### 5.2 Halaman `/keranjang`

- Wajib masuk sebagai pelanggan. Tamu diarahkan ke Masuk dengan `next` yang membawa parameter `tambah`. Staf melihat "Keranjang hanya untuk akun pelanggan."
- Satu baris per varian: ilustrasi atau foto produk (pola 1A), merek + model + varian (tautan ke detail produk), harga satuan terbaru, pengatur jumlah 1–3 (paling banyak sebesar stok), subtotal, tombol **Hapus**, dan status baris.
- **Status baris** (dihitung dari data terbaru setiap halaman dimuat):

  | Keadaan | Teks | Nada |
  |---|---|---|
  | Stok ≥ jumlah | **Stok cukup** | ok |
  | 0 < stok < jumlah | **Stok tinggal 2. Kurangi jumlahnya.** | warn |
  | Stok 0 | **Stok habis. Hapus dari keranjang.** | bad |
  | Varian atau produk nonaktif, tidak dijual, atau kategorinya nonaktif | **Tidak dijual lagi. Hapus dari keranjang.** | bad |

- Ringkasan: jumlah barang ("3 dari 5 unit"), total (Rupiah, format katalog), metode "Ambil dan bayar di toko", dan tombol **Lanjut ke checkout**. Pengatur jumlah tidak bisa menaikkan total di atas 5 unit.
- **Lanjut ke checkout** nonaktif, dengan alasan tertulis di dekatnya, kalau keranjang kosong, ada baris yang bermasalah, atau pelanggan sudah punya 2 pesanan aktif ("Lu sudah punya 2 pesanan aktif. Selesaikan atau batalkan salah satunya dulu." dengan tautan ke Pesanan saya).
- Keranjang kosong: "Keranjang masih kosong." dengan tautan ke Katalog.

### 5.3 Checkout `/checkout`

- Wajib masuk sebagai pelanggan. Kalau keranjang kosong atau ada masalah, halaman mengarahkan kembali ke `/keranjang`.
- Ringkasan barang (nama, jumlah, harga satuan, subtotal) dan total.
- **Nomor WhatsApp profil (PRD A4).** Profil wajib punya nomor WhatsApp sebelum pesanan pertama, sama dengan reservasi 1C-1. Kalau profil belum punya, formulir menampilkan kolom **Nomor WhatsApp lu** yang disimpan ke profil saat pesanan dibuat, persis seperti formulir reservasi. Nomor pengambil tidak pernah ditulis ke profil, karena pengambilnya bisa orang lain.
- Formulir pengambil:
  - **Nama pengambil**, terisi dari nama profil, 1–80 karakter;
  - **Nomor WhatsApp pengambil**, terisi dari nomor profil (atau dari kolom di atas), dinormalkan dengan `normalizeWhatsapp`;
  - **Catatan (opsional)**, paling banyak 200 karakter **[Usulan]**.
- Keterangan: "Ambil dan bayar di toko. Tunai, QRIS, atau debit." Alamat toko dan jam buka hari ini.
- **Buat pesanan** mengirim total yang terlihat. Kalau harga berubah sejak halaman dibuka, fungsi menolak dengan `price_changed`, halaman dimuat ulang, dan tampil "Harga ada yang berubah. Cek lagi totalnya sebelum memesan." **[Usulan]**
- Galat lain dipetakan ke teks yang jelas (§7). Untuk `stock_short`, pelanggan diarahkan kembali ke keranjang, dan baris yang bermasalah sudah ditandai.
- Berhasil: pindah ke `/akun/pesanan/<kode>` dengan pemberitahuan "Pesanan dibuat."

### 5.4 Pesanan saya

- Menu akun bertambah **Pesanan** (antara Reservasi dan Wishlist).
- **`/akun/pesanan`:** pesanan aktif (Menunggu disiapkan, Sedang disiapkan, Siap diambil) di atas, riwayat di bawah, terbaru dulu. Tiap kartu berisi kode, tanggal, ringkasan barang, total, dan status.
- **`/akun/pesanan/[kode]`:**
  - kode dan QR (isinya kode saja, pola 1C-1);
  - linimasa status: Menunggu disiapkan → Sedang disiapkan → Siap diambil → Selesai, dengan waktu tiap langkah yang sudah terjadi. Untuk pesanan Dibatalkan atau Kedaluwarsa, linimasa berhenti dengan keterangan itu, dan alasan batal staf (1D-2) kalau ada;
  - barang, harga terkunci, dan total;
  - nama dan WhatsApp pengambil, catatan;
  - "Bayar di toko saat mengambil. Tunai, QRIS, atau debit." Alamat toko dan jam buka;
  - **Batalkan pesanan** (dengan dialog konfirmasi) hanya selama Menunggu disiapkan.
- Kode milik akun lain, atau kode yang tidak ada, menampilkan halaman tidak ditemukan yang sama. Halaman ini tidak membedakan keduanya.
- **Ringkasan (`/akun`):** bagian **Pesanan aktif** menampilkan sampai 2 pesanan aktif dengan kode, status, dan tautan ke detailnya, di samping Reservasi terdekat.
- Status pesanan di halaman pelanggan diperbarui saat halaman dimuat atau tab kembali aktif. Pembaruan realtime untuk pelanggan tidak termasuk 1D-1 **[Usulan]**.

### 5.5 Wishlist

- Disimpan **per produk**.
- Di detail produk, **Simpan ke wishlist** menjadi tombol simpan/hapus (`aria-pressed`) untuk pelanggan masuk ("Simpan ke wishlist" / "Tersimpan di wishlist"). Untuk tamu, tombol itu tautan ke `/masuk?next=/produk/<slug>` **[Usulan]**. Untuk staf, tidak tampil.
- **`/akun/wishlist`:** kartu produk yang sama dengan katalog (status stok dan demo dalam kata-kata), urut terbaru disimpan, masing-masing dengan tombol **Hapus**. Produk yang sudah tidak tampil di katalog tidak ditampilkan **[Usulan]**. Kosong: "Wishlist masih kosong." dengan tautan ke Katalog.

### 5.6 Header

- Tautan **Keranjang** selalu tampil di header publik. Untuk pelanggan masuk, ditambah jumlah barang di keranjang (jumlah semua unit, misalnya "Keranjang (3)"), dengan label aksesibel "Keranjang, 3 barang" **[Usulan]**.

### 5.7 Keadaan galat dan kosong

- Gagal memuat data di server: error boundary segmen dengan pesan dan tombol coba lagi (pola `retry` Next 16).
- Aksi gagal karena jaringan: pesan di dekat tombol, keranjang tidak berubah.

## 6. Data dan database

### 6.1 Tabel

- **`store_settings.max_active_orders int not null default 2 check (> 0)`** dan **`store_settings.max_units_per_order int not null default 5 check (> 0)`**. `pickup_hours` (48) sudah ada dan dipakai 1D-2.
- **`cart_items`**: `customer_id uuid references auth.users on delete cascade`, `variant_id uuid references product_variants on delete cascade`, `qty int check (qty between 1 and 3)`, `created_at`, `updated_at`, primary key (`customer_id`, `variant_id`). RLS: pelanggan aktif membaca miliknya sendiri. Tulis hanya lewat fungsi.
- **`orders`**:
  - `id`, `code text unique` (`^L2-[2-9A-HJKMNP-Z]{8}$`), `customer_id` (boleh kosong, `on delete set null`, supaya riwayat dianonimkan saat akun dihapus, PRD A5);
  - `status order_status` (`pending`, `preparing`, `ready`, `completed`, `cancelled`, `expired`);
  - `pickup_name`, `pickup_whatsapp` (format `62…` seperti profil), `note`, `total_idr int check (>= 0)`;
  - `created_at`, `updated_at`, dan waktu tiap status: `preparing_at`, `ready_at`, `completed_at`, `cancelled_at`, `expired_at`;
  - disiapkan untuk 1D-2, kosong di 1D-1: `pickup_deadline`, `payment_method` (`cash`, `qris`, `debit`), `cancel_reason`, `cancelled_by` (`customer`, `staff`).
  - RLS: pelanggan membaca miliknya, staf aktif membaca semua (dipakai 1D-2). Tidak ada policy tulis.
- **`order_items`**: `order_id` (cascade), `variant_id` (restrict), `qty int check (between 1 and 3)`, `unit_price_idr int`, `item_name text` (salinan "Merek Model · Varian" saat dipesan, supaya riwayat tetap terbaca kalau produk diubah) **[Usulan]**, unique (`order_id`, `variant_id`). RLS mengikuti pesanannya.
- **`stock_movements`**: `id`, `variant_id`, `delta int check (delta <> 0)`, `reason stock_reason` (di 1D-1: `order`, `order_cancelled`. Ditambah di 1D-2/1D-3: `order_expired`, `restock`, `opname`, `damaged`, `sold_in_store`), `actor uuid` (null untuk job), `order_id` (nullable), `note`, `created_at`. RLS: staf membaca, tidak ada policy tulis.
- **`wishlist_items`**: `customer_id`, `product_id` (cascade), `created_at`, primary key (`customer_id`, `product_id`). RLS: pelanggan membaca, menambah, dan menghapus miliknya sendiri.
- Setiap perubahan `stock_qty` tetap tercatat juga di `audit_logs` lewat trigger 1A yang sudah ada.

### 6.2 Fungsi

Semua `security definer`, `search_path = ''`, hanya untuk pelanggan aktif (`not_customer` untuk lainnya), execute untuk `authenticated` saja.

- **`cart_add(p_variant_id uuid) returns int`**: menambah satu, atau mengisi 1 untuk varian baru, paling banyak `min(3, stock_qty)`. Mengembalikan jumlah baru. Galat: `not_sellable`, `out_of_stock`, `qty_limit`, dan `order_units_limit` kalau total keranjang sudah `max_units_per_order`.
- **`cart_set_qty(p_variant_id uuid, p_qty int) returns void`**: 0 menghapus baris. Selain itu 1–3. Menaikkan di atas stok ditolak `out_of_stock`, dan di atas total `max_units_per_order` ditolak `order_units_limit`. Menurunkan selalu boleh.
- **`cart_lines()`**: baris keranjang milik sendiri beserta nama, harga, stok, dan status jual varian. Dibuat sebagai fungsi karena RLS katalog menyembunyikan varian dan produk nonaktif, padahal keranjang harus tetap bisa menandai barang "Tidak dijual lagi".
- **`checkout(p_pickup_name text, p_pickup_whatsapp text, p_note text, p_expected_total int, p_profile_whatsapp text default null) returns text`**, dalam satu transaksi:
  1. validasi masukan (`invalid_name`, `invalid_whatsapp`, `note_too_long`). Kalau profil belum punya nomor WhatsApp, `p_profile_whatsapp` wajib diisi dan disimpan ke profil. Kalau tidak diisi, galat `whatsapp_required` (pola `create_reservation`);
  2. kunci baris pelanggan untuk menghitung pesanan aktif. Kalau `>= max_active_orders`, galat `order_limit`;
  3. baca keranjang. Kalau kosong, galat `cart_empty`. Kalau totalnya di atas `max_units_per_order` (misalnya batasnya diturunkan pemilik setelah barang masuk keranjang), galat `order_units_limit`;
  4. kunci baris varian dengan `for update`, urut `id`, supaya dua checkout tidak saling menunggu (deadlock);
  5. periksa setiap varian masih dijual (`not_sellable`) dan stoknya cukup. Kalau ada yang kurang, galat `stock_short`, dengan detail berisi id varian yang bermasalah;
  6. hitung total dari harga sekarang. Kalau berbeda dari `p_expected_total`, galat `price_changed`;
  7. kurangi `stock_qty`, tulis `stock_movements` (−qty, `order`), buat pesanan `pending` dan barangnya dengan harga dan nama terkunci, kosongkan keranjang, lalu kembalikan kodenya.
- **`cancel_order(p_code text) returns void`**: pesanan milik sendiri dan masih `pending` menjadi `cancelled`, dengan `cancelled_by = 'customer'` dan `cancelled_at`. Stok dikembalikan (+qty, `order_cancelled`). Galat lain: `not_found`, `not_cancellable`. Baris pesanan dikunci dulu, supaya batal dan "mulai disiapkan" (1D-2) tidak bisa sama-sama berhasil.
- **`new_order_code()`**: pola `new_reservation_code` dengan awalan `L2-`.
- **Transisi status di database:** trigger `orders` menolak perubahan status yang tidak sah, mengisi waktu status, dan menolak perubahan harga atau barang setelah dibuat. Di 1D-1 versinya ketat **[Usulan]**:

  | Dari | Ke |
  |---|---|
  | `pending` | `preparing`, `cancelled` (pelanggan atau staf) |
  | `preparing` | `ready`, `cancelled` (staf) |
  | `ready` | `completed`, `cancelled` (staf), `expired` |
  | `completed`, `cancelled`, `expired` | tidak ada |

  Langkah lompat (misalnya `pending → completed` untuk pembeli yang langsung datang), langkah mundur untuk salah tekan, dan pemulihan pesanan kedaluwarsa diputuskan di desain 1D-2. Kalau perlu, 1D-2 melonggarkan trigger ini dengan `create or replace`.
- **Constraint:** `product_variants.stock_qty >= 0` sudah ada, jadi stok negatif tetap ditolak walaupun ada jalur yang terlewat.

### 6.3 Realtime

Tidak ada langganan baru di 1D-1. Pesanan baru di layar operator menjadi bagian 1D-2.

## 7. Logika bersama (`packages/shared`)

Modul baru `packages/shared/src/order/`, diekspor sebagai `@lantai-dua/shared/order`:
- `ORDER_CODE`, `isOrderCode`;
- `MAX_QTY_PER_VARIANT = 3`, `PICKUP_NOTE_MAX = 200`;
- `orderStatusLabel(status)` (Menunggu disiapkan, Sedang disiapkan, Siap diambil, Selesai, Dibatalkan, Kedaluwarsa), `isActiveOrder`, `canCancelOrder`;
- `cartLineState(line)` → keadaan dan teks §5.2, `cartBlockers(lines, settings, activeOrders)` → alasan checkout ditahan (kosong, baris bermasalah, batas pesanan aktif, batas unit per pesanan);
- `orderTimeline(order)` → langkah linimasa dengan waktu;
- `cartErrorText(code)`, `checkoutErrorText(code)`, `cancelOrderErrorText(code)`;
- tipe dan pemeta baris (`CartLine`, `OrderView`, `OrderItemView`).

## 8. Web

- `apps/web/src/lib/order-data.ts`: keranjang (dengan varian, produk, harga, stok, dan status jual), jumlah barang keranjang untuk header, daftar dan detail pesanan, wishlist. Dibungkus `cache()` per permintaan.
- Server Action: `app/keranjang/actions.ts` (tambah, ubah jumlah, hapus, checkout), `app/akun/pesanan/actions.ts` (batal), `app/akun/wishlist/actions.ts` (simpan, hapus). Semua memanggil fungsi database dengan sesi pengguna, lalu `refresh()` atau `redirect`.
- Halaman: `(public)/keranjang/page.tsx` (menggantikan halaman "sedang disiapkan"), `(public)/checkout/page.tsx`, `akun/pesanan/page.tsx`, `akun/pesanan/[kode]/page.tsx` (+ `not-found.tsx`), `akun/wishlist/page.tsx` (menggantikan halaman sementara), dan bagian Pesanan aktif di `akun/page.tsx`.
- Komponen di `components/cart/` dan `components/order/`. QR memakai ulang `ReservationQr`, digeneralisasi menjadi `CodeQr` **[Usulan]**.
- `product-view.tsx`: tombol keranjang dan wishlist sesuai peran pengunjung.

## 9. Tampilan

- Mengikuti design system: petrol untuk aksi belanja (Tambah ke keranjang, Checkout, Buat pesanan), tembaga hanya untuk demo.
- Status memakai `StatusLine` (titik, ikon, dan teks). Warna tidak pernah jadi satu-satunya pembeda.
- Harga dalam format Rupiah yang sama dengan katalog.
- Tanpa scroll horizontal dari 360 px. Pengatur jumlah dan tombol Hapus punya target sentuh 44 px.

## 10. Pengujian

**Unit (Vitest, `packages/shared`)**
- `cartLineState` untuk keempat keadaan, `cartBlockers` (kosong, ada masalah, batas pesanan aktif), label dan linimasa status, `isOrderCode`, teks galat.

**Database (`packages/db-tests`)**
- Checkout: stok berkurang, riwayat stok tercatat, harga dan nama terkunci, keranjang kosong, kode sesuai pola.
- Dua pelanggan checkout unit terakhir bersamaan: tepat satu berhasil, yang lain `stock_short`, dan stok tidak pernah negatif.
- Batas 2 pesanan aktif (`order_limit`), dan pesanan batal tidak dihitung.
- Batas 5 unit per pesanan: `cart_add` dan `cart_set_qty` menolak unit keenam (`order_units_limit`), dan `checkout` menolak keranjang di atas batas setelah batasnya diturunkan.
- `price_changed` saat harga berubah, `not_sellable` untuk varian nonaktif, `cart_empty`.
- Harga varian diubah setelah pesanan dibuat: total dan harga barang di pesanan tidak berubah.
- Batal: hanya `pending` dan hanya milik sendiri. Stok kembali. Batal bersamaan dengan perubahan status staf: tepat satu berhasil.
- Trigger transisi: perubahan status yang tidak sah ditolak, juga lewat admin.
- Keranjang: jumlah 1–3, tidak melebihi stok saat menambah, `not_sellable`.
- RLS: pelanggan tidak bisa membaca keranjang, pesanan, atau wishlist akun lain. Tamu tidak bisa membaca apa pun. Tidak ada yang bisa menulis langsung ke `orders`, `order_items`, `cart_items`, atau `stock_movements`. Staf bisa membaca pesanan.

**E2E (Playwright)**
- Tamu menekan Tambah ke keranjang → masuk → barang ada di keranjang, dan URL kembali menjadi `/keranjang`.
- Pelanggan menambah dari detail produk tanpa pindah halaman. Jumlah di header bertambah.
- Ubah jumlah, hapus, dan baris "Stok habis" setelah stok varian diubah lewat admin.
- Checkout → halaman pesanan dengan kode, QR, dan status Menunggu disiapkan. Stok di detail produk berkurang.
- Batal → status Dibatalkan, stok kembali.
- Batas 2 pesanan aktif: tombol checkout nonaktif dengan alasannya.
- Wishlist: simpan, tampil di halaman Wishlist, hapus.
- Ringkasan akun menampilkan pesanan aktif. 360 px tanpa scroll horizontal.
- Tes memakai akun dan varian tes sendiri, lalu mengembalikan stok yang diubahnya, karena tes katalog dan produk berjalan paralel dan bergantung pada stok data contoh.

## 11. Risiko

- **Stok dan tes paralel.** Checkout benar-benar mengurangi stok data contoh di database dev. Tes harus memakai varian sendiri dan mengembalikan stok, supaya tes katalog tidak ikut berubah.
- **Pesanan menunggu terlalu lama.** Sebelum 1D-2 selesai, tidak ada yang memindahkan pesanan dari Menunggu disiapkan, dan kedaluwarsa baru berlaku setelah Siap diambil. Batas 2 pesanan aktif membatasi dampaknya, dan pelanggan bisa membatalkan sendiri.
- **Email belum ada.** Pelanggan harus membuka halaman pesanan untuk melihat status, sampai SMTP dipasang saat deploy.

## 12. Keputusan penyusun

Juga ditandai **[Usulan]** di bagiannya masing-masing:

1. Staf tidak melihat tombol keranjang dan wishlist. Yang tampil hanya catatan bahwa keranjang khusus akun pelanggan (§5.1).
2. Menambah varian yang sudah di batas jumlah memberi pesan, bukan galat (§5.1).
3. `?tambah=` diproses sekali oleh komponen klien setelah halaman terpasang, lalu URL dibersihkan, supaya prefetch tidak menambah barang (§5.1).
4. Catatan pesanan paling banyak 200 karakter (§5.3).
5. Total yang terlihat ikut dikirim. Kalau harga berubah, pesanan ditolak dan halaman dimuat ulang (§5.3).
6. Status pesanan di halaman pelanggan tanpa realtime. Diperbarui saat dimuat atau tab kembali aktif (§5.4).
7. Tombol wishlist untuk tamu mengarah ke Masuk, lalu kembali ke produk (§5.5).
8. Produk yang tidak tampil lagi di katalog disembunyikan dari wishlist (§5.5).
9. Jumlah barang di header = jumlah semua unit di keranjang (§5.6).
10. Nama barang disalin ke `order_items`, supaya riwayat tetap terbaca (§6.1).
11. QR memakai komponen yang sama dengan reservasi, digeneralisasi (§8).
12. Trigger status pesanan versi ketat di 1D-1. Langkah lompat, langkah mundur, dan pemulihan diputuskan di 1D-2 (§6.2, dari pemeriksaan pembaca).

## 13. Riwayat

- 2 Desember 2026: pemilik memilih tamu masuk dulu dengan barang terbawa, batas 2 pesanan aktif, dan stok dikurangi saat checkout. Pembagian 1D menjadi tiga dan usulan keranjang, checkout, Pesanan saya, serta wishlist disetujui tanpa koreksi. Pemeriksaan pembaca menambah aturan WhatsApp profil (A4), trigger status versi ketat, dan pertanyaan batas unit. Pemilik memilih paling banyak 5 unit per pesanan, lalu menyetujui dokumen ini.
