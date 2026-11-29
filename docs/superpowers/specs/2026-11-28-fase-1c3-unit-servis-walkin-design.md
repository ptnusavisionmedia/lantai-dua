# Fase 1C-3 — Unit Demo, Servis, dan Walk-in: Desain

| | |
|---|---|
| Tanggal | 28 November 2026 |
| Status | Disetujui pemilik produk, 28 November 2026 |
| Bagian dari | Fase 1 (Web MVP). Fase 1C dipecah empat: 1C-1 (reservasi pelanggan, selesai), 1C-2 (reservasi di sisi operator, selesai), 1C-3 (unit demo, servis, dan walk-in, dokumen ini), dan 1C-4 (halaman showroom). |
| Dasar | [PRD](../../PRD.md) §9.6 (R6, R7, R9, R14), §9.9 (U2), §9.10 (O1, O5, O6, O7), §10.3, §11 (`demo_units`, `demo_unit_blocks`, `demo_unit_events`, `reservation_items`), §11.1 poin 1 dan 6, §11.2, §15 · [Desain 1C-1](2026-11-27-fase-1c1-reservasi-design.md) · [Desain 1C-2](2026-11-27-fase-1c2-operator-reservasi-design.md) · [Design system](../../../design-system/lantai-dua/MASTER.md) |

> Tanda **[Usulan]** = keputusan penyusun yang belum dikonfirmasi pemilik produk. Yang tidak bertanda sudah diputuskan pemilik produk, atau sudah ada di PRD.

## 1. Maksud

Setelah 1C-2, operator bisa mencatat kedatangan pelanggan. Tetapi status unit demo masih diam: tidak ada yang bisa menandai unit rusak, dan unit yang diservis tertutup untuk reservasi selamanya. 1C-3 memberi operator kendali atas unit demo.

Contohnya (PRD §10.3): Sabtu pukul 13.00, switch keyboard M75 Fast Silver · Blue (DM-K-003) macet. Operator membuka unit itu, memilih **Diservis**, dan mengisi perkiraan selesai besok pukul 15.00. Ada tiga reservasi yang memakai unit itu sebelum besok pukul 15.00. Dua dipindah otomatis ke unit M75 lain yang kosong, dan pelanggannya tidak perlu tahu. Satu tidak punya pengganti. Reservasi itu muncul di **Perlu perhatian** di Hari ini, lengkap dengan tombol WhatsApp ke pelanggan. Di halaman reservasinya, pelanggan melihat pemberitahuan dan memilih Ganti jadwal, Tetap datang, atau Batalkan.

Sorenya, seorang pengunjung datang tanpa reservasi. Operator melihat di papan unit bahwa DeathAdder V3 Pro "aman dipinjamkan", lalu menekan **Pinjamkan**. Setelah pengunjung selesai, operator menekan **Selesai dipakai**. Kalau lupa, unit itu kembali Tersedia sendiri setelah toko tutup.

## 2. Tujuan, non-tujuan, anti-tujuan

**Tujuan**
- Papan status unit demo di Hari ini (`/operator`), diperbarui secara realtime (O1 bagian unit, O6).
- Operator bisa mengubah status unit menjadi Tersedia, Dipakai (walk-in), atau Diservis, dan memberi catatan. Setiap perubahan tercatat di riwayat unit (O5, PRD §11.1 poin 6).
- Status Diservis wajib disertai perkiraan selesai. Unit itu tidak bisa direservasi sampai perkiraan tersebut, dan aturan ini dijaga database (R6, O5, PRD §11.1 poin 1).
- Reservasi yang terdampak servis dipindah otomatis ke unit lain dengan varian yang sama. Kalau tidak ada pengganti, operator diberi peringatan dan pelanggan diberi pilihan (R6, U2).
- Operator melihat unit mana yang aman dipinjamkan ke pengunjung tanpa reservasi (R9).

**Non-tujuan (dikerjakan di bagian lain)**
- 1C-4: halaman showroom publik dan status unit realtime untuk tamu (S1–S5).
- 1E: pemilik menambah, mengubah, dan mempensiunkan unit lewat dashboard.
- Email pemberitahuan R6 ke pelanggan. Pengiriman email dipasang saat deploy, sama seperti 1C-1 dan 1C-2.
- Kotak notifikasi di aplikasi (U7, P1) dan notifikasi push (Fase 3).
- Servis yang dijadwalkan untuk nanti, misalnya "servis mulai besok pagi". Servis selalu mulai saat operator menandainya.
- Mencatat siapa peminjam walk-in atau berapa lama ia memakai unit.
- Membatasi meja untuk walk-in. Reservasi tetap didahulukan (R9).
- Memindahkan reservasi ke jam lain. Ubah jadwal tetap lewat batal lalu pesan baru (R5).

**Anti-tujuan**
- Unit yang bisa direservasi di dalam masa servisnya, lewat jalur apa pun: web, aplikasi Expo nanti, perubahan langsung oleh pemilik, atau dua orang yang menekan tombol di detik yang sama.
- Reservasi yang kehilangan unit tanpa muncul di peringatan operator.
- Pemberitahuan di halaman pelanggan yang tetap tampil padahal unitnya sudah kembali, atau pilihan Tetap datang padahal tidak ada unit lain yang tersisa.
- Status walk-in yang menyala selamanya karena operator lupa mengembalikannya.
- Operator yang bisa mempensiunkan atau menghapus unit.
- Tombol yang tampil padahal pasti ditolak database.

## 3. Batasan

- Semua Global Constraints Fase 0, 1A, 1B, 1C-1, dan 1C-2 tetap berlaku. Di antaranya: Bahasa Indonesia, RLS di semua tabel, secret key tidak pernah dipakai di web, target sentuh 44 px, tanpa scroll horizontal dari 360 px, dan menghormati mode kurangi gerakan.
- Status unit hanya diubah operator lewat fungsi database (PRD §11.2). Pemindahan reservasi terdampak juga berjalan di database, supaya aplikasi Expo (Fase 3) mendapat aturan yang sama.
- Waktu mengikuti WIB, seperti di 1C-1 dan 1C-2.
- Logika keadaan unit, jendela "aman dipinjamkan", dan teks galat ditulis di `packages/shared`.
- Realtime sampai ke perangkat lain dalam ±5 detik (PRD §13).

## 4. Pendekatan yang dipertimbangkan

**Pembagian sisa Fase 1C** (dipilih pemilik produk, 28 November 2026)

| Pilihan | Keterangan |
|---|---|
| **Pecah, unit dulu (dipilih)** | 1C-3 berisi unit, servis, dan walk-in, bagian database yang paling berisiko. Halaman showroom menyusul di 1C-4, saat status unit sudah bisa diubah operator dan realtime-nya bisa langsung dites. |
| Satu fase | Selesai dalam satu putaran, tetapi rencananya sekitar 10 tugas dan review akhirnya besar. |
| Showroom dulu | Cepat terlihat, tetapi status unit di showroom diam karena operator belum bisa mengubahnya. |

**Menjaga masa servis di database** (dipilih pemilik produk, 28 November 2026)

| Pilihan | Keterangan |
|---|---|
| **A. Tabel pemakaian unit (dipilih)** | Tabel `demo_unit_occupancy` berisi setiap pemakaian unit: item reservasi aktif dan masa servis. Isinya disalin otomatis lewat trigger. Satu exclusion constraint menolak semua bentrok, termasuk saat dua aksi terjadi bersamaan. |
| B. Trigger dan kunci | Masa servis hanya di `demo_unit_blocks`. Setiap jalur mengecek bentrok dan memasang kunci per unit. Lebih sedikit tabel, tetapi satu jalur yang lupa memasang kunci bisa meloloskan bentrok. PRD §11.1 juga meminta constraint. |
| Servis tetap status saja | Ditolak. Slot unit tertutup sampai operator ingat menandai Tersedia, padahal perilaku yang disetujui membuka slot setelah perkiraan selesai. |

**Tempat proses R6** (keputusan penyusun) **[Usulan]**

| Pilihan | Keterangan |
|---|---|
| **Trigger pada perubahan status unit (dipilih penyusun)** | Pemindahan dan pemulihan reservasi berjalan setiap kali status atau perkiraan selesai sebuah unit berubah, dari jalur mana pun. Perubahan langsung oleh pemilik (dan dashboard 1E nanti), data contoh, dan tes mengikuti aturan yang sama. |
| Hanya di fungsi operator | Lebih mudah dibaca, tetapi pemilik yang mengubah tabel langsung, atau mempensiunkan unit, melewati aturan R6 tanpa peringatan. |

**Letak papan unit** (keputusan penyusun) **[Usulan]**

| Pilihan | Keterangan |
|---|---|
| **Di Hari ini, setelah linimasa (dipilih penyusun)** | Sesuai O1. Linimasa reservasi tetap paling atas karena paling sering dipakai. Kepala halaman diberi tautan lompat "Papan unit". |
| Halaman terpisah | Hari ini lebih pendek, tetapi O1 meminta papan unit ada di Hari ini. |

## 5. Halaman dan perilaku

### 5.1 Keadaan unit

Kolom `demo_units.status` tetap berisi `available`, `in_use`, `servicing`, atau `retired`. Yang tampil ke operator adalah **keadaan**, dihitung oleh fungsi bersama di `packages/shared` dari status, perkiraan servis, reservasi hari ini, dan jam buka.

| Keadaan | Syarat | Teks di papan |
|---|---|---|
| Diservis | status `servicing`, perkiraan selesai masih di depan | "Diservis sampai Min, 29 Nov · 15.00" |
| Diservis, lewat perkiraan | status `servicing`, perkiraan selesai sudah lewat | "Diservis · lewat perkiraan (Min, 29 Nov · 15.00)" |
| Diservis, tanpa perkiraan | status `servicing`, perkiraan kosong (lihat §5.4) | "Diservis · belum ada perkiraan" |
| Dipakai walk-in | status `in_use` | "Dipakai walk-in sejak 14.05" |
| Dipakai sesi | status `available`, unit ini ada di reservasi Check-in, dan sekarang masih di dalam waktu sesinya | "Dipakai sesi L2D-H7K3QX9P" |
| Sesi lewat waktu | status `available`, unit ini ada di reservasi Check-in yang sesinya sudah berakhir tetapi belum ditandai Selesai **[Usulan]** | "Sesi L2D-H7K3QX9P lewat waktu, belum ditandai Selesai" |
| Tersedia, aman dipinjamkan | status `available`, toko sedang buka, dan unit ini tidak dipakai reservasi aktif atau servis di jendela pinjam (§5.5) | "Tersedia · aman dipinjamkan" |
| Tersedia, dipesan | status `available`, ada reservasi aktif di jendela pinjam | "Tersedia · dipesan 14.30" |
| Tersedia | status `available`, toko sedang tutup | "Tersedia" |

- "Dipakai sesi" tidak disimpan di database. Keadaan ini dihitung dari reservasi Check-in, jadi operator tidak perlu menandai unit dua kali. Kalau unit berstatus `in_use` dan juga ada di sesi Check-in, yang tampil "Dipakai walk-in".
- "Sesi lewat waktu" mengingatkan operator menekan Selesai di linimasa. Unit dalam keadaan ini tidak dianggap aman dipinjamkan, karena pelanggannya mungkin masih memegangnya. Penutupan otomatis R12 tetap baru berjalan dua jam setelah toko tutup. **[Usulan]**
- Unit pensiun tidak tampil di papan.
- Setiap keadaan memakai ikon dan teks, tidak hanya warna.

### 5.2 Papan unit di Hari ini

```
Unit demo · Meja Kontrol          Meja dipesan: sekarang 2 dari 3 · berikutnya 3 dari 3
DM-M-001  VortexSeries Ignix F1 · White       Tersedia · aman dipinjamkan    [Pinjamkan]
DM-M-003  Logitech G Pro X Superlight 2 · White   Dipakai walk-in sejak 14.05 [Selesai dipakai]
DM-K-001  PressPlay Essential 75 HE · Smokey Black   Dipakai sesi L2D-H7K3QX9P
DM-K-002  Royal Kludge M75 · Viridian · Black   Tersedia · dipesan 14.30
DM-K-003  Royal Kludge M75 · Fast Silver · Blue   Diservis · lewat perkiraan (13.00)
                                                  [Tandai tersedia]  Perpanjang →
```

- Bagian **Unit demo** ada di Hari ini setelah linimasa, dengan `id="unit"`. Kepala halaman mendapat tautan lompat "Papan unit". **[Usulan]**
- Unit dikelompokkan per area demo, diurutkan menurut kode. Hanya area yang punya unit yang tampil.
- Setiap kelompok area yang bisa direservasi menampilkan jumlah meja yang dipesan di slot sekarang dan slot berikutnya, dibanding kapasitasnya. Angka ini hanya menghitung reservasi Terjadwal dan Check-in. **[Usulan]**
- Kode unit adalah tautan ke halaman unit (§5.3).
- Tombol cepat **[Usulan]**:
  - **Pinjamkan** pada unit yang aman dipinjamkan: status menjadi `in_use`;
  - **Selesai dipakai** pada unit Dipakai walk-in: status menjadi `available`;
  - **Tandai tersedia** pada unit Diservis yang lewat perkiraan atau tanpa perkiraan, ditambah tautan **Perpanjang** ke halaman unit.
- Tombol cepat bekerja tanpa dialog konfirmasi, sama seperti aksi di linimasa 1C-2. Salah tekan bisa dibalik dengan tombol lawannya. **[Usulan]**
- Unit yang dipesan di jendela pinjam tidak mendapat tombol Pinjamkan. Operator tetap bisa menandainya Dipakai dari halaman unit, karena status ini tidak membatalkan reservasi (R9).
- Kalau database menolak, pesan tampil di dekat tombol dan data dimuat ulang, seperti di 1C-2.

### 5.3 Halaman unit `/operator/unit/[kode]`

```
DM-K-003 · Royal Kludge M75 · Fast Silver (linear) · Blue · Meja Kontrol
Diservis · lewat perkiraan (Sab, 28 Nov · 13.00)

Ubah status
  ( ) Tersedia   ( ) Dipakai walk-in   (•) Diservis
  Perkiraan selesai  [ 29/11/2026 ] [ 15.00 ]  WIB
  Catatan (opsional) [ Switch macet, tunggu kiriman      ]
  [Simpan]

Reservasi unit ini
  Min, 29 Nov · 11.00–11.30  L2D-F6W859E4  Terjadwal
Riwayat
  Sab, 28 Nov · 13.02  Tersedia → Diservis s/d 29 Nov 15.00 · "Switch macet" · Dewi
```

**Ubah status**
- Pilihan: Tersedia, Dipakai walk-in, atau Diservis.
- Diservis wajib disertai perkiraan selesai, berupa tanggal dan jam WIB. **[Usulan]**
  - Bawaannya jam tutup hari ini. Kalau toko sudah tutup atau tutup hari ini, bawaannya jam tutup hari buka berikutnya.
  - Perkiraan harus di masa depan, paling jauh 30 hari dari sekarang.
- Unit yang sudah Diservis bisa diubah perkiraannya: dimundurkan (perpanjang) atau dimajukan.
- Catatan opsional, paling banyak 200 karakter. Catatan hanya bisa dibaca staf. Menyimpan catatan tanpa mengubah status juga dicatat di riwayat.
- Setelah disimpan, halaman menampilkan ringkasan dari database, misalnya:
  - "Unit DM-K-003 diservis sampai Min, 29 Nov · 15.00."
  - "2 reservasi dipindah ke unit lain: L2D-… (DM-K-006), L2D-… (DM-K-006). Siapkan unit penggantinya."
  - "1 reservasi belum dapat unit: L2D-…. Hubungi pelanggannya." Kode reservasi menjadi tautan ke detail operator.
  - Saat servis selesai lebih cepat: "1 reservasi dapat unitnya lagi: L2D-…."

**Reservasi unit ini**
- Reservasi Terjadwal dan Check-in yang memakai unit ini, mulai dari sekarang sampai batas hari reservasi (`max_days_ahead`), diurutkan menurut waktu.
- Reservasi yang kehilangan unit ini karena servis juga tampil, ditandai "belum dapat unit".

**Riwayat**
- 20 perubahan terakhir: waktu, status lama dan baru, perkiraan selesai, catatan, dan nama staf. Perubahan oleh sistem ditulis "Sistem".

**Lain-lain**
- Kode yang tidak ada menghasilkan 404 "Unit demo tidak ditemukan".
- Unit pensiun menampilkan "Unit ini sudah pensiun." tanpa formulir.
- Halaman ini tidak berlangganan realtime. Setelah simpan, halaman dimuat ulang dari server, sama seperti detail reservasi 1C-2. **[Usulan]**

### 5.4 Servis dan reservasi terdampak (R6)

**Masa servis**
- Masa servis sebuah unit dimulai saat unit ditandai Diservis dan berakhir di perkiraan selesai. Selama masa itu, unit tidak bisa ditugaskan ke reservasi mana pun.
- Setelah perkiraan lewat, slot unit terbuka lagi walaupun statusnya masih Diservis. Papan menampilkan "lewat perkiraan" dan Perlu perhatian mengingatkan operator (§5.6).
- Unit yang ditandai Diservis tanpa perkiraan, yang hanya mungkin lewat perubahan langsung di tabel oleh pemilik atau data contoh, dianggap diservis tanpa batas: semua slotnya tertutup sampai perkiraan diisi atau unit ditandai Tersedia. **[Usulan]**
- Unit yang dipensiunkan pemilik diproses dengan aturan yang sama, sebagai masa tanpa batas. Reservasi yang memakai unit itu dipindah atau ditandai belum dapat unit. **[Usulan]**

**Saat masa servis dimulai atau diperpanjang**
1. Reservasi terdampak adalah item reservasi aktif (Terjadwal atau Check-in) pada unit itu yang waktunya jatuh di bagian masa servis yang baru tertutup. Ini termasuk sesi Check-in yang sedang berjalan, dan reservasi Terjadwal yang sudah mulai karena pelanggannya terlambat.
2. Setiap item dicoba dipindah ke unit pengganti: varian sama, area sama, belum pensiun, dan tidak dipakai reservasi atau servis lain di jam itu. Kalau ada beberapa, dipilih kode unit terkecil.
   - Untuk sesi yang belum mulai, unit `in_use` boleh menjadi pengganti, seperti aturan 1C-1.
   - Untuk sesi yang sedang berjalan, pengganti harus berstatus `available`, karena unitnya harus bisa langsung diserahkan. Unit yang sedang dipegang pengunjung walk-in tidak dipilih. **[Usulan]**
3. Kalau berhasil, item memakai unit pengganti. Pelanggan tidak diberi tahu (R6), dan halaman reservasinya menampilkan kode unit yang baru. Untuk sesi yang sedang berjalan, ringkasan di halaman unit memberi tahu operator unit mana yang harus diserahkan.
4. Kalau gagal, item ditandai **belum dapat unit**. Unit lamanya dicatat, supaya bisa dipulihkan. Item seperti ini tidak memegang unit mana pun.
5. Reservasinya tetap Terjadwal atau Check-in, dan kursi mejanya tetap dipegang.

**Memperpanjang perkiraan** **[Usulan]**
- Kalau perkiraan lama masih di depan, masa servis yang sama diperpanjang.
- Kalau perkiraan lama sudah lewat, masa servis baru dimulai dari sekarang. Reservasi yang masuk di sela waktu antara perkiraan lama dan sekarang tidak ikut terdampak mundur.

**Saat masa servis selesai lebih cepat atau dimajukan**
- Masa servis yang selesai (unit ditandai Tersedia atau Dipakai) langsung berhenti menutup unit. Riwayatnya tetap disimpan. Dengan begitu sesi yang sedang berjalan bisa kembali ke unit lamanya, misalnya kalau operator salah menekan Diservis lalu langsung menandai Tersedia. **[Usulan]**
- Item yang belum dapat unit karena unit ini dicoba dipulihkan, mulai dari unit lamanya, lalu unit lain dengan varian dan area yang sama. Ini berlaku untuk item yang reservasinya masih aktif dan sesinya belum berakhir, termasuk sesi yang sedang berjalan. **[Usulan]**
- Yang berhasil kembali normal, dan pemberitahuan di halaman pelanggan hilang.
- Item yang sudah dilepas pelanggan lewat Tetap datang tidak dipulihkan, karena sudah tidak ada.

**Cari unit lagi**
- Operator bisa menekan **Cari unit lagi** pada reservasi yang belum dapat unit, misalnya setelah ada pelanggan lain yang membatalkan. Pencarian memakai aturan pengganti di atas. **[Usulan]**

**Kalau pelanggan tidak memilih**
- Reservasi tetap Terjadwal dan tetap tampil di Perlu perhatian sampai pelanggan memilih, operator membatalkannya dengan alasan, atau unitnya pulih.
- Reservasi itu tetap bisa di-check-in. Item yang belum dapat unit tampil jelas di linimasa, supaya operator tahu apa yang tidak bisa disiapkan.

### 5.5 Walk-in (R9)

- Operator menandai unit Dipakai walk-in lewat tombol **Pinjamkan** atau halaman unit. Status ini tidak membatalkan dan tidak memindahkan reservasi apa pun.
- **Jendela pinjam** adalah sisa slot yang sedang berjalan ditambah slot berikutnya, mengikuti kisi slot jam buka hari ini (durasi `session_minutes`). Kalau slot sekarang adalah slot terakhir, jendela berakhir di jam tutup. Di luar jam buka tidak ada jendela pinjam.
- Unit **aman dipinjamkan** kalau statusnya `available` dan tidak ada reservasi aktif atau masa servis yang menyentuh jendela pinjam.
- Karena reservasi baru paling cepat 60 menit sebelum sesi (`min_lead_minutes`), unit yang aman dipinjamkan tidak akan tiba-tiba dipesan orang di dalam jendela itu. Kalau angka itu diubah pemilik menjadi lebih kecil dari panjang jendela, keadaan "aman" hanya berlaku saat halaman dimuat. Realtime memperbaruinya kalau ada reservasi baru.
- **Pengembalian otomatis:** unit yang masih Dipakai walk-in dikembalikan ke Tersedia oleh job database setelah jam tutup hari ia dipinjamkan. Kalau hari itu toko tutup, unit dikembalikan setelah tengah malam WIB. Riwayatnya dicatat sebagai "Sistem" dengan catatan "Dikembalikan otomatis setelah toko tutup." **[Usulan]**

### 5.6 Peringatan di sisi operator

**Perlu perhatian di Hari ini**

```
⚠ Perlu perhatian
  Reservasi belum dapat unit (1)
    Min, 29 Nov · 11.00  Sinta Maharani · WA 0813-…   L2D-F6W859E4
    Royal Kludge M75 · Fast Silver · Blue — unit DM-K-003 diservis
    [Cari unit lagi]  Detail →
  Servis perlu dicek (1)
    DM-H-002  HyperX Cloud II · Black-Red · belum ada perkiraan   [Tandai tersedia]  Perpanjang →
```

- Bagian ini ada di bawah kolom kode dan di atas Perlu dikoreksi. Bagian ini hanya tampil kalau ada isinya.
- **Reservasi belum dapat unit:** semua reservasi aktif yang sesinya belum berakhir dan punya item belum dapat unit, dari tanggal berapa pun, diurutkan menurut waktu mulai.
  - Untuk sesi yang belum mulai, tautan WhatsApp di baris ini sudah berisi pesan siap kirim, misalnya "Halo Sinta, ini LANTAI DUA. Unit demo Royal Kludge M75 · Fast Silver · Blue untuk reservasi L2D-F6W859E4 (Min, 29 Nov · 11.00) sedang diservis dan belum ada penggantinya. Lu bisa pilih ganti jadwal, tetap datang, atau batal di sini: <tautan halaman reservasi>". Email baru dikirim setelah deploy. **[Usulan]**
  - Untuk sesi yang sudah mulai, barisnya diberi label "Sedang berjalan", dan tautan WhatsApp-nya biasa tanpa pesan siap kirim. Pelanggannya kemungkinan sudah di toko. **[Usulan]**
- **Servis perlu dicek:** unit Diservis yang sudah lewat perkiraan atau belum punya perkiraan.

**Linimasa dan detail reservasi operator**
- Item yang belum dapat unit tampil "⚠ Royal Kludge M75 · Fast Silver · Blue · belum dapat unit (DM-K-003 diservis)".
- Detail reservasi operator juga menampilkan tombol **Cari unit lagi** untuk reservasi seperti itu.

### 5.7 Sisi pelanggan

**Detail `/akun/reservasi/[kode]`**

```
⚠ Unit demo Royal Kludge M75 · Fast Silver (linear) · Blue sedang diservis sampai
  Min, 29 Nov 2026 · 15.00 WIB, dan unit penggantinya belum ada.
  [Ganti jadwal]  [Tetap datang tanpa unit ini]  [Batalkan reservasi]
```

- Pemberitahuan tampil kalau reservasi Terjadwal punya item yang belum dapat unit. Kalau masa servisnya tanpa batas, kalimatnya "sedang diservis, dan unit penggantinya belum ada."
- Ketiga tombol di bawah hanya tampil sebelum sesi mulai, karena database menolak pilihan itu setelahnya. Setelah sesi mulai, pemberitahuan tampil tanpa tombol, dengan tambahan "Staf toko akan membantu di lokasi." **[Usulan]**
- Item itu tampil di daftar unit dengan teks "Unit belum tersedia" sebagai ganti kode unit.
- **Ganti jadwal:** reservasi dibatalkan, lalu formulir `/reservasi/baru` terbuka dengan varian yang sama (`?varian=…`), termasuk varian yang unitnya diservis (R5, R6).
- **Tetap datang tanpa unit ini:** item yang belum dapat unit dilepas dari reservasi. Pilihan ini hanya tampil kalau masih ada minimal satu item yang punya unit.
- **Batalkan reservasi:** reservasi dibatalkan.
- Ketiga tombol memakai dialog konfirmasi yang sama dengan tombol batal 1C-1, karena tidak bisa dibalik.
- Reservasi yang punya item belum dapat unit boleh dibatalkan pelanggan sampai sesi mulai, walaupun batas batal biasanya 60 menit sebelum sesi. Alasannya, ini kesalahan toko.

**Reservasi saya dan ringkasan Akun**
- Kartu reservasi yang punya item belum dapat unit menampilkan "⚠ Perlu tindakan: unit diservis". **[Usulan]**

**Tidak berubah**
- Pelanggan tidak menerima pembaruan realtime.
- Reservasi yang unitnya berhasil dipindah tidak menampilkan pemberitahuan apa pun.

### 5.8 Formulir reservasi `/reservasi/baru`

Aturan 1C-1 untuk varian yang diservis berubah, karena servis sekarang punya batas waktu:
- Varian yang semua unitnya diservis **dengan** perkiraan tetap bisa dipilih di daftar **+ Tambah**, dengan label "Diservis sampai Min, 29 Nov · 15.00" (perkiraan yang paling awal). Slot sebelum unitnya kembali nonaktif dengan alasan yang sudah ada, "Unit demo <nama> sedang diservis". **[Usulan]**
- Varian yang semua unitnya diservis **tanpa** perkiraan tetap seperti 1C-1: nonaktif di daftar dengan label "Sedang diservis", dan semua slotnya nonaktif.
- Alasan slot mengikuti urutan 1C-1. "Unit demo <nama> sedang diservis" dipakai kalau semua unit varian itu sedang dalam masa servis di jam tersebut. Kalau sebagian dipakai reservasi lain, alasannya "Unit demo <nama> sudah dipesan di jam ini".

### 5.9 Realtime

- `demo_units` dan `reservation_items` dimasukkan ke publikasi `supabase_realtime`, di samping `reservations` dari 1C-2.
- Hari ini berlangganan ketiga tabel itu dengan pola 1C-2: setiap perubahan memicu `router.refresh()` setelah jeda sekitar 1 detik, dan penanda koneksi yang sama.
- Pemindahan unit mengubah `reservation_items` tanpa mengubah `reservations`, jadi langganan `reservation_items` dibutuhkan supaya tab operator lain ikut berubah.
- RLS berlaku. Tamu memang boleh membaca `demo_units`, dan langganan publik dipakai di 1C-4. Di 1C-3 belum ada halaman publik yang berlangganan.
- `demo_unit_blocks`, `demo_unit_occupancy`, dan `demo_unit_events` tidak dipublikasikan.

## 6. Data dan database

### 6.1 Perubahan skema

**`demo_units`** (kolom baru)
- `service_until timestamptz`: perkiraan selesai servis. Kosong kalau status bukan `servicing`. Kosong dengan status `servicing` berarti servis tanpa batas (§5.4). Check: status bukan `servicing` → kolom ini kosong.
- `status_changed_at timestamptz not null default now()`: kapan status terakhir berubah, untuk "Dipakai walk-in sejak 14.05" dan pengembalian otomatis.
- Kedua kolom terbaca publik lewat policy yang sudah ada, karena dipakai showroom di 1C-4. Isinya bukan data pribadi.

**`demo_unit_blocks`** (baru; PRD §11)
- Satu baris untuk setiap masa servis atau pensiun: `unit_id`, `period tstzrange` (batas atas kosong untuk masa tanpa batas), jenis (`service` atau `retired`), pelaku, waktu dibuat dan diubah.
- Batas atas diubah saat servis diperpanjang (selama perkiraan lama belum lewat), dimajukan, atau selesai. Perpanjangan setelah perkiraan lewat membuat baris baru yang mulai dari sekarang (§5.4). Baris lama tetap ada sebagai riwayat.
- Ditulis hanya oleh trigger pada `demo_units`. Staf bisa membaca. Tidak ada policy tulis untuk siapa pun. **[Usulan]**

**`demo_unit_occupancy`** (baru)
- Satu baris untuk setiap pemakaian unit: `unit_id`, `period`, dan tepat satu sumber, yaitu id item reservasi atau id blok.
- Exclusion constraint `(unit_id with =, period with &&)` menolak bentrok item dengan item, item dengan blok, dan blok dengan blok.
- Baris item ada selama item aktif dan punya unit.
- Baris blok ada selama bloknya belum selesai, termasuk blok yang perkiraannya sudah lewat tetapi unitnya masih Diservis. Saat unit keluar dari status `servicing` atau `retired`, baris bloknya dihapus dari tabel ini. Riwayatnya tetap di `demo_unit_blocks`. Masa lalu tidak perlu dijaga, karena reservasi baru tidak bisa dibuat untuk jam yang sudah lewat. **[Usulan]**
- Dijaga trigger pada `reservation_items` dan `demo_unit_blocks`. Tidak terbuka lewat API sama sekali.

**`demo_unit_events`** (baru; PRD §11, §11.1 poin 6)
- `unit_id`, status lama, status baru, perkiraan selesai, catatan, pelaku (kosong untuk sistem), waktu.
- Satu baris untuk setiap perubahan status atau perkiraan selesai, dari jalur mana pun, termasuk perubahan langsung oleh pemilik dan job database. Ditambah satu baris untuk setiap catatan tanpa perubahan status.
- Staf bisa membaca. Tidak ada policy tulis.

**`reservation_items`**
- `unit_id` boleh kosong.
- Kolom baru `lost_unit_id uuid` (referensi `demo_units`): unit yang hilang karena servis atau pensiun.
- Check: tepat satu dari `unit_id` dan `lost_unit_id` terisi.
- Trigger validasi 1C-1 (unit milik varian) hanya berjalan kalau `unit_id` terisi.
- Exclusion constraint 1C-1 pada tabel ini tetap ada.

**Publikasi realtime:** `demo_units` dan `reservation_items` (§5.9).

**Data yang sudah ada:** unit yang sudah berstatus `servicing` saat migrasi (DM-K-003 dan DM-H-002 di database dev) tidak diberi perkiraan. Keduanya menjadi servis tanpa batas dan muncul di "Servis perlu dicek", supaya operator mengisi perkiraan yang sebenarnya. **[Usulan]**

### 6.2 Cara aturan dijaga

1. **Satu sumber kebenaran untuk status:** `demo_units.status` dan `demo_units.service_until`. Trigger pada tabel ini berjalan setiap kali salah satunya berubah, dari jalur mana pun, termasuk saat baris unit baru disisipkan dengan status `servicing` atau `retired`:
   - menghitung masa yang baru tertutup atau baru terbuka;
   - memindahkan atau menandai item terdampak (§5.4), sebelum blok baru disalin ke `demo_unit_occupancy`, supaya constraint terpenuhi;
   - memulihkan item saat masa servis memendek atau selesai;
   - menulis baris `demo_unit_events`;
   - mengisi `status_changed_at` kalau status berubah.
2. **Validasi di trigger yang sama**, supaya berlaku juga untuk pemilik:
   - `service_until` yang baru diisi harus di masa depan;
   - unit yang dikembalikan dari `retired` mengakhiri blok pensiunnya.
3. **Bentrok bersamaan** dijaga exclusion constraint `demo_unit_occupancy`. Kalau `create_reservation` dan servis berjalan bersamaan pada unit yang sama, salah satunya gagal dengan pelanggaran constraint:
   - di `create_reservation`, galatnya dipetakan ke `unit_taken`, seperti bentrok unit di 1C-1;
   - di proses servis, unit pengganti yang ternyata baru terpakai dilewati, lalu kandidat berikutnya dicoba. Kalau tidak ada, item ditandai belum dapat unit.
4. **Reservasi yang diaktifkan lagi** oleh staf (misalnya Tidak datang kembali ke Check-in) pada unit yang sedang diservis ditolak dengan `slot_conflict`, karena barisnya tidak bisa masuk ke `demo_unit_occupancy`. Teks galat 1C-2 yang sudah ada dipakai.

### 6.3 Fungsi baru

| Fungsi | Untuk siapa | Isi |
|---|---|---|
| `staff_set_unit_status(p_code text, p_status demo_unit_status, p_until timestamptz default null, p_note text default null)` | staf aktif | Mengunci baris unit, memeriksa aturan di bawah, lalu mengubah `demo_units`. Mengembalikan ringkasan: reservasi yang dipindah (kode, waktu mulai, unit baru), yang belum dapat unit (kode, waktu mulai), dan yang pulih (kode, waktu mulai). |
| `staff_retry_lost_units(p_code text)` | staf aktif | Mencari unit untuk item belum dapat unit pada reservasi itu (§5.4). Mengembalikan jumlah item yang berhasil. |
| `keep_reservation_without_lost(p_code text)` | pelanggan pemilik reservasi | Melepas item belum dapat unit dari reservasi Terjadwal yang sesinya belum mulai. |
| `release_walk_in_units()` | job `pg_cron`, dan `service_role` untuk tes | Pengembalian otomatis §5.5. Mengembalikan jumlah unit yang diubah. |
| `unit_history(p_code text)` | staf aktif | 20 baris riwayat terakhir dengan nama staf pelaku. `security definer`, karena operator tidak bisa membaca `profiles` staf lain. **[Usulan]** |

**Aturan `staff_set_unit_status`**
- Hanya staf aktif (`not_staff`). Kode unit yang tidak ada menghasilkan `not_found`. Unit pensiun menghasilkan `unit_retired`.
- `p_status = retired` ditolak (`invalid_transition`). Mempensiunkan unit adalah hak pemilik (1E).
- `p_status = servicing` wajib disertai `p_until` (`until_required`), di masa depan (`until_past`), dan paling jauh 30 hari dari sekarang (`until_too_far`).
- Status lain mengabaikan `p_until` dan mengosongkan `service_until`.
- Catatan setelah spasi di awal dan akhir dibuang paling banyak 200 karakter (`note_too_long`).
- Status dan perkiraan yang sama, tanpa catatan, tidak mengubah apa pun dan tidak menulis riwayat.

**Aturan `keep_reservation_without_lost`**
- Galat: `not_found` (bukan milik pemanggil), `not_cancellable` (bukan Terjadwal atau sesi sudah mulai), `nothing_lost` (tidak ada item belum dapat unit), `nothing_left` (semua item belum dapat unit).

**Job `pg_cron`**
- `release_walk_in_units()` dijadwalkan setiap 15 menit sebagai job `lepas-unit-walk-in`. **[Usulan]**
- `reservation_ops_check()` dari 1C-2 diperluas untuk melaporkan job ini dan publikasi `demo_units` serta `reservation_items`.

Semua fungsi memakai `set search_path = ''`. Hak `execute` dicabut dari `public` dan `anon`, lalu diberikan hanya kepada peran yang disebut. Galat memakai `raise exception '<kode>' using errcode = 'P0001'`, lalu dipetakan ke teks di `packages/shared`.

### 6.4 Perubahan pada fungsi yang sudah ada

- `plan_reservation`: unit dianggap kosong kalau tidak ada baris `demo_unit_occupancy` yang tumpang tindih. Syarat status `available` atau `in_use` diganti aturan ini. Alasan `unit_servicing` dipakai kalau semua unit varian itu tertutup masa servis di jam tersebut. Urutan alasan lain tidak berubah.
- `reservable_variants`:
  - `assignable_units` = unit yang tidak sedang diservis tanpa batas;
  - `servicing_units` = unit berstatus `servicing`;
  - kolom baru `servicing_until` = perkiraan paling awal kalau semua unit varian itu diservis dengan perkiraan, selain itu kosong.

  Bentuk hasil fungsi berubah, jadi fungsi ini dibuat ulang.
- `cancel_reservation`: batas 60 menit tidak berlaku untuk reservasi yang punya item belum dapat unit. Reservasi tetap harus Terjadwal dan belum mulai.
- `create_reservation`: pelanggaran constraint `demo_unit_occupancy` dipetakan ke `unit_taken`.
- `staff_set_reservation_status`: tidak berubah. Pelanggaran constraint baru tertangkap oleh pemetaan `slot_conflict` yang sudah ada.

### 6.5 Kode bersama `packages/shared`

Semuanya fungsi murni yang dites dengan Vitest:
- keadaan unit (§5.1) dari unit, reservasi hari ini, pengaturan, jam buka, dan waktu sekarang;
- jendela pinjam (§5.5) dan jumlah meja dipesan di slot sekarang dan berikutnya;
- perkiraan selesai bawaan (§5.3) dan batas 30 hari;
- teks galat untuk fungsi baru;
- teks pemberitahuan pelanggan dan pesan WhatsApp siap kirim (§5.6, §5.7);
- pembacaan baris unit, riwayat, dan item belum dapat unit menjadi tipe aplikasi.

### 6.6 Data contoh

- Unit demo ditambah dari 10 menjadi 15, sesuai PRD §15. Lima unit baru adalah unit kedua dari varian yang sudah ada, supaya pemindahan R6 bisa dicoba dengan data contoh. Usulannya: Ignix F1 · White, DeathAdder V3 Pro · Black, Essential 75 HE · Smokey Black, M75 · Fast Silver · Blue, dan Kumo GS1X Pro · Hitam. **[Usulan]**
- HyperX Cloud II tetap satu unit dan tetap Diservis, karena tes 1C-1 memakainya sebagai varian yang semua unitnya diservis.

## 7. Tampilan

- Mengikuti design system dan `DashboardShell` yang sudah ada. Papan unit memakai chip keadaan dengan ikon dan teks, dan kode unit memakai huruf mono.
- Dirancang untuk HP lebih dulu. Di layar sempit, baris unit menumpuk: kode dan nama di atas, keadaan dan tombol di bawah.
- Tombol Pinjamkan memakai aksen demo. Selesai dipakai dan Tandai tersedia memakai gaya sekunder.
- Peringatan memakai warna dan ikon `warning` yang sama dengan Perlu dikoreksi.
- Formulir ubah status memakai radio dan kolom tanggal serta jam bawaan browser. Kolom perkiraan hanya tampil kalau Diservis dipilih.
- Tidak ada gerak khas baru.

## 8. Kriteria selesai

**Tes database**
- Constraint `demo_unit_occupancy`:
  - reservasi untuk jam di dalam masa servis ditolak, lewat `create_reservation` maupun penyisipan langsung;
  - masa servis yang dibuat bersamaan dengan reservasi pada unit dan jam yang sama tidak pernah menghasilkan keduanya;
  - reservasi untuk jam setelah perkiraan selesai diterima, walaupun status unit masih Diservis.
- Saat servis dimulai:
  - item terdampak dipindah ke unit kosong dengan varian dan area sama;
  - item tanpa pengganti ditandai belum dapat unit dan tidak memegang unit;
  - item di luar masa servis tidak tersentuh;
  - reservasi tetap aktif dan kursinya tetap dipegang.
- Sesi Check-in yang sedang berjalan hanya dipindah ke unit `available`, tidak ke unit yang Dipakai walk-in.
- Perpanjangan hanya memproses bagian masa yang baru tertutup. Perpanjangan setelah perkiraan lewat mulai dari sekarang dan tidak menyentuh reservasi di sela waktunya.
- Servis yang dimajukan atau diakhiri memulihkan item belum dapat unit, mulai dari unit lamanya.
- Salah tekan Diservis lalu Tersedia pada unit yang sedang dipakai sesi Check-in mengembalikan sesi itu ke unit lamanya.
- Perubahan status oleh pemilik langsung di tabel menjalankan aturan yang sama dan menulis riwayat. Pensiun memproses reservasi terdampak.
- Status `servicing` tanpa perkiraan menutup semua slot unit itu.
- `staff_set_unit_status`:
  - menolak tanpa perkiraan, perkiraan lewat, perkiraan lebih dari 30 hari, catatan terlalu panjang, dan `retired`;
  - menolak pelanggan, tamu, dan staf nonaktif;
  - mengembalikan ringkasan yang cocok dengan isi database;
  - setiap perubahan dan setiap catatan menghasilkan satu baris riwayat.
- `staff_retry_lost_units` menemukan unit yang baru kosong.
- `keep_reservation_without_lost`: melepas item yang belum dapat unit dan menolak keempat galatnya.
- `cancel_reservation` menerima reservasi dengan item belum dapat unit 30 menit sebelum sesi, dan tetap menolak reservasi biasa 30 menit sebelum sesi.
- `plan_reservation` dan `reservation_slots` memberi alasan `unit_servicing` dan `unit_taken` dengan benar. `reservable_variants` memberi `servicing_until`.
- Reservasi Tidak datang yang unitnya sedang diservis tidak bisa dikembalikan ke Check-in (`slot_conflict`).
- `release_walk_in_units` mengembalikan unit setelah jam tutup, tidak menyentuh unit sebelum itu, aman dijalankan dua kali, dan tidak bisa dipanggil `authenticated`.
- Operator tidak bisa membaca `demo_unit_occupancy` dan tidak bisa menulis `demo_unit_blocks` atau `demo_unit_events`. Tamu tidak bisa membaca blok dan riwayat.
- Job `lepas-unit-walk-in` terdaftar, dan `demo_units` serta `reservation_items` ada di publikasi realtime.

**Tes unit**
- Keadaan unit, termasuk Dipakai sesi dan Sesi lewat waktu, serta jendela pinjam di awal hari, di tengah, di slot terakhir, dan saat tutup.
- Jumlah meja dipesan, perkiraan bawaan, teks galat, dan pesan WhatsApp.

**E2E**
- Operator menandai unit Diservis dari halaman unit. Reservasi yang punya pengganti pindah unit, dan yang tidak punya muncul di Perlu perhatian.
- Pelanggan melihat pemberitahuan dengan tiga tombol sebelum sesi mulai, dan tanpa tombol setelah sesi mulai. Sebelum sesi mulai:
  - Tetap datang melepas item dan pemberitahuan hilang;
  - Ganti jadwal membatalkan reservasi dan membuka formulir dengan varian yang sama.
- Operator menandai unit Tersedia lagi, dan reservasi yang belum dapat unit pulih.
- Pinjamkan dan Selesai dipakai di papan. Unit yang dipesan di jendela pinjam tidak punya tombol Pinjamkan.
- Unit di sesi Check-in tampil "Dipakai sesi".
- Perubahan status di satu tab terlihat di tab operator lain tanpa memuat ulang, dalam 10 detik.
- Formulir reservasi: varian yang semua unitnya diservis dengan perkiraan bisa dipilih, dan slot sebelum perkiraan nonaktif.
- Pelanggan tidak bisa membuka `/operator/unit/...`.
- Tanpa scroll horizontal di 360 px.

**Pemeriksaan proyek**
- `pnpm check`, `pnpm typecheck`, tes unit, tes RLS, dan e2e lulus.

## 9. Diputuskan pemilik produk

- Sisa Fase 1C dipecah lagi. 1C-3 berisi unit demo, servis, dan walk-in. Halaman showroom masuk 1C-4 (28 November 2026).
- Perilaku papan unit, walk-in, dan servis seperti §5.1–§5.7 disetujui (28 November 2026), termasuk:
  - "Dipakai" tampil otomatis selama sesi Check-in;
  - walk-in dikembalikan otomatis setelah toko tutup;
  - pelanggan yang terdampak boleh membatalkan sampai sesi mulai;
  - reservasi yang kehilangan unit pulih sendiri kalau servis selesai lebih cepat;
  - slot terbuka lagi setelah perkiraan lewat, dengan peringatan Lewat perkiraan;
  - unit Diservis di data contoh diberi perkiraan akhir hari ini, dan tes yang memakainya menyiapkan servisnya sendiri. Butir ini direvisi penyusun, lihat §10 nomor 2.
- Masa servis dijaga tabel pemakaian unit dengan satu exclusion constraint (pendekatan A, 28 November 2026).
- Desain ini disetujui, termasuk keputusan penyusun di §10 (28 November 2026).
- Sisanya mengikuti PRD: R6, R7, R9, O1, O5, O6, O7, dan PRD §11.1 poin 1 dan 6.

## 10. Keputusan penyusun (bisa dikoreksi)

1. Proses R6 berjalan di trigger perubahan status unit, jadi perubahan langsung oleh pemilik dan data contoh ikut aturan yang sama.
2. Unit yang sudah Diservis saat migrasi **tidak** diberi perkiraan akhir hari ini, berbeda dari usulan sebelumnya. Keduanya menjadi servis tanpa batas dan muncul di "Servis perlu dicek". Alasannya, data contoh baru tidak bisa membawa tanggal tetap, jadi database lama dan baru sekarang sama, dan tes 1C-1 tetap stabil.
3. Servis tanpa perkiraan, yang hanya mungkin dari luar fungsi operator, menutup semua slot unit itu.
4. Pensiun oleh pemilik diproses seperti servis tanpa batas.
5. Perkiraan selesai paling jauh 30 hari. Bawaannya jam tutup hari ini atau hari buka berikutnya.
6. Unit pengganti harus dari area yang sama, dan dipilih kode terkecil.
7. Pemulihan otomatis hanya saat masa servis memendek atau selesai. Untuk kasus lain ada tombol Cari unit lagi.
8. Reservasi yang kehilangan semua unitnya tetap memegang kursi meja sampai pelanggan atau operator memutuskan.
9. Papan unit di Hari ini, setelah linimasa, dengan tautan lompat di kepala halaman.
10. Tombol cepat Pinjamkan, Selesai dipakai, dan Tandai tersedia tanpa dialog konfirmasi.
11. Pinjamkan hanya untuk unit yang aman dipinjamkan. Unit lain tetap bisa ditandai Dipakai dari halaman unit.
12. Papan menampilkan jumlah meja dipesan di slot sekarang dan berikutnya.
13. Halaman unit `/operator/unit/[kode]` berisi formulir status, reservasi unit itu, dan riwayat 20 baris dengan nama staf.
14. Catatan unit paling banyak 200 karakter dan hanya terbaca staf.
15. Tautan WhatsApp di Perlu perhatian sudah berisi pesan siap kirim, sebagai ganti email sampai deploy.
16. Kartu reservasi pelanggan menampilkan "Perlu tindakan: unit diservis".
17. Varian yang semua unitnya diservis dengan perkiraan tetap bisa dipilih di formulir reservasi.
18. Unit demo ditambah lima unit kedua, menjadi 15.
19. Job pengembalian walk-in berjalan setiap 15 menit.
20. `demo_unit_blocks` dan `demo_unit_events` hanya ditulis trigger. Pemilik mengubah unit lewat `demo_units`.
21. "Dipakai sesi" hanya selama waktu sesi berjalan. Setelah itu unit tampil "Sesi lewat waktu, belum ditandai Selesai" dan tidak bisa dipinjamkan.
22. Sesi Check-in yang sedang berjalan ikut diproses R6. Penggantinya harus unit `available`, bukan unit yang dipegang walk-in.
23. Perpanjangan setelah perkiraan lewat memulai masa servis baru dari sekarang.
24. Masa servis yang selesai langsung berhenti menutup unit, supaya salah tekan bisa dibalik tanpa merusak sesi yang sedang berjalan.
25. Tombol pilihan pelanggan hanya sebelum sesi mulai. Pesan WhatsApp siap kirim juga hanya untuk sesi yang belum mulai.

## 11. Menunggu jawaban pemilik produk

Tidak ada.

## 12. Diserahkan ke builder

- SQL persis untuk tabel, kolom, constraint, trigger, fungsi, publikasi, dan job, selama aturan §5.4, §5.5, §6.2, dan §6.3 terpenuhi.
- Cara meneruskan catatan dan pelaku dari `staff_set_unit_status` ke baris riwayat yang ditulis trigger, misalnya lewat pengaturan sesi lokal transaksi.
- Bentuk persis hasil `staff_set_unit_status` (tabel atau `jsonb`).
- Cara mengisi `demo_unit_occupancy` untuk item reservasi yang sudah ada saat migrasi.
- Fixture tes database dan e2e untuk unit dan masa servis. Tes e2e sebaiknya memakai unit tes sendiri, supaya tidak mengubah unit data contoh yang dipakai tes lain di database dev bersama.
- Ketahanan tes terhadap job yang berjalan di database dev bersama, dan terhadap jam saat tes dijalankan.
- Bentuk langganan realtime untuk tiga tabel, selama perilaku penanda koneksi 1C-2 tetap.
- Pembagian komponen, nama file, dan nama tipe.
- Teks kecil dan isi pesan WhatsApp, selama nadanya sama dengan 1C-1 dan 1C-2.
- Opsional: skrip pengembangan untuk menandai unit Diservis dengan reservasi contoh, supaya pemilik bisa mengecek R6 secara manual.
