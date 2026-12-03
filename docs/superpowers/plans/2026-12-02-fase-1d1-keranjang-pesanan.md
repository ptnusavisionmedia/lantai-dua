# Fase 1D-1 — Keranjang, Pesanan, dan Wishlist (Sisi Pelanggan): Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pelanggan bisa memasukkan barang ke keranjang, checkout ambil dan bayar di toko dengan stok dan harga terkunci, melihat dan membatalkan pesanannya, dan menyimpan produk ke wishlist.

**Architecture:**
- **Database.** Semua aturan dijaga di database.
  - Tabel `cart_items`, `orders`, `order_items`, `stock_movements`, dan `wishlist_items`.
  - Fungsi `security definer` `cart_add`, `cart_set_qty`, `cart_lines`, `checkout`, dan `cancel_order`.
  - Trigger penjaga status pesanan.
  - Stok dikurangi di `checkout` dan dikembalikan saat batal.
- **Kode bersama.** `@lantai-dua/shared/order`: label status, keadaan baris keranjang, alasan checkout ditahan, linimasa, teks galat, dan pemeta baris.
- **Web.** Halaman `/keranjang`, `/checkout`, `/akun/pesanan`, `/akun/pesanan/[kode]`, dan `/akun/wishlist`. Server Action memanggil fungsi database dengan sesi pengguna. Tombol di detail produk menyesuaikan peran pengunjung.

**Tech Stack:** Sama dengan 1C-4. Tidak ada dependensi baru (`qrcode` sudah ada).

**Spec:** [`docs/superpowers/specs/2026-12-02-fase-1d1-keranjang-pesanan-design.md`](../specs/2026-12-02-fase-1d1-keranjang-pesanan-design.md). Dasar lain: PRD §9.7, §9.9, §11, dan §11.1, serta desain 1C-1 (pola tamu → masuk, kode, dan QR).

## Global Constraints

- **Aturan fase sebelumnya tetap berlaku.** Semua Global Constraints Fase 0 sampai 1C-4. Di antaranya:
  - Bahasa Indonesia di UI;
  - RLS di semua tabel;
  - secret key tidak pernah dipakai di kode web;
  - target sentuh ≥ 44 px;
  - tanpa scroll horizontal dari 360 px;
  - mode kurangi gerakan dihormati;
  - commit dengan baris `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  - `.claude/` dan `apps/web/test-results` tidak pernah di-commit.
- **Migrasi.**
  - Dikirim dengan `pnpm exec supabase db push --remote --yes`. Migrasi yang sudah dikirim tidak pernah diubah; perbaikan masuk migrasi baru.
  - Setelah migrasi: `pnpm db:types`.
  - Jalankan `pnpm exec biome check --write <path>` sebelum setiap commit.
- **Semua perubahan stok, pesanan, dan keranjang lewat fungsi database.** Tidak ada policy tulis untuk `cart_items`, `orders`, `order_items`, dan `stock_movements`. `wishlist_items` boleh ditulis langsung oleh pemiliknya (RLS).
- **Angka tetap:**
  - `MAX_QTY_PER_VARIANT = 3` (check constraint `cart_items` dan `order_items`);
  - `store_settings.max_active_orders` default 2;
  - `store_settings.max_units_per_order` default 5;
  - nama pengambil 1–80 karakter;
  - catatan paling banyak 200 karakter (`PICKUP_NOTE_MAX`);
  - kode pesanan `^L2-[2-9A-HJKMNP-Z]{8}$`.
- **Kode galat dari database** (pesan `raise exception`, `errcode P0001`):
  - keranjang: `not_customer`, `not_sellable`, `out_of_stock`, `qty_limit`, `order_units_limit`;
  - checkout: `invalid_name`, `invalid_whatsapp`, `note_too_long`, `whatsapp_required`, `order_limit`, `cart_empty`, `stock_short`, `price_changed`;
  - batal: `not_found`, `not_cancellable`;
  - trigger: `invalid_transition`, `order_locked`.
- **Teks UI** persis seperti desain §5. Contohnya:
  - `Tambah ke keranjang`, `Masuk keranjang`, `Lihat keranjang`, `Keranjang hanya untuk akun pelanggan.`;
  - `Jumlah maksimal untuk varian ini sudah di keranjang.`, `Satu pesanan paling banyak 5 unit.`;
  - status baris keranjang: `Stok cukup`, `Stok tinggal 2. Kurangi jumlahnya.`, `Stok habis. Hapus dari keranjang.`, `Tidak dijual lagi. Hapus dari keranjang.`;
  - `Keranjang masih kosong.`, `Lanjut ke checkout`, `Lu sudah punya 2 pesanan aktif. Selesaikan atau batalkan salah satunya dulu.`;
  - checkout: `Nama pengambil`, `Nomor WhatsApp pengambil`, `Nomor WhatsApp lu`, `Catatan (opsional)`, `Ambil dan bayar di toko. Tunai, QRIS, atau debit.`, `Buat pesanan`, `Harga ada yang berubah. Cek lagi totalnya sebelum memesan.`, `Pesanan dibuat.`;
  - status pesanan: `Menunggu disiapkan`, `Sedang disiapkan`, `Siap diambil`, `Selesai`, `Dibatalkan`, `Kedaluwarsa`;
  - `Bayar di toko saat mengambil. Tunai, QRIS, atau debit.`, `Batalkan pesanan`, `Pesanan aktif`;
  - wishlist: `Simpan ke wishlist`, `Tersimpan di wishlist`, `Wishlist masih kosong.`, `Hapus`.
- **Akun dan data e2e.**
  - Tes baru memakai akun baru `pelanggan5@lantaidua.test` (Bayu Saputra, `6281234500005`), ditambahkan di `scripts/seed-users.ts`.
  - Varian tes: `L2-LOG-GPXS2-BLK` (stok data contoh 6) dan `L2-LSP-HATHOR-BLK` (stok 7). Setiap pesanan tes paling banyak 1 unit, supaya label stok tetap "tersedia" (≥ 4, `LOW_STOCK = 3`).
  - `beforeAll` mencatat `stock_qty` asli. `afterAll` menghapus pesanan, keranjang, dan wishlist `pelanggan5`, lalu mengembalikan `stock_qty` persis seperti semula.
  - Sebelum memakai keduanya, pastikan produknya tidak dipilih fungsi `pick` di `product.spec.ts`, `catalog.spec.ts`, `home.spec.ts`, dan `compare.spec.ts`. Kalau terpilih, ganti dengan varian lain yang stoknya ≥ 6 dan catat sebagai `Ruling:`.
  - Tes yang mengubah stok sampai habis hanya ada di DB test (fixture sendiri), tidak di e2e.

## Review Focus

1. **Dua checkout bersamaan.** Dua pelanggan memesan unit terakhir di detik yang sama, atau satu pelanggan menekan Buat pesanan dua kali di dua tab. Stok tidak pernah negatif, tepat satu pesanan mendapat unit terakhir, dan batas pesanan aktif tetap berlaku. Dites di Task 2 (DB, `Promise.all`).
2. **Batal bersamaan dengan staf memulai persiapan.** Tepat satu yang berhasil, dan stok hanya dikembalikan kalau batal yang menang. Dites di Task 2 (DB, `Promise.all` batal + update status admin).
3. **Halaman yang sudah basi.** Harga berubah, varian dinonaktifkan, atau stok diambil pesanan lain setelah keranjang dimuat. Pesanan ditolak seluruhnya dengan pesan jelas, tanpa pesanan setengah jadi. Dites di Task 2 (DB) dan Task 4 (e2e baris yang ditandai).
4. **Barang masuk keranjang dua kali tanpa disengaja.** Penyebabnya bisa prefetch tautan, efek yang dijalankan dua kali oleh Strict Mode, atau memuat ulang `/keranjang` setelah `?tambah=`. Jumlahnya tetap 1. Dites di Task 4 (e2e, mode dev memakai Strict Mode).
5. **Privasi.**
   - Kode pesanan akun lain memberi halaman tidak ditemukan yang sama dengan kode yang tidak ada.
   - Staf tidak bisa memakai keranjang.
   - Tidak ada tulis langsung ke tabel pesanan.

   Dites di Task 1 (DB, RLS), Task 2 (DB), dan Task 5 (e2e).

## Keputusan rencana (tambahan dari desain)

- **P1. Dua migrasi:**
  - `orders` (Task 1): enum, tabel, RLS, pengaturan, kode, trigger status, fungsi keranjang;
  - `checkout` (Task 2): `checkout` dan `cancel_order`.
- **P2. Semua nilai enum dibuat sekarang**, termasuk yang baru dipakai 1D-2 dan 1D-3, supaya tidak perlu `alter type … add value` nanti:
  - `stock_reason`: `order`, `order_cancelled`, `order_expired`, `restock`, `opname`, `damaged`, `sold_in_store`;
  - `payment_method`: `cash`, `qris`, `debit`.
- **P3. Pengembalian stok di fungsi, bukan di trigger.** Trigger status hanya menjaga transisi, mengisi waktu status, dan menolak perubahan kolom terkunci. 1D-2 menambah fungsi staf yang mengembalikan stok saat batal atau kedaluwarsa.
- **P4. Kolom terkunci di `orders`:** `code`, `total_idr`, `created_at`, dan `customer_id` (kecuali berubah menjadi null karena akun dihapus). `order_items` tidak bisa di-update sama sekali, tetapi boleh terhapus karena cascade pesanannya (pembersihan tes).
- **P5. Penguncian di `checkout`:** baris profil pelanggan dikunci `for update` (menyerialkan checkout satu akun, supaya batas pesanan aktif tidak bisa dilewati dua tab), lalu baris varian dikunci `for update order by id`.
- **P6. `?tambah=` diproses komponen klien** `AddFromUrl` dengan penjaga `useRef`, supaya efek yang dijalankan dua kali oleh Strict Mode tidak menambah dua kali. Setelah aksi selesai, `router.replace('/keranjang')` lalu `router.refresh()`.
- **P7. `/keranjang` dan `/checkout` memeriksa peran di halaman, bukan di `resolveAccess`.** Tamu diarahkan ke `/masuk?next=<path+search>`, dan staf melihat `Keranjang hanya untuk akun pelanggan.` Menambah kedua jalur ke `AREAS` akan mengalihkan staf ke dashboardnya tanpa pesan.
- **P8. `ReservationQr` diganti nama menjadi `CodeQr`** (`components/code-qr.tsx`). Semua pemakaian reservasi diperbarui, dan teks alternatif `QR ${code}` tetap sama.
- **P9. Tes `product.spec.ts` 'in-stock variant links to the cart' diperbarui.** Tautan tamu sekarang `/masuk?next=${encodeURIComponent('/keranjang?tambah=' + sku)}`.
- **P10. Revalidasi setelah aksi** memakai `revalidatePath` untuk jalur yang terdampak, mengikuti pola `app/akun/reservasi/actions.ts`.

---

## Struktur file

```
supabase/migrations/<ts>_orders.sql                  enum, tabel, RLS, pengaturan, kode, trigger, fungsi keranjang
supabase/migrations/<ts>_checkout.sql                checkout, cancel_order
scripts/seed-users.ts                                pelanggan5
packages/db-tests/src/order-fixture.ts               fixture varian, helper keranjang dan pesanan
packages/db-tests/src/cart.test.ts                   Task 1
packages/db-tests/src/orders.test.ts                 Task 2
packages/shared/package.json                         ekspor ./order
packages/shared/src/order/{index,types,code,status,cart,messages,rows}.ts (+ .test.ts)
packages/shared/src/database.types.ts                pnpm db:types
apps/web/src/lib/order-data.ts                       keranjang, jumlah header, pengaturan, pesanan, wishlist
apps/web/src/components/code-qr.tsx                  (dari reservation/reservation-qr.tsx)
apps/web/src/components/cart/{cart-view,cart-line,add-to-cart,add-from-url,checkout-form}.tsx
apps/web/src/components/order/{order-card,order-timeline,cancel-order,refresh-on-visible}.tsx
apps/web/src/app/(public)/{keranjang,checkout}/error.tsx, apps/web/src/app/akun/pesanan/error.tsx
apps/web/src/components/product/{product-view,wishlist-toggle}.tsx
apps/web/src/components/site-header.tsx, apps/web/src/app/(public)/layout.tsx
apps/web/src/app/(public)/keranjang/{page,actions}.ts(x)
apps/web/src/app/(public)/checkout/page.tsx
apps/web/src/app/(public)/produk/[slug]/page.tsx
apps/web/src/app/akun/{layout,page}.tsx
apps/web/src/app/akun/pesanan/{page,actions}.ts(x), apps/web/src/app/akun/pesanan/[kode]/{page,not-found}.tsx
apps/web/src/app/akun/wishlist/{page,actions}.ts(x)
apps/web/e2e/{cart.spec.ts,product.spec.ts,admin.ts}
```

---

### Task 1: Tabel pesanan, keranjang, wishlist, dan fungsi keranjang

**Files:**
- Create: `supabase/migrations/<ts>_orders.sql` (`pnpm exec supabase migration new orders`)
- Create: `packages/db-tests/src/order-fixture.ts`
- Test: `packages/db-tests/src/cart.test.ts`

**Interfaces:**
- Consumes:
  - `createCatalogFixture`, `deleteCatalogFixture`;
  - `adminClient`, `anonClient`, `clientFor`, `userIdOf`, `runId`;
  - `current_app_role()`, `is_staff()`;
  - pola `new_reservation_code` dari `20261127073352_reservations.sql`;
  - logika gambar utama dari `catalog_items` (`20261125085151_catalog_views.sql`).
- Produces (SQL):
  - **Enum:** `order_status`, `payment_method`, `order_cancelled_by` (`customer`, `staff`), `stock_reason` (P2).
  - **`store_settings`:** `max_active_orders`, `max_units_per_order` (desain §6.1).
  - **Tabel:** `cart_items`, `orders`, `order_items`, `stock_movements`, `wishlist_items`, persis desain §6.1, dengan index pada `orders (customer_id, status)` dan `stock_movements (variant_id, created_at)`.
  - **RLS:**
    - `cart_items`: select pemilik (`customer_id = auth.uid()`);
    - `orders`: select pemilik atau `is_staff()`;
    - `order_items`: select kalau pesanannya terlihat;
    - `stock_movements`: select `is_staff()`;
    - `wishlist_items`: select, insert, dan delete pemilik. Insert juga mensyaratkan `current_app_role() = 'customer'` dan produknya ada di `catalog_items`.
  - **`new_order_code() returns text`.**
  - **Trigger `orders_guard`** (before update, per baris):
    - transisi menurut tabel desain §6.2;
    - mengisi `preparing_at`, `ready_at`, `completed_at`, `cancelled_at`, `expired_at` dengan `now()` saat status berubah;
    - menolak perubahan kolom terkunci (P4) dengan `order_locked`;
    - transisi lain ditolak dengan `invalid_transition`.

    Trigger `order_items_guard` (before update) selalu `order_locked`.
  - **`cart_lines()`** → `table (variant_id uuid, sku text, variant_name text, product_slug text, model_name text, brand_name text, category_slug text, image_path text, price_idr int, stock_qty int, sellable boolean, qty int, added_at timestamptz)`. Urut `added_at`. `sellable` = varian aktif, produk aktif dan dijual, dan kategori aktif.
  - **`cart_add(p_variant_id uuid) returns int`** dan **`cart_set_qty(p_variant_id uuid, p_qty int) returns void`**, dengan aturan dan galat desain §6.2.
  - Semua fungsi `security definer`, `search_path = ''`. Execute dicabut dari `public` dan `anon`, diberikan ke `authenticated`. Selain pelanggan aktif, galat `not_customer`.
- Produces (fixture `order-fixture.ts`):
  - `createOrderFixture(admin, prefix): Promise<OrderFixture>`, dengan `OrderFixture = CatalogFixture & { productId: string; vA: string; vB: string; vC: string; vOff: string; prices: Record<'vA'|'vB'|'vC', number> }`:
    - `vA`: stok 5, Rp1.000.000;
    - `vB`: stok 1, Rp250.000;
    - `vC`: stok 4, Rp500.000;
    - `vOff`: stok 5, varian nonaktif.
  - `deleteOrderFixture(admin, f)`.
  - `cartAdd(who, variantId)` → `{ qty: number | null; error: string | null }`.
  - `cartSet(who, variantId, qty)` → `{ error: string | null }`.
  - `cartOf(who)` → baris `cart_lines`.
  - `stockOf(variantId): Promise<number>` dan `setStock(variantId, n)` (admin).
  - `clearOrdersOf(userIds)` → menghapus pesanan, keranjang, dan wishlist lewat admin.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// cart.test.ts — f = createOrderFixture(admin, `rls-${runId()}-ct-`); afterEach clearOrdersOf([customer, customer2]) dan stok fixture dikembalikan.
describe('keranjang', () => {
  it('adds one unit, then counts up to three', async () => { /* cartAdd vA ×4 → qty 1,2,3, lalu error 'qty_limit' */ });
  it('never adds more than the stock', async () => { /* cartAdd vB ×2 → 1, lalu 'out_of_stock'; setStock(vC,0) → cartAdd vC 'out_of_stock' */ });
  it('caps the cart at five units in total', async () => {
    /* vA 3 + vC 2 = 5; cartAdd vB → 'order_units_limit'; cartSet vC 3 → 'order_units_limit'; cartSet vA 2 boleh */
  });
  it('rejects variants that are not for sale', async () => { /* cartAdd vOff → 'not_sellable' */ });
  it('removes a line at quantity zero and rejects bad quantities', async () => {
    /* cartSet vA 0 → baris hilang; cartSet vA 4 → error; cartSet vA -1 → error */
  });
  it('lists lines the catalog no longer shows', async () => {
    /* cartAdd vA; admin nonaktifkan vA → cartOf: baris vA dengan sellable false, harga dan stok tetap terbaca */
  });
  it('is only for customers', async () => {
    /* operator cartAdd → 'not_customer'; anon rpc cart_add → error */
  });
});
describe('akses tabel', () => {
  it('keeps carts, orders, and stock history private', async () => {
    /* customer2 select cart_items milik customer → []; anon select orders/order_items/cart_items/stock_movements → error atau [];
       customer select stock_movements → [] */
  });
  it('lets nobody write order tables directly', async () => {
    /* customer insert cart_items/orders/order_items/stock_movements → error; operator insert orders → error */
  });
  it('lets a customer keep a private wishlist', async () => {
    /* customer insert wishlist_items (product fixture) ok; customer2 select → tidak melihatnya; customer delete ok;
       operator insert → error; insert produk nonaktif → error */
  });
});
describe('penjaga status pesanan', () => {
  // pesanan disiapkan langsung oleh admin (insert) supaya Task 1 tidak bergantung pada checkout.
  it('allows the C7 path and stamps each step', async () => {
    /* pending→preparing→ready→completed lewat admin update; preparing_at/ready_at/completed_at terisi */
  });
  it('rejects skipped, backward, and final-state moves', async () => {
    /* pending→ready, ready→preparing, completed→cancelled, cancelled→pending → 'invalid_transition' */
  });
  it('locks the code, total, and items', async () => {
    /* update total_idr → 'order_locked'; update order_items.unit_price_idr → 'order_locked' */
  });
});
it('generates order codes in the L2- format', async () => {
  /* admin rpc new_order_code ×20 → semua cocok ORDER_CODE regex, tidak ada duplikat */
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/db-tests exec vitest run src/cart.test.ts`
Expected: FAIL, fungsi `cart_add` dan tabel `orders` belum ada.

- [ ] **Step 3: Tulis migrasi, kirim, generate tipe**

Run: `pnpm exec supabase db push --remote --yes && pnpm db:types`

- [ ] **Step 4: Tes lulus**

Run: `pnpm --filter @lantai-dua/db-tests exec vitest run src/cart.test.ts && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: tabel pesanan, keranjang, wishlist, dan fungsi keranjang"
```

---

### Task 2: Checkout dan batal pesanan

**Files:**
- Create: `supabase/migrations/<ts>_checkout.sql`
- Modify: `packages/db-tests/src/order-fixture.ts`
- Test: `packages/db-tests/src/orders.test.ts`

**Interfaces:**
- Consumes: Task 1 (tabel, trigger, `new_order_code`, `cart_lines`, fixture).
- Produces (SQL):
  - `checkout(p_pickup_name text, p_pickup_whatsapp text, p_note text, p_expected_total int, p_profile_whatsapp text default null) returns text`. Urutan langkahnya desain §6.2 langkah 1–7, dengan penguncian P5.
    - `p_pickup_whatsapp` dan `p_profile_whatsapp` harus sudah berformat `^62[0-9]{8,13}$`; web menormalkan dulu dengan `normalizeWhatsapp`.
    - `stock_short` mengisi `detail` dengan id varian yang kurang, dipisah koma.
  - `cancel_order(p_code text) returns void`: kunci baris pesanan (`for update`), lalu pemilik + `pending` → `cancelled` dengan `cancelled_by = 'customer'`. Stok dikembalikan dengan `stock_movements` (+qty, `order_cancelled`, `order_id`).
- Produces (fixture): `checkoutAs(who, opts?: { name?; whatsapp?; note?; expectedTotal?; profileWhatsapp? })` → `{ code: string | null; error: { message: string; details: string | null } | null }`. `expectedTotal` bawaan dihitung dari `cartOf(who)`. Juga `cancelAs(who, code)` dan `orderOf(code)` (admin, beserta item).

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// orders.test.ts — fixture seperti Task 1 (prefix 'od-'). afterEach clearOrdersOf + stok dikembalikan + WhatsApp profil dikembalikan.
describe('checkout', () => {
  it('locks stock and prices and empties the cart', async () => {
    /* cartAdd vA ×2, vB ×1 → checkoutAs → code cocok ORDER_CODE; stockOf vA 3, vB 0; order total 2.250.000;
       item_name 'Merek … · Varian a', unit_price_idr sesuai; stock_movements −2 dan −1 alasan 'order' dengan order_id; cartOf kosong;
       status 'pending' */
  });
  it('keeps the order price after the catalog price changes', async () => { /* setelah checkout, admin ubah price vA → orderOf total dan unit_price sama */ });
  it('gives the last unit to exactly one of two customers (Review Focus 1)', async () => {
    /* customer & customer2 masing-masing cartAdd vB; Promise.all checkout → tepat satu code, satu error 'stock_short' dengan details berisi vB;
       stockOf vB 0, tidak negatif */
  });
  it('holds the active-order limit across two tabs (Review Focus 1)', async () => {
    /* customer sudah 1 pesanan aktif; keranjang berisi vC; Promise.all dua checkout → paling banyak satu berhasil (yang lain 'order_limit' atau 'cart_empty');
       jumlah pesanan aktif customer ≤ 2 */
  });
  it('refuses a third active order but ignores cancelled ones', async () => {
    /* dua pesanan aktif → checkout ketiga 'order_limit'; batalkan satu → checkout berhasil */
  });
  it('refuses stale carts as a whole (Review Focus 3)', async () => {
    /* keranjang vA 1 + vC 1: (a) admin ubah harga vA → 'price_changed', tidak ada pesanan, stok tidak berubah;
       (b) admin nonaktifkan vC → 'not_sellable'; (c) setStock vC 0 → 'stock_short'; (d) admin turunkan max_units_per_order ke 1 → 'order_units_limit' (kembalikan) */
  });
  it('validates the pickup details', async () => {
    /* name '' / 81 karakter → 'invalid_name'; whatsapp '0812' → 'invalid_whatsapp'; note 201 karakter → 'note_too_long'; keranjang kosong → 'cart_empty' */
  });
  it('asks for the profile WhatsApp once (A4)', async () => {
    /* admin kosongkan profiles.whatsapp customer → checkout tanpa profileWhatsapp 'whatsapp_required';
       dengan profileWhatsapp '6281299998888' → berhasil dan profil berisi nomor itu; nomor pengambil berbeda tidak ditulis ke profil */
  });
  it('is only for customers', async () => { /* operator checkout → 'not_customer' */ });
});
describe('batal', () => {
  it('cancels a waiting order and returns the stock', async () => {
    /* checkout vA 2 → cancelAs → status 'cancelled', cancelled_by 'customer', cancelled_at terisi; stockOf vA kembali; movement +2 'order_cancelled' */
  });
  it('refuses orders already being prepared or owned by someone else', async () => {
    /* admin update status 'preparing' → cancelAs 'not_cancellable'; customer2 cancelAs kode customer → 'not_found' */
  });
  it('lets exactly one of cancel and start-preparing win (Review Focus 2)', async () => {
    /* Promise.all([cancelAs(customer, code), admin update status 'preparing']) ×5 putaran:
       status akhir 'cancelled' xor 'preparing'; stok dikembalikan hanya kalau 'cancelled' */
  });
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/db-tests exec vitest run src/orders.test.ts`
Expected: FAIL, fungsi `checkout` belum ada.

- [ ] **Step 3: Tulis migrasi, kirim, generate tipe**

Run: `pnpm exec supabase db push --remote --yes && pnpm db:types`

- [ ] **Step 4: Semua tes database lulus**

Run: `pnpm test:rls && pnpm typecheck`
Expected: PASS. Tes 1A sampai 1C-4 tidak berubah.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: checkout ambil di toko dengan stok dan harga terkunci, dan batal pesanan"
```

---

### Task 3: Logika bersama pesanan dan keranjang

**Files:**
- Create: `packages/shared/src/order/{index,types,code,status,cart,messages,rows}.ts`, `packages/shared/src/order/order.test.ts`
- Modify: `packages/shared/package.json` (ekspor `"./order": "./src/order/index.ts"`)

**Interfaces:**
- Consumes: `Tone` dan `formatRupiah` dari `../catalog`, `formatMoment` dari `../reservation`, dan tipe baris dari `database.types` (Task 1–2).
- Produces:
  - `ORDER_CODE`, `isOrderCode(value: string): boolean`, `MAX_QTY_PER_VARIANT = 3`, `PICKUP_NOTE_MAX = 200`, `PICKUP_NAME_MAX = 80`.
  - `type OrderStatus = 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled' | 'expired'`.
  - `type CartLine = { variantId: string; sku: string; name: string; productSlug: string; categorySlug: string; imagePath: string | null; priceIdr: number; stockQty: number; sellable: boolean; qty: number }`.
  - `type CartLineState = { kind: 'ok' | 'short' | 'out' | 'unsellable'; text: string; tone: Tone }`.
  - `type OrderSettings = { maxActiveOrders: number; maxUnitsPerOrder: number }`.
  - `type OrderItemView = { variantId: string; name: string; qty: number; unitPriceIdr: number }`.
  - `type OrderView = { code: string; status: OrderStatus; createdAt: string; preparingAt: string | null; readyAt: string | null; completedAt: string | null; cancelledAt: string | null; expiredAt: string | null; pickupName: string; pickupWhatsapp: string; note: string | null; totalIdr: number; cancelReason: string | null; cancelledBy: 'customer' | 'staff' | null; pickupDeadline: string | null; items: OrderItemView[] }`.
  - `cartLineState(line: CartLine): CartLineState`. Urutan: `unsellable` → `out` (stok 0) → `short` (stok < qty, teks `Stok tinggal ${stok}. Kurangi jumlahnya.`) → `ok`.
  - `cartUnits(lines): number`, `cartTotal(lines): number`.
  - `cartBlockers(lines: CartLine[], settings: OrderSettings, activeOrders: number): string[]`. Teks dan urutannya:
    - `Keranjang masih kosong.`
    - `Ada barang yang perlu diperbaiki dulu.`
    - `Lu sudah punya ${n} pesanan aktif. Selesaikan atau batalkan salah satunya dulu.`
    - `Satu pesanan paling banyak ${max} unit.`
  - `orderStatusLabel(s: OrderStatus): string`, `ORDER_STATUS_TONE: Record<OrderStatus, Tone>` (`pending` none, `preparing` warn, `ready` ok, `completed` ok, `cancelled` bad, `expired` bad), `isActiveOrder(o: { status })`, `canCancelOrder(o: { status })` (= `pending`).
  - `orderTimeline(o: OrderView): { label: string; at: string | null; done: boolean }[]`:
    - jalur normal 4 langkah;
    - untuk `cancelled` atau `expired`, langkah yang sudah dilewati lalu satu langkah akhir `Dibatalkan` atau `Kedaluwarsa` dengan waktunya.
  - `cartErrorText(code: string, settings: OrderSettings)`, `checkoutErrorText(code: string, settings: OrderSettings)`, `cancelOrderErrorText(code: string)`. Pemetaannya mengikuti Global Constraints, dan kode yang tidak dikenal menjadi `Gagal menyimpan. Coba lagi sebentar.`
  - `fromCartLineRow(row)`, `fromOrderRow(row)`. `name` dibentuk "Merek Model · Varian" untuk keranjang, dan dari `item_name` untuk pesanan.

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// order.test.ts — makeLine(overrides) lokal.
describe('cartLineState', () => {
  it('says the stock is enough', () => { /* stok 3 qty 2 → ok 'Stok cukup' */ });
  it('asks to lower the quantity', () => { /* stok 2 qty 3 → short 'Stok tinggal 2. Kurangi jumlahnya.' warn */ });
  it('flags sold-out and unsellable lines', () => { /* stok 0 → out bad; sellable false (stok 5) → unsellable 'Tidak dijual lagi. Hapus dari keranjang.' */ });
});
describe('cartBlockers', () => {
  it('blocks an empty cart, bad lines, the order limit, and too many units', () => { /* tiap kasus, teks persis */ });
  it('lets a healthy cart through', () => { /* [] */ });
  it('counts units and totals', () => { /* cartUnits, cartTotal */ });
});
describe('status pesanan', () => {
  it('labels every status', () => { /* enam label */ });
  it('treats waiting, preparing, and ready as active', () => { /* isActiveOrder */ });
  it('allows cancelling only while waiting', () => { /* canCancelOrder */ });
  it('builds the timeline for a normal and a cancelled order', () => {
    /* ready: 4 langkah, 3 done; cancelled dari pending: ['Menunggu disiapkan', 'Dibatalkan'] dengan waktu */
  });
});
it('recognises order codes', () => { /* 'L2-K7Q4M9TX' true; 'L2D-K7Q4M9TX', 'L2-K7Q4M9T0' false */ });
it('maps database errors to clear text', () => { /* tiap kode Global Constraints; tidak dikenal → teks bawaan */ });
it('maps rows', () => { /* fromCartLineRow nama 'Merek Model · Varian'; fromOrderRow item */ });
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/shared exec vitest run src/order/order.test.ts`
Expected: FAIL, modul belum ada.

- [ ] **Step 3: Implementasikan**

- [ ] **Step 4: Tes lulus**

Run: `pnpm --filter @lantai-dua/shared test && pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: logika bersama keranjang dan status pesanan"
```

---

### Task 4: Keranjang di web

**Files:**
- Create: `apps/web/src/lib/order-data.ts`
- Create: `apps/web/src/app/(public)/keranjang/actions.ts`
- Modify: `apps/web/src/app/(public)/keranjang/page.tsx`
- Create: `apps/web/src/components/cart/{cart-view,cart-line,add-to-cart,add-from-url}.tsx`
- Modify: `apps/web/src/components/product/product-view.tsx`, `apps/web/src/app/(public)/produk/[slug]/page.tsx`
- Modify: `apps/web/src/components/site-header.tsx`, `apps/web/src/app/(public)/layout.tsx`
- Modify: `scripts/seed-users.ts` (pelanggan5), `apps/web/e2e/admin.ts`, `apps/web/e2e/product.spec.ts` (P9)
- Test: `apps/web/e2e/cart.spec.ts`

**Interfaces:**
- Consumes: Task 1 (`cart_add`, `cart_set_qty`, `cart_lines`), Task 3 (fungsi bersama), `getCurrentViewer`, `ProductImage`, `StatusLine`, `formatRupiah`.
- Produces:
  - `order-data.ts`:
    - `getCart = cache(async (): Promise<CartLine[]>)`;
    - `getCartUnits = cache(async (): Promise<number>)` (0 untuk bukan pelanggan);
    - `getOrderSettings = cache(async (): Promise<OrderSettings>)`;
    - `countMyActiveOrders = cache(async (): Promise<number>)`.
  - `keranjang/actions.ts`:
    - `addToCartAction(sku: string): Promise<{ ok: true; qty: number } | { ok: false; error: string }>` (SKU dicari lewat `cart_lines` atau `product_variants`);
    - `setCartQtyAction(variantId: string, qty: number)`;
    - `removeFromCartAction(variantId: string)`.

    Semuanya mengembalikan `{ ok } | { ok: false; error }` dan me-revalidate `/keranjang` dan `/` (layout).
  - `SiteHeader({ account, cartUnits }: { account?; cartUnits?: number })`: tautan `Keranjang` selalu tampil. Kalau `cartUnits > 0`, teksnya `Keranjang (n)` dengan `aria-label="Keranjang, n barang"`.
  - `ProductView` mendapat props `viewer: 'guest' | 'customer' | 'staff'` (dan `inWishlist` di Task 6). `AddToCart({ sku, viewer })`.
  - `AddFromUrl({ sku })` (P6).
  - Helper e2e di `admin.ts`: `stockQtyOf(sku)`, `setStockQty(sku, n)`, `clearCustomerShop(email)` (pesanan, keranjang, wishlist).

- [ ] **Step 1: Tambah pelanggan5, jalankan seed akun**

Run: `pnpm db:seed-users`
Expected: `pelanggan5@lantaidua.test → customer`.

- [ ] **Step 2: Tulis tes e2e yang gagal, dan perbarui `product.spec.ts` (P9)**

```ts
// cart.spec.ts — serial; CUSTOMER = 'pelanggan5@lantaidua.test'; A = 'L2-LOG-GPXS2-BLK', B = 'L2-LSP-HATHOR-BLK'.
// beforeAll: catat stok asli A dan B; clearCustomerShop. afterAll: clearCustomerShop; kembalikan stok persis.
test('a guest signs in and finds the item in the cart (Review Focus 4)', async ({ page }) => {
  /* tamu: detail produk A → link 'Tambah ke keranjang' href '/masuk?next=…'; ikuti, login → URL '/keranjang';
     baris A jumlah 1; page.reload() → tetap 1; header 'Keranjang (1)' */
});
test('a customer adds from the product page without leaving it', async ({ page }) => {
  /* login; produk B → klik 'Tambah ke keranjang' → teks 'Masuk keranjang', URL tetap; header 'Keranjang (2)' */
});
test('changes quantities, removes lines, and respects the limits', async ({ page }) => {
  /* /keranjang: naikkan A ke 3 → tombol tambah nonaktif; total sesuai; 'Hapus' B → baris hilang; ringkasan '3 dari 5 unit' */
});
test('flags a line whose stock dropped after it was added (Review Focus 3)', async ({ page }) => {
  /* A qty 3; setStockQty(A, 2) → reload → 'Stok tinggal 2. Kurangi jumlahnya.' dan 'Lanjut ke checkout' nonaktif; kembalikan stok */
});
test('tells staff the cart is for customers', async ({ page }) => {
  /* login operator1 → produk A: tidak ada tombol keranjang, ada 'Keranjang hanya untuk akun pelanggan.'; /keranjang → teks sama */
});
test('fits 360 px', async ({ page }) => { /* /keranjang berisi barang, scrollWidth ≤ 360 */ });
```

- [ ] **Step 3: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/web exec playwright test e2e/cart.spec.ts e2e/product.spec.ts`
Expected: FAIL. Halaman keranjang masih "sedang disiapkan", dan tautan tamu belum berubah.

- [ ] **Step 4: Implementasikan loader, aksi, halaman, komponen, dan header**

Halaman `/keranjang` mengikuti desain §5.2 dan P7. Ringkasan menampilkan blocker pertama dari `cartBlockers` di dekat tombol. Kalau blocker-nya batas pesanan aktif, ada tautan ke `/akun/pesanan`. `AddToCart` untuk pelanggan memanggil `addToCartAction`, menampilkan teks hasil atau galat di `aria-live="polite"`, lalu `router.refresh()` supaya angka header ikut berubah.

- [ ] **Step 5: Tes lulus**

Run: `pnpm --filter @lantai-dua/web exec playwright test e2e/cart.spec.ts e2e/product.spec.ts && pnpm typecheck && pnpm check`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: keranjang pelanggan dengan tamu masuk dulu dan barang terbawa"
```

---

### Task 5: Checkout dan Pesanan saya di web

**Files:**
- Create: `apps/web/src/app/(public)/checkout/page.tsx`, `apps/web/src/components/cart/checkout-form.tsx`
- Modify: `apps/web/src/app/(public)/keranjang/actions.ts` (`checkoutAction`)
- Create: `apps/web/src/components/code-qr.tsx` (P8), lalu hapus `components/reservation/reservation-qr.tsx` dan perbarui pemakainya
- Create: `apps/web/src/app/akun/pesanan/{page.tsx,actions.ts}`, `apps/web/src/app/akun/pesanan/[kode]/{page.tsx,not-found.tsx}`
- Create: `apps/web/src/components/order/{order-card,order-timeline,cancel-order,refresh-on-visible}.tsx`
- Create: `apps/web/src/app/(public)/keranjang/error.tsx`, `apps/web/src/app/(public)/checkout/error.tsx`, `apps/web/src/app/akun/pesanan/error.tsx`
- Modify: `apps/web/src/app/akun/layout.tsx` (menu Pesanan), `apps/web/src/app/akun/page.tsx` (Pesanan aktif)
- Modify: `apps/web/src/lib/order-data.ts`
- Test: `apps/web/e2e/cart.spec.ts`

**Interfaces:**
- Consumes:
  - Task 2 (`checkout`, `cancel_order`), Task 3, Task 4;
  - `getStoreVisit` dan `todayHoursText` (1C-4);
  - `getMyWhatsapp` (`reservation-data.ts`), `normalizeWhatsapp`, `formatWhatsapp`;
  - `requireRole`.
- Produces:
  - `checkoutAction(input: { pickupName: string; pickupWhatsapp: string; note: string; expectedTotal: number; profileWhatsapp?: string }): Promise<{ ok: true; code: string } | { ok: false; error: string; backToCart: boolean }>`. `backToCart` bernilai true untuk `stock_short`, `not_sellable`, `cart_empty`, dan `order_units_limit`.
  - `order-data.ts`: `listMyOrders = cache(async (): Promise<OrderView[]>)`, `getMyOrder = cache(async (code: string): Promise<OrderView | null>)`.
  - `cancelOrderAction(code: string): Promise<{ ok: true } | { ok: false; error: string }>`.
  - `CodeQr({ code, size? })`.

Perilaku penting:
- **Muat ulang saat tab aktif (desain §5.4).** Halaman `/akun/pesanan` dan detailnya memasang komponen klien kecil `RefreshOnVisible` (`components/order/refresh-on-visible.tsx`) yang memanggil `router.refresh()` saat `visibilitychange` menjadi `visible`. Tanpa realtime.
- **Error boundary (desain §5.7):** `error.tsx` dengan prop `retry` (pola `(public)/showroom/error.tsx`) di `(public)/keranjang`, `(public)/checkout`, dan `akun/pesanan`.
- `/checkout` mengarahkan ke `/keranjang` kalau `cartBlockers` tidak kosong.
- Formulir menampilkan `Nomor WhatsApp lu` hanya kalau `getMyWhatsapp()` null.
- Setelah berhasil: `redirect('/akun/pesanan/<kode>?baru=1')`, lalu halaman detail menampilkan `Pesanan dibuat.`
- Untuk `price_changed`: `router.refresh()` dan pesannya.
- Untuk `backToCart`: `router.push('/keranjang')`. Pesannya ikut lewat `?pesan=` dengan kode galat saja, bukan teks bebas.

- [ ] **Step 1: Tulis tes e2e yang gagal**

```ts
// cart.spec.ts (lanjutan)
test('checks out and shows the code, QR, and waiting status', async ({ page }) => {
  /* keranjang A 1 → /checkout: nama dan WhatsApp terisi dari profil; 'Buat pesanan' → URL /akun/pesanan/L2-…;
     'Pesanan dibuat.', img 'QR L2-…', status 'Menunggu disiapkan', 'Bayar di toko saat mengambil. Tunai, QRIS, atau debit.';
     stockQtyOf(A) berkurang 1; header tanpa angka */
});
test('cancels a waiting order and returns the stock', async ({ page }) => {
  /* 'Batalkan pesanan' → konfirmasi → status 'Dibatalkan'; stockQtyOf(A) kembali */
});
test('stops a third active order', async ({ page }) => {
  /* dua pesanan aktif (1 unit masing-masing, A lalu B) → keranjang berisi A → teks batas aktif dan 'Lanjut ke checkout' nonaktif */
});
test('lists orders and shows active ones on the account summary', async ({ page }) => {
  /* /akun/pesanan: dua kartu aktif dan riwayat; /akun: bagian 'Pesanan aktif' dengan kode */
});
test('hides other accounts\' orders behind the same not-found page (Review Focus 5)', async ({ page }) => {
  /* kode pesanan pelanggan5 dibuka sebagai pelanggan2 → teks halaman tidak ditemukan yang sama dengan kode acak 'L2-ZZZZZZZZ' */
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/web exec playwright test e2e/cart.spec.ts`
Expected: FAIL, karena `/checkout` belum ada.

- [ ] **Step 3: Implementasikan**

- [ ] **Step 4: Tes lulus, termasuk reservasi yang memakai QR**

Run: `pnpm --filter @lantai-dua/web exec playwright test e2e/cart.spec.ts e2e/reservation.spec.ts && pnpm typecheck && pnpm check`
Expected: PASS. Teks alternatif QR reservasi tidak berubah.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: checkout ambil di toko dan halaman Pesanan saya"
```

---

### Task 6: Wishlist

**Files:**
- Create: `apps/web/src/app/akun/wishlist/actions.ts`, `apps/web/src/components/product/wishlist-toggle.tsx`
- Modify: `apps/web/src/app/akun/wishlist/page.tsx`, `apps/web/src/components/product/product-view.tsx`, `apps/web/src/app/(public)/produk/[slug]/page.tsx`, `apps/web/src/lib/order-data.ts`
- Test: `apps/web/e2e/cart.spec.ts`

**Interfaces:**
- Consumes: Task 1 (`wishlist_items` dan RLS-nya), mapping kartu katalog di `catalog-data.ts` (`CatalogItem`, `ProductCard`).
- Produces:
  - `saveWishlistAction(productId: string)` dan `removeWishlistAction(productId: string)` → `{ ok } | { ok: false; error }`;
  - `listMyWishlist = cache(async (): Promise<CatalogItem[]>)` (urut terbaru disimpan, hanya produk yang ada di `catalog_items`);
  - `isInMyWishlist = cache(async (productId: string): Promise<boolean>)`;
  - `WishlistToggle({ productId, slug, viewer, saved })`: `aria-pressed` untuk pelanggan, tautan `/masuk?next=/produk/<slug>` untuk tamu, dan tidak tampil untuk staf.

- [ ] **Step 1: Tulis tes e2e yang gagal**

```ts
// cart.spec.ts (lanjutan)
test('saves a product to the wishlist and removes it', async ({ page }) => {
  /* produk B → 'Simpan ke wishlist' (aria-pressed false) → 'Tersimpan di wishlist' (true); /akun/wishlist berisi kartu B;
     'Hapus' → 'Wishlist masih kosong.' */
});
test('sends a guest to sign in before saving', async ({ page }) => {
  /* tamu: link 'Simpan ke wishlist' href '/masuk?next=%2Fproduk%2F<slug-B>' */
});
```

- [ ] **Step 2: Jalankan, pastikan gagal**

Run: `pnpm --filter @lantai-dua/web exec playwright test e2e/cart.spec.ts -g "wishlist|before saving"`
Expected: FAIL.

- [ ] **Step 3: Implementasikan**

- [ ] **Step 4: Verifikasi penuh**

Run: `pnpm test && pnpm typecheck && pnpm check && pnpm test:rls && pnpm e2e`
Expected: PASS semua. Tes yang di-skip atau gagal karena mesin berat dilaporkan apa adanya.

- [ ] **Step 5: Commit**

```bash
git add -A && git restore --staged .claude && git commit -m "feat: wishlist pelanggan dari halaman produk"
```

---

## Cakupan desain

| Desain | Task |
|---|---|
| §5.1 tambah ke keranjang, `?tambah=` | 1 (fungsi), 4 |
| §5.2 halaman keranjang, status baris, blocker | 1 (`cart_lines`), 3, 4 |
| §5.3 checkout, WhatsApp profil (A4), harga berubah | 2, 3, 5 |
| §5.4 Pesanan saya, detail, batal, Ringkasan | 2, 3, 5 |
| §5.5 wishlist | 1 (tabel), 6 |
| §5.6 header | 4 |
| §5.7 galat dan kosong | 3 (teks), 4, 5, 6 |
| §6.1 tabel dan pengaturan | 1 (P2, P4) |
| §6.2 fungsi dan trigger | 1, 2 (P3, P5) |
| §7 logika bersama | 3 |
| §8 web | 4, 5, 6 (P6–P10) |
| §9 tampilan | 4, 5, 6 |
| §10 pengujian | 1, 2 (DB); 3 (unit); 4, 5, 6 (e2e) |
| §11 risiko (stok dan tes paralel) | Global Constraints (akun dan data e2e) |
