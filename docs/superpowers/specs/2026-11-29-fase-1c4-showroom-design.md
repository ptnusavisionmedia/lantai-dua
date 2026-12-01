# Fase 1C-4 — Halaman Showroom: Desain

| | |
|---|---|
| Tanggal | 29 November 2026 |
| Status | Disetujui pemilik produk, 1 Desember 2026 |
| Bagian dari | Fase 1 (Web MVP). Fase 1C dipecah empat: 1C-1 (reservasi pelanggan), 1C-2 (reservasi di sisi operator), 1C-3 (unit demo, servis, dan walk-in), semuanya selesai, dan 1C-4 (halaman showroom, dokumen ini). |
| Dasar | [PRD](../../PRD.md) §6.2, §7 (`/showroom`), §9.1 (L5, L6), §9.8 (S1–S5), §13 (Realtime) · [Desain 1A](2026-11-25-fase-1a-katalog-design.md) (kebijakan foto) · [Desain 1C-3](2026-11-28-fase-1c3-unit-servis-walkin-design.md) (§5.9, §6.1, tabel pemakaian unit) · [Design system](../../../design-system/lantai-dua/MASTER.md) |

> Tanda **[Usulan]** = keputusan penyusun, bukan pilihan langsung pemilik produk. Pemilik produk menyetujui seluruh dokumen ini, termasuk usulan-usulannya, pada 1 Desember 2026. Yang tidak bertanda sudah diputuskan pemilik produk, atau sudah ada di PRD.

## 1. Maksud

Halaman showroom menjawab satu pertanyaan orang yang mau datang: "kalau gw berangkat sekarang, barang yang mau gw coba bisa dipakai nggak?" (PRD S3: "orang bisa mengeceknya dari HP sebelum berangkat").

Contohnya: Minggu pukul 18.20, seseorang membuka `/showroom` di HP. Di layar pertama ia melihat **Buka sekarang · tutup 20.00**, lalu daftar unit demo. Razer DeathAdder V3 Pro · Black **Tersedia · 2 unit**. VortexSeries Ignix F1 · White **Tersedia · dipesan mulai 19.00**, jadi kalau mau mencoba Ignix ia harus sampai sebelum pukul 19.00, atau memesan lewat **Lihat Jadwal Demo**. Pressplay Essential 75 HE **Dipakai · kosong lagi 19.00**. Sementara ia membaca, operator menandai Essential 75 HE selesai dipakai, dan baris itu berubah menjadi Tersedia dalam beberapa detik tanpa memuat ulang halaman. Di bawah daftar ada cara ke lokasi, jam buka seminggu, dan tombol WhatsApp.

Pukul 21.30, toko sudah tutup. Halaman yang sama menampilkan **Tutup · buka lagi Senin 10.00**, dan status setiap unit dihitung untuk Senin pukul 10.00.

## 2. Tujuan, non-tujuan, anti-tujuan

**Tujuan**
- Halaman publik `/showroom` dengan lokasi, petunjuk, dan tautan peta (S1), jam buka dan status buka saat ini serta hari libur khusus (S2), daftar unit demo per area yang bisa disaring per kategori dan diperbarui realtime (S3), tombol **Lihat Jadwal Demo** (S4), dan tautan WhatsApp (S5).
- Bagian **Kunjungi showroom** di beranda (L5).
- Footer berisi alamat, tautan peta, WhatsApp, dan jam buka (L6).
- Tamu melihat kapan unit sedang dipakai sesi reservasi, tanpa bisa membaca data reservasi apa pun.

**Non-tujuan (dikerjakan di bagian lain, atau tidak dikerjakan)**
- Foto asli area demo. Sampai pemilik memotret dan mengunggahnya (1E), halaman memakai ilustrasi garis, sesuai kebijakan foto 1A.
- Mengubah alamat, petunjuk, jam buka, atau hari libur lewat dashboard. Itu bagian dashboard pemilik (1E). Di 1C-4 isinya berasal dari seed.
- Jadwal lengkap per unit sepanjang hari. Pemilik memilih "sekarang + jam berikutnya" (§4).
- Media sosial di footer. Toko ini fiktif dan belum punya akun media sosial **[Usulan]**.
- Sinyal realtime untuk perubahan jam buka, hari libur, atau pengaturan toko. Perubahannya jarang dan baru bisa dilakukan lewat 1E **[Usulan]**.
- Aplikasi Expo. Logika bersamanya disiapkan di `packages/shared`, tampilannya menyusul di Fase 3.
- Mengubah label demo di katalog, detail produk, dan baris demo beranda ("Demo tersedia" dan sejenisnya). Label itu menjawab "ada unit demo yang bisa dicoba atau tidak", bukan "kosong sekarang atau tidak". Status saat ini hanya ada di halaman showroom **[Usulan]**.

**Anti-tujuan**
- Tamu bisa mengetahui siapa yang memesan, kode reservasi, atau isi reservasi, lewat halaman, fungsi database, maupun sinyal realtime.
- Status "Tersedia" untuk unit yang sedang dipakai sesi reservasi, atau "Tersedia" saat toko tutup tanpa keterangan bahwa itu untuk jam buka berikutnya.
- Kode unit (DM-…) tampil ke tamu. Kode unit tidak ada artinya bagi tamu.
- Halaman yang diam sampai dimuat ulang, padahal status unit sudah berubah.
- Tautan peta yang menunjuk alamat rumah orang sungguhan.
- Sinyal realtime yang gagal terkirim lalu membatalkan reservasi atau perubahan status unit.

## 3. Batasan

- Semua Global Constraints fase sebelumnya tetap berlaku. Di antaranya: Bahasa Indonesia, RLS di semua tabel, secret key tidak pernah dipakai di web, target sentuh 44 px, tanpa scroll horizontal dari 360 px, dan menghormati mode kurangi gerakan.
- Waktu mengikuti WIB, seperti di 1C-1 sampai 1C-3.
- Logika status unit untuk tamu, status buka, dan teksnya ditulis di `packages/shared`, supaya bisa dites dan dipakai lagi oleh aplikasi Expo.
- Realtime sampai ke perangkat lain dalam ±5 detik (PRD §13).
- Tamu tetap tidak boleh membaca `reservations`, `reservation_items`, dan `demo_unit_occupancy`.
- Foto resmi merek tidak dipakai (1A).

## 4. Pendekatan yang dipertimbangkan

**Cara menampilkan status unit** (dipilih pemilik produk, 29 November 2026)

| Pilihan | Keterangan |
|---|---|
| **Sekarang + jam berikutnya (dipilih)** | Satu baris satu status: "Tersedia · dipesan mulai 14.00" atau "Dipakai · kosong lagi 15.00". Ringkas di HP. |
| Jadwal sehari | Semua jam yang sudah dipesan hari ini per unit. Lebih lengkap untuk mengatur jam berangkat, tetapi barisnya panjang dan jadwal toko yang terbuka ke publik lebih banyak. |

**Susunan halaman** (dipilih pemilik produk lewat mockup, 29 November 2026)

| Pilihan | Keterangan |
|---|---|
| **A. Cek unit dulu (dipilih)** | Status buka dan daftar unit di layar pertama. Lokasi, jam lengkap, dan WhatsApp di bawahnya. |
| B. Kunjungan dulu | Dibuka dengan gambar lantai atas, alamat, dan jam. Daftar unit baru terlihat setelah di-scroll. |

**Cara halaman tamu tahu ada perubahan** (dipilih pemilik produk, 29 November 2026)

| Pilihan | Keterangan |
|---|---|
| **1. Sinyal dari database (dipilih)** | Setiap perubahan pemakaian unit atau status unit membuat database mengirim sinyal kosong lewat `realtime.send` ke saluran publik `showroom`. Halaman tamu menerima sinyal itu lalu mengambil ulang data dari server. Isi sinyal kosong, jadi tidak ada data reservasi yang bocor, dan perubahan reservasi ikut terlihat dalam ±5 detik. |
| 2. Langganan tabel unit + muat ulang berkala | Tamu hanya mendengar `demo_units`. Walk-in dan servis langsung terlihat, tetapi reservasi baru, check-in, dan pembatalan baru terlihat saat muat ulang berkala (sekitar 60 detik). Tidak memenuhi ±5 detik. Ini jalan cadangan kalau pilihan 1 ternyata tidak bisa dipakai (§11). |
| 3. Tabel ringkasan publik | Tabel baru berisi jam terpakai per unit, diisi trigger, dibaca dan didengar tamu langsung. Salinan kedua dari `demo_unit_occupancy` yang harus selalu sinkron, menambah satu lapis trigger di bagian database yang paling rumit, dan setiap perubahan dicek RLS-nya per tamu yang sedang membuka halaman. |

**Isi tambahan** (disetujui pemilik produk, 29 November 2026): beranda (L5) dan footer (L6) ikut 1C-4, karena memakai data yang sama dengan halaman showroom.

**Meja yang penuh** (dipilih pemilik produk, 1 Desember 2026)

| Pilihan | Keterangan |
|---|---|
| **Tampilkan jumlah meja (dipilih)** | Judul area menampilkan "Meja dipesan sekarang: 3 dari 3 · ada yang kosong 19.00". Hanya angka. Status baris unit tidak berubah. |
| Tidak ditampilkan | Operator memutuskan di lokasi, dan catatan "Biar pasti kebagian, reservasi dulu" mengarahkan ke reservasi. Pengunjung bisa datang lalu tidak kebagian meja. |

## 5. Perilaku

### 5.1 Susunan `/showroom`

Dari atas ke bawah (susunan A):

1. Judul **Showroom**, baris status buka (§5.2), dan alamat singkat dengan tanda **↗ Lantai 2** berwarna tembaga.
2. Chip filter kategori (§5.4).
3. Daftar unit per area (§5.3), lalu kartu area coba bebas (§5.5).
4. Penanda pembaruan langsung (§5.6).
5. Tombol **Lihat Jadwal Demo ↗ Lantai 2** (varian `demo`) menuju `/reservasi/baru`, dengan catatan kecil "Biar pasti kebagian, reservasi dulu."
6. **Cara ke sini**: ilustrasi garis lantai atas, teks petunjuk, dan tombol **Buka peta** (§5.7).
7. **Jam buka (WIB)**: tabel seminggu dan hari libur khusus (§5.8).
8. Tombol **Chat WhatsApp** (§5.9).

Metadata halaman: judul "Showroom", deskripsi singkat untuk SEO dan OpenGraph (PRD §13) **[Usulan]**.

### 5.2 Status buka

Dihitung dari jam buka per hari (`opening_hours`) dan tanggal libur (`store_closures`), memakai `openingOn` yang sudah ada.

| Keadaan | Teks | Nada |
|---|---|---|
| Buka sekarang | **Buka sekarang · tutup 20.00** | ok |
| Belum buka hari ini | **Tutup · buka lagi hari ini 12.00** | netral |
| Sudah tutup, buka lagi besok | **Tutup · buka lagi besok 10.00** | netral |
| Buka lagi lebih dari sehari lagi | **Tutup · buka lagi Senin 10.00** | netral |
| Hari ini libur khusus | **Tutup · libur Natal · buka lagi Sab 10.00** (alasan dari `store_closures.reason`) | netral |
| Tidak ada hari buka dalam 8 hari ke depan | **Tutup sementara** | netral |

"Hari ini", "besok", dan nama hari dihitung dalam WIB. Batas jam tutup memakai aturan yang sama dengan `lendWindow`: tepat pukul tutup sudah dihitung tutup.

### 5.3 Daftar unit

- Hanya area aktif yang punya unit, diurutkan menurut `demo_areas.sort_order` **[Usulan]**. Judul area menampilkan nama area. Area yang bisa direservasi juga menampilkan baris meja (§5.3a).
- **Satu baris = satu varian**, bukan satu unit. Isi baris: label kategori, merek + model + nama varian (tautan ke `/produk/<slug>?varian=<sku>`), dan satu baris status dengan titik berwarna.
- Urutan baris di dalam area: urutan kategori (rak × 1000 + kategori, sama dengan `reservable_variants`), lalu merek dan model, lalu nama varian.
- Kode unit dan apa pun tentang pemesan tidak pernah tampil.

**Waktu pandang.** Kalau toko sedang buka, status dihitung untuk "sekarang" sampai jam tutup hari ini. Kalau toko tutup, status dihitung untuk **jam buka berikutnya** sampai jam tutup hari itu, dan judul area diberi keterangan "status untuk Senin 10.00". Sebut awal waktu pandang T0 dan akhirnya T1.

**Keadaan satu unit pada waktu pandang**

| Unit | Keadaan |
|---|---|
| `status = servicing` | Diservis, dengan perkiraan selesai `service_until` kalau ada dan masih di depan. |
| `status = in_use` (walk-in) | Saat toko buka: dipakai tanpa jam selesai. Saat toko tutup: dianggap kosong di jam buka berikutnya, karena `release_walk_in_units` pasti melepasnya setelah tutup **[Usulan]**. |
| `status = available` dengan sesi Check-in yang slotnya sudah berakhir tetapi belum ditandai Selesai (`overdue_session`) | Saat toko buka: dipakai tanpa jam selesai, sama dengan papan operator yang menampilkan "Sesi … lewat waktu". Saat toko tutup: dianggap kosong di jam buka berikutnya, karena penutupan otomatis reservasi terlewat menyelesaikannya sebelum itu **[Usulan]**. |
| `status = available` | Dilihat dari masa pakai reservasi (periode di `demo_unit_occupancy` yang berasal dari item reservasi aktif) yang beririsan dengan [T0, T1]. Kalau ada periode yang mencakup T0, unit **sedang dipakai** sampai akhir rangkaian periode yang bersambung (akhir satu periode = awal periode berikutnya). Kalau tidak, unit **kosong** sampai awal periode berikutnya, atau sampai T1 kalau tidak ada. |

**Status satu baris (gabungan unit varian itu)**, diperiksa berurutan:

| Kondisi | Teks saat buka | Teks saat tutup | Nada |
|---|---|---|---|
| Ada unit yang kosong di T0, dan unit kosong yang paling lama kosong baru dipesan sebelum T1 | **Tersedia · dipesan mulai 19.00** | **Tersedia saat buka · dipesan mulai 11.00** | warn |
| Ada ≥ 2 unit kosong di T0 sampai T1 | **Tersedia · 2 unit** | **Tersedia saat buka · 2 unit** | ok |
| Ada 1 unit kosong di T0 sampai T1 | **Tersedia** | **Tersedia saat buka** | ok |
| Tidak ada yang kosong, dan ada unit non-servis yang kosong lagi sebelum T1 | **Dipakai · kosong lagi 19.00** (waktu paling awal) | **Dipesan saat buka · kosong lagi 10.30** | bad |
| Tidak ada yang kosong, semua unit non-servis dipakai reservasi sampai T1 | **Penuh sampai tutup** | **Penuh hari itu** | bad |
| Tidak ada yang kosong, dan ada unit yang dipakai tanpa jam selesai (walk-in atau sesi lewat waktu) | **Dipakai** | (tidak terjadi, lihat tabel di atas) | bad |
| Semua unit diservis | **Diservis · perkiraan selesai Sel, 1 Des** (perkiraan paling awal yang masih di depan), atau **Diservis** kalau tidak ada perkiraan | sama | netral |

Catatan:
- "Tidak ada yang kosong" menghitung unit diservis sebagai tidak kosong. Varian dengan satu unit dipakai dan satu unit diservis tampil sebagai **Dipakai**.
- Jam ditulis "19.00" (WIB). Saat toko tutup, jamnya milik hari buka berikutnya yang sudah disebut di status buka dan judul area.
- Kalau ada unit yang dipakai tanpa jam selesai sekaligus unit reservasi yang kosong lagi sebelum T1, teksnya **Dipakai · kosong lagi …** dengan waktu dari unit reservasi.
- Pelanggan terjadwal yang belum datang tetap memegang unitnya sampai slotnya berakhir, jadi barisnya **Dipakai** selama slot itu. Reservasi memang didahulukan dari walk-in (1C-3 R9). Setelah slot berakhir, periode pakainya habis dan unit kembali kosong.

### 5.3a Baris meja

Hanya untuk area yang bisa direservasi (sekarang: Meja Kontrol, 3 meja). Isinya hanya angka, tanpa data pemesan. Status baris unit tidak berubah karena meja: walk-in tetap tidak dibatasi jumlah meja (1C-3), operator yang memutuskan di lokasi.

- n = jumlah meja yang dipegang reservasi aktif pada T0 (periode `reservation_seats` aktif yang mencakup T0), ditambah sesi Check-in lewat waktu yang memegang meja di area itu (hanya saat toko buka), paling banyak sebesar kapasitas.
- Teks saat buka: **Meja dipesan sekarang: 2 dari 3**. Saat tutup: **Meja dipesan saat buka: 2 dari 3**.
- Kalau semua meja terpakai (n = kapasitas), ditambah:
  - **· ada yang kosong 19.00**: waktu paling awal setelah T0 dan sebelum T1 ketika jumlah meja terpakai turun di bawah kapasitas;
  - **· penuh sampai tutup** (saat buka) atau **· penuh hari itu** (saat tutup) kalau tidak ada waktu seperti itu;
  - tanpa tambahan kalau meja penuh karena sesi lewat waktu yang tidak punya jam selesai.
- Nada netral kalau masih ada meja kosong, warn kalau penuh **[Usulan]**.
- Tidak tampil kalau tidak ada hari buka dalam 8 hari ke depan.

### 5.4 Filter kategori

- Chip **Semua** ditambah satu chip per kategori yang punya baris di daftar, menurut urutan kategori.
- Pilihan tersimpan di URL `?kategori=<slug>`, jadi bisa dibagikan dan tetap terpilih saat data dimuat ulang. Slug yang tidak dikenal kembali ke Semua.
- Chip berupa tautan (bekerja tanpa JavaScript), dengan `aria-current` pada chip aktif, dan tidak menggeser posisi scroll **[Usulan]**.
- Saat satu kategori dipilih, kartu area coba bebas disembunyikan.

### 5.5 Area coba bebas

Area aktif berjenis `free` (sekarang: Meja Permukaan) tampil sebagai kartu bergaris putus-putus setelah area yang punya unit: "**Meja Permukaan** · coba bebas, tanpa reservasi", lalu "Mousepad kain, glasspad, dan deskmat dicoba langsung di meja ini selama toko buka." Nama kategori diambil dari kategori aktif dengan `try_mode = 'free'`, masing-masing menjadi tautan ke `/katalog/<slug>?demo=1` **[Usulan]**.

### 5.6 Pembaruan langsung

- Halaman berlangganan saluran broadcast privat `showroom` yang hanya bisa didengar (§6.4), event `changed`. Sinyal pertama menjadwalkan `router.refresh()` sekitar 1 detik kemudian. Sinyal berikutnya sebelum muat ulang itu berjalan tidak menundanya lagi, jadi beberapa sinyal beruntun cukup memicu satu muat ulang, dan aliran sinyal yang terus-menerus tidak bisa membuat halaman berhenti diperbarui **[Usulan]**. (`LiveRefresh` di Hari ini memakai jeda yang diulang setiap sinyal; perilaku itu tidak diubah.)
- Data juga dimuat ulang saat tab kembali aktif, saat koneksi tersambung lagi setelah putus, dan tepat saat status bisa berubah karena waktu berjalan: awal atau akhir periode pakai, perkiraan servis, jam buka, jam tutup (`nextShowroomChangeAt`, §7). Ini pelajaran review I1 di 1C-3.
- Penanda di atas tombol Lihat Jadwal Demo memakai `liveState` yang sudah ada. Teksnya untuk tamu: **Diperbarui otomatis** (tersambung), **Menyambung ulang…**, dan **Terputus** dengan tombol **Muat ulang** **[Usulan]**. Teks operator ("Langsung") tidak diubah.
- Tamu, pelanggan, dan staf mendengar saluran yang sama. Sebelum bergabung, klien memanggil `realtime.setAuth` dengan token sesi kalau ada, atau tanpa token untuk tamu, sama seperti `LiveRefresh`.

### 5.7 Cara ke sini (S1)

- Ilustrasi garis lantai atas (komponen SVG baru dengan gaya `ProductIllustration`), rasio 16 : 9, dengan teks alternatif "Ilustrasi lantai dua LANTAI DUA: meja demo dengan mouse, keyboard, dan headset" **[Usulan]**.
- Teks petunjuk dari kolom baru `store_settings.directions`. Isi seed: "Parkir motor di depan toko. Masuk lewat lantai 1, lalu naik tangga ke lantai 2. Meja demo ada di sebelah kanan tangga." **[Usulan]**.
- Alamat lengkap dari `store_settings.address`.
- Tombol **Buka peta** ke `store_settings.maps_url`, dibuka di tab baru. Karena alamatnya fiktif, seed mengisinya dengan peta kota Surabaya secara umum, `https://www.google.com/maps/search/?api=1&query=Surabaya`, bukan titik alamat. Tombol disembunyikan kalau kolomnya kosong.

### 5.8 Jam buka (S2)

- Tabel jam buka seminggu dalam WIB. Hari berurutan dengan jam yang sama digabung: "Senin–Sabtu 10.00–21.00", "Minggu 12.00–20.00". Hari tanpa jam ditulis "Tutup". Baris yang memuat hari ini ditebalkan dan diberi "(hari ini)".
- Di bawahnya, **Libur khusus**: tanggal dari `store_closures` dalam 30 hari ke depan, ditulis "Jum, 25 Des · Natal". Bagian ini tidak tampil kalau tidak ada libur.

### 5.9 WhatsApp (S5)

Tombol **Chat WhatsApp** ke `https://wa.me/<store_settings.whatsapp>?text=<pesan>` dengan pesan pembuka "Halo LANTAI DUA, mau tanya soal showroom." Tombol disembunyikan kalau nomor toko kosong. Nomor ditampilkan juga dalam format `formatWhatsapp`.

### 5.10 Beranda: Kunjungi showroom (L5)

Bagian baru di akhir beranda, setelah bagian yang sudah ada: ilustrasi lantai atas yang sama, judul **Kunjungi showroom**, status buka (§5.2), jam buka hari ini, alamat singkat, tombol **Lihat Jadwal Demo** (varian `demo`), dan tautan **Cek unit demo sekarang** ke `/showroom`. Beranda tidak berlangganan realtime; status bukanya dihitung saat halaman dirender **[Usulan]**.

### 5.11 Footer (L6)

Footer di semua halaman publik (`(public)/layout.tsx`) menambah alamat, tautan **Buka peta**, nomor WhatsApp, dan jam buka ringkas (format §5.8, tanpa status buka dan tanpa libur khusus), di samping catatan "toko fiktif" dan tautan kebijakan privasi yang sudah ada. Datanya dibaca sekali per permintaan.

### 5.12 Keadaan kosong dan galat

- Tidak ada area dengan unit: daftar diganti "Belum ada unit demo yang bisa dilihat." Tombol Lihat Jadwal Demo tetap tampil.
- Gagal memuat data unit di server: halaman memakai error boundary yang sudah ada, dengan pesan dan tombol coba lagi.
- Sinyal realtime tidak bisa tersambung: halaman tetap bisa dipakai, penanda berubah menjadi Menyambung ulang… lalu Terputus.
- Nomor WhatsApp, URL peta, atau petunjuk kosong: bagian itu disembunyikan, tanpa galat.

## 6. Data dan database

### 6.1 `store_settings`

- Kolom baru `directions text` (boleh kosong). Terbaca publik lewat policy yang sudah ada.
- Seed mengisi `maps_url` dan `directions` (§5.7).

### 6.2 Fungsi `showroom_units(p_until timestamptz)`

`security definer`, `stable`, `search_path = ''`. Execute dicabut dari `public`, diberikan ke `anon` dan `authenticated`.

Satu baris per unit yang terlihat publik:
- unit belum pensiun, area aktif;
- varian aktif, produk terlihat di katalog (aktif, dijual, kategori aktif), supaya setiap baris punya halaman produk.

Kolom: `unit_id`, `status`, `service_until`, `variant_id`, `sku`, `variant_name`, `product_slug`, `model_name`, `brand_name`, `category_slug`, `category_name`, `category_sort`, `try_mode`, `area_id`, `area_name`, `area_kind`, `area_capacity`, `area_reservable`, `area_sort`, `overdue_session boolean`, dan `busy tstzrange[]`.

`overdue_session` bernilai benar kalau unit memegang item aktif dari reservasi berstatus `checked_in` yang `ends_at`-nya sudah lewat. Hanya penanda, tanpa kode atau waktu reservasi.

`busy` berisi periode dari `demo_unit_occupancy` yang berasal dari item reservasi (`item_id` tidak kosong) dan beririsan dengan `[now(), least(p_until, now() + 8 hari))`. Batas 8 hari mencegah fungsi ini membuka jadwal jauh ke depan. Periode blok servis tidak ikut, karena servis sudah terlihat dari `status` dan `service_until`. Tidak ada kode reservasi, id item, atau data pemesan.

Server mengisi `p_until` dengan jam tutup hari buka yang sedang dipandang (§5.3).

Area `free` tanpa unit dibaca terpisah dari `demo_areas` (sudah terbaca publik), bersama kategori `free` dari `categories`.

### 6.2a Fungsi `showroom_seats(p_until timestamptz)`

`security definer`, `stable`, `search_path = ''`, dengan hak eksekusi yang sama dengan `showroom_units`. Satu baris per area aktif yang bisa direservasi:
- `area_id`, `capacity`;
- `seats tstzrange[]`: periode `reservation_seats` yang aktif, milik reservasi aktif (`scheduled` atau `checked_in`), dan beririsan dengan `[now(), least(p_until, now() + 8 hari))`;
- `overdue_sessions int`: jumlah reservasi `checked_in` yang memegang meja di area itu dan `ends_at`-nya sudah lewat.

Tidak ada nomor meja, id reservasi, atau data pemesan. `reservation_seats` tetap hanya terbaca staf.

### 6.3 Sinyal perubahan

- Fungsi trigger `notify_showroom()`: `security definer`, `search_path = ''`, menjalankan `realtime.send('{}'::jsonb, 'changed', 'showroom', true)`. Kegagalan mengirim ditangkap dan hanya menjadi warning, supaya perubahan yang memicunya tetap tersimpan.
- Dipasang sebagai trigger **per pernyataan** (`for each statement`), `after insert or update or delete`, di `demo_unit_occupancy`, `demo_units`, dan `reservation_seats`, dan `after update of status` di `reservations`. Satu perintah yang mengubah banyak baris cukup mengirim satu sinyal. Trigger di `reservations` dibutuhkan karena check-in dan urungkan check-in tidak mengubah `demo_unit_occupancy` maupun `demo_units`, padahal mengubah `overdue_session`.
- `realtime.send` menulis ke `realtime.messages`, jadi sinyal ikut transaksi: terkirim saat commit, dan tidak terkirim kalau transaksi dibatalkan.
- Yang tercakup: reservasi baru, batal, selesai, tidak datang, dipulihkan, item dipindah atau dilepas karena servis, servis mulai, diperpanjang, atau selesai, walk-in, pengembalian otomatis walk-in, dan perubahan unit oleh pemilik.

### 6.4 Realtime

- Saluran **privat** (`private: true`) bernama `showroom`, dengan Realtime Authorization **[Usulan]**. Di saluran publik, siapa pun yang memegang kunci publishable bisa ikut mengirim `changed`, lalu memicu muat ulang di semua tamu yang sedang membuka halaman. Saluran privat mencegahnya.
- Policy di `realtime.messages`: `select` untuk `anon` dan `authenticated` dengan syarat `realtime.topic() = 'showroom'` dan `extension = 'broadcast'`, supaya semua orang bisa mendengar. Tidak ada policy `insert`, jadi tidak ada klien yang bisa mengirim. Hanya database (lewat `realtime.send`) yang mengirim.
- Tugas pertama memastikan tamu dengan kunci publishable bisa bergabung ke saluran privat ini dan tidak bisa mengirim (§11).
- Publikasi `supabase_realtime` dan langganan `postgres_changes` di Hari ini tidak berubah.

## 7. Logika bersama (`packages/shared`)

Modul baru `packages/shared/src/reservation/showroom.ts`, diekspor lewat `reservation/index.ts`. Fungsi murni, diuji dengan Vitest.

- `openState(week, now)` → buka sampai jam tutup, atau tutup dengan waktu buka berikutnya (maksimal 8 hari ke depan) dan alasan libur hari ini; `openStateText(state, now)` untuk teks §5.2.
- `showroomView(week, now)` → waktu pandang `{ from, to, closed }` (§5.3), atau null kalau tidak ada hari buka dalam 8 hari.
- `showroomAreas(units, view, now)` → area berurutan, masing-masing dengan baris varian dan status barisnya (§5.3).
- `showroomRowText(row, view, now)` → teks dan nada §5.3.
- `seatLine(area, view, now)` → teks dan nada baris meja §5.3a, dari hasil `showroom_seats`.
- `nextShowroomChangeAt(units, week, now)` → waktu terdekat status bisa berubah karena waktu berjalan, atau null.
- `hoursTable(week, today)` dan `upcomingClosures(closures, today, days)` untuk §5.8.
- `showroomWhatsappText()` untuk §5.9.

Tipe baru di `types.ts`: `ShowroomUnit` (bentuk baris fungsi §6.2), `ShowroomSeats` (§6.2a), `ShowroomView`, `ShowroomArea`, `ShowroomRow`, `OpenState`. `OpeningWeek` dipakai ulang, ditambah alasan libur kalau perlu.

## 8. Web

- `apps/web/src/lib/showroom-data.ts`: memuat `store_settings`, jam buka dan libur (30 hari), `showroom_units`, area dan kategori `free`. Semua lewat klien server biasa (kunci publishable, sesi pengunjung kalau ada). Dibungkus `cache()` per permintaan, dipakai bersama halaman showroom, beranda, dan footer.
- `apps/web/src/app/(public)/showroom/page.tsx` menggantikan halaman "sedang disiapkan".
- Komponen baru di `apps/web/src/components/showroom/`: status buka, daftar unit dan baris, chip filter, kartu area bebas, cara ke sini, jam buka, tombol WhatsApp, penanda pembaruan langsung (`ShowroomLive`), dan ilustrasi lantai atas.
- `apps/web/src/components/home/visit-showroom.tsx` untuk L5, dan `site-footer.tsx` diperluas untuk L6.
- Halaman showroom selalu dirender per permintaan (tanpa cache halaman), karena statusnya bergantung pada waktu.

## 9. Tampilan

- Mengikuti design system: latar `#F5F4F0`, teks `#141719`, petrol untuk aksi belanja, tembaga untuk demo dan showroom (tanda ↗ Lantai 2, tombol Lihat Jadwal Demo).
- Status memakai titik dan teks (`StatusLine`) dengan nada ok, warn, bad, dan netral. Warna tidak pernah jadi satu-satunya pembeda: teks statusnya selalu tertulis.
- Tanpa scroll horizontal dari 360 px; chip filter boleh turun ke baris berikutnya.
- Pergantian status karena pembaruan langsung tidak dianimasikan berlebihan, dan mengikuti mode kurangi gerakan.
- Perubahan status diumumkan untuk pembaca layar lewat wilayah `aria-live="polite"` yang ringkas, misalnya "Status unit diperbarui" **[Usulan]**.

## 10. Pengujian

**Unit (Vitest, `packages/shared`)**
- `openState`: buka, sebelum buka, setelah tutup, tepat jam tutup, libur hari ini dengan alasan, minggu tanpa hari buka.
- Status baris: semua kondisi tabel §5.3, termasuk rangkaian periode bersambung, unit diservis yang dihitung tidak kosong, walk-in saat buka dan saat tutup, perkiraan servis yang sudah lewat, dan waktu pandang saat toko tutup.
- Baris meja: masih ada meja kosong, penuh dengan waktu kosong berikutnya, penuh sampai tutup, penuh karena sesi lewat waktu, dan saat toko tutup.
- `nextShowroomChangeAt` (termasuk batas periode meja), tabel jam buka (penggabungan hari), libur 30 hari, teks WhatsApp.

**Database (`packages/db-tests`)**
- `showroom_units` bisa dipanggil tamu, tidak menampilkan unit pensiun, area nonaktif, atau varian dan produk nonaktif.
- `busy` hanya berisi periode reservasi aktif dalam batas waktu, tidak berisi blok servis, dan dibatasi 8 hari.
- `showroom_seats` bisa dipanggil tamu, hanya menghitung meja reservasi aktif dalam batas waktu, menghitung sesi Check-in lewat waktu, dan tidak memuat nomor meja atau id reservasi. Tamu tetap tidak bisa membaca `reservation_seats` langsung.
- Hasil fungsi tidak memuat kode reservasi, id item, atau data pemesan.
- Tamu tetap tidak bisa membaca `reservations`, `reservation_items`, dan `demo_unit_occupancy` secara langsung.
- `overdue_session` benar untuk sesi Check-in yang lewat waktu, salah setelah ditandai Selesai.
- Sinyal: klien tamu yang mendengar saluran `showroom` menerima `changed` saat reservasi dibuat, saat dibatalkan, saat check-in, saat unit ditandai diservis, dan saat walk-in dipinjamkan. Isi sinyal kosong.
- Tamu dan pelanggan tidak bisa mengirim pesan ke saluran `showroom`.
- Sinyal yang gagal tidak membatalkan perubahan yang memicunya **[Usulan: diuji dengan memanggil `notify_showroom` dalam keadaan `realtime.send` gagal, kalau bisa disimulasikan; kalau tidak, cukup tinjauan kode]**.

**E2E (Playwright)**
- `/showroom` menampilkan status buka, baris per varian tanpa kode unit, dan status yang benar untuk unit tes yang disiapkan (tersedia, dipesan mulai, dipakai, diservis).
- Baris meja: "Meja dipesan sekarang: n dari 3" sesuai reservasi tes yang disiapkan.
- Filter kategori lewat URL dan chip.
- Pembaruan langsung: operator menandai unit diservis di konteks lain, baris di halaman tamu berubah tanpa memuat ulang. Juga untuk reservasi baru yang mengisi slot sekarang.
- Muat ulang karena waktu: `page.clock` dimajukan melewati batas periode, halaman memuat ulang sendiri (pola tes I1).
- Toko tutup: status buka dan waktu pandang untuk jam buka berikutnya (`page.clock` atau tes yang dilewati kalau tidak bisa disiapkan).
- Beranda punya bagian Kunjungi showroom; footer punya alamat, peta, WhatsApp, dan jam.
- 360 px tanpa scroll horizontal; tamu tidak perlu login.

## 11. Risiko

- **Saluran privat dan `realtime.send`.** Fungsi `realtime.send(jsonb, text, text, boolean)` sudah dipastikan ada di database dev (29 November 2026). Pengiriman ujung ke ujung ke tamu belum dites karena butuh izin tulis. Tugas pertama mengujinya lewat tes database. Urutan cadangan: (a) kalau tamu dengan kunci publishable tidak bisa bergabung ke saluran privat, pakai saluran publik dan andalkan aturan muat ulang di §5.6 yang tidak bisa ditunda terus; (b) kalau `realtime.send` sama sekali tidak sampai ke klien, pakai pendekatan 2 (§4). Pilihan mana pun dicatat sebagai keputusan.
- **Banyak sinyal.** Setiap perubahan pemakaian mengirim satu sinyal ke semua tamu yang membuka halaman. Jeda 1 detik di klien membatasi muat ulang. Untuk skala toko ini cukup.
- **Beban muat ulang.** Setiap sinyal membuat semua tamu yang membuka halaman merender ulang di server. Diterima untuk versi pertama.

## 12. Keputusan penyusun

Keputusan yang diambil penyusun, juga ditandai **[Usulan]** di bagiannya masing-masing:

1. Footer tanpa media sosial, karena toko ini fiktif dan belum punya akun (§2).
2. Tidak ada sinyal realtime untuk perubahan jam buka, hari libur, atau pengaturan toko. Perubahannya jarang dan baru bisa dilakukan lewat 1E (§2).
3. Label demo di katalog, detail produk, dan beranda tidak diubah, karena artinya berbeda: "ada unit demo", bukan "kosong sekarang" (§2).
4. Halaman showroom diberi metadata SEO dan OpenGraph (§5.1).
5. Area diurutkan menurut `sort_order`, bukan nama (§5.3).
6. Saat toko tutup, unit walk-in dan unit dengan sesi lewat waktu dianggap kosong di jam buka berikutnya, karena keduanya pasti dilepas atau ditutup otomatis sebelum itu (§5.3).
7. Sesi Check-in yang lewat waktu membuat unit tampil Dipakai tanpa jam selesai saat toko buka, sama dengan papan operator (§5.3, dari pemeriksaan pembaca).
8. Baris meja bernada warn kalau semua meja penuh (§5.3a).
9. Chip filter berupa tautan dengan `?kategori=`, tanpa menggeser scroll (§5.4).
10. Kartu area coba bebas menautkan tiap kategori ke `/katalog/<slug>?demo=1` (§5.5).
11. Sinyal pertama menjadwalkan muat ulang 1 detik kemudian, dan sinyal berikutnya tidak bisa menundanya (§5.6, dari pemeriksaan pembaca).
12. Teks penanda pembaruan untuk tamu: Diperbarui otomatis, Menyambung ulang…, Terputus (§5.6).
13. Ilustrasi garis lantai atas 16 : 9 dengan teks alternatifnya (§5.7).
14. Kolom baru `store_settings.directions` dan isi seed-nya (§5.7).
15. Beranda tidak berlangganan realtime; status bukanya dihitung saat dirender (§5.10).
16. Saluran sinyal privat dengan Realtime Authorization: semua orang bisa mendengar, hanya database yang bisa mengirim (§6.4, dari pemeriksaan pembaca).
17. Perubahan status diumumkan ringkas lewat `aria-live` (§9).
18. Tes "sinyal gagal tidak membatalkan perubahan" disimulasikan kalau bisa, kalau tidak cukup tinjauan kode (§10).

## 13. Riwayat

- 29 November 2026: pemilik memilih status "sekarang + jam berikutnya", susunan A, beranda dan footer ikut 1C-4, dan sinyal dari database.
- 1 Desember 2026: pemeriksaan pembaca menambah penanganan sesi lewat waktu, saluran privat, dan aturan muat ulang yang tidak bisa ditunda terus. Pemilik memilih menampilkan jumlah meja yang dipesan, lalu menyetujui dokumen ini.
