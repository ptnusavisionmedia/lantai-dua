import { formatRupiah } from '@lantai-dua/shared/catalog';
import { expect, type Page, test } from '@playwright/test';
import {
  clearCustomerShop,
  setOrderStatus,
  setStockQty,
  setWhatsapp,
  stockQtyOf,
  whatsappOf,
} from './admin';
import { allProducts, fillLogin, login, variantLabelOf } from './data';

// Keranjang, checkout, pesanan, dan wishlist (desain 1D-1). Berurutan, dengan akun dan varian
// sendiri: tes lain berjalan paralel dan bergantung pada stok data contoh. Setiap pesanan paling
// banyak 1 unit per varian, dan stok dikembalikan persis di akhir.
test.describe.configure({ mode: 'serial' });

const CUSTOMER = 'pelanggan5@lantaidua.test';
const OPERATOR = 'operator1@lantaidua.test';
const WHATSAPP = '6281234500005';
const A = 'L2-LOG-GPXS2-BLK';
const B = 'L2-LSP-HATHOR-BLK';

const productOf = (sku: string) => {
  const p = allProducts.find((x) => x.variants.some((v) => v.sku === sku));
  if (!p) throw new Error(`Data uji tidak ada: ${sku}`);
  return p;
};
const urlOf = (sku: string) => `/produk/${productOf(sku).slug}?varian=${sku}`;
const priceOf = (sku: string) => productOf(sku).variants.find((v) => v.sku === sku)?.priceIdr ?? 0;
const line = (page: Page, sku: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('link', { name: variantLabelOf(sku) }) });
const header = (page: Page) => page.getByRole('banner');

const stock: Record<string, number> = {};

test.beforeAll(async () => {
  await clearCustomerShop(CUSTOMER);
  for (const sku of [A, B]) stock[sku] = await stockQtyOf(sku);
});
test.afterAll(async () => {
  await clearCustomerShop(CUSTOMER);
  for (const sku of [A, B]) await setStockQty(sku, stock[sku] ?? 0);
});

async function signedIn(page: Page, path: string): Promise<void> {
  await login(page, CUSTOMER, path);
  await expect(page).toHaveURL((url) => url.pathname === path.split('?')[0], { timeout: 15_000 });
}

test('a guest signs in and finds the item in the cart (Review Focus 4)', async ({ page }) => {
  await page.goto(urlOf(A));
  await page.getByRole('link', { name: 'Tambah ke keranjang' }).click();
  await expect(page).toHaveURL((url) => url.pathname === '/masuk');
  await fillLogin(page, CUSTOMER);
  await expect(line(page, A)).toBeVisible({ timeout: 15_000 });
  // Parameter `tambah` sudah dibuang, jadi memuat ulang tidak menambah lagi.
  await expect(page).toHaveURL((url) => url.pathname === '/keranjang' && url.search === '');
  await expect(header(page).getByRole('link', { name: 'Keranjang, 1 barang' })).toBeVisible();
  await page.reload();
  await expect(line(page, A).getByText('1', { exact: true })).toBeVisible();
  await expect(header(page).getByRole('link', { name: 'Keranjang, 1 barang' })).toBeVisible();
});

test('reloading while the item is still being added does not add it twice (Review Focus 4)', async ({
  page,
}) => {
  await clearCustomerShop(CUSTOMER);
  await signedIn(page, '/keranjang');
  let reached: () => void = () => {};
  const added = new Promise<void>((resolve) => {
    reached = resolve;
  });
  // Koneksi lambat: barangnya sudah masuk di server, jawabannya belum sampai. Hanya permintaan
  // pertama yang ditahan (dan dibatalkan oleh muat ulang); yang berikutnya jalan seperti biasa.
  let held = false;
  await page.route('**/keranjang*', async (route) => {
    if (route.request().method() !== 'POST' || held) return route.fallback();
    held = true;
    await route.fetch();
    reached();
  });
  await page.goto(`/keranjang?tambah=${A}`);
  await added;
  await page.reload();
  await expect(line(page, A)).toBeVisible();
  // Waktu bagi tambahan kedua untuk terjadi, kalau ada.
  await page.waitForTimeout(3000);
  await page.goto('/keranjang');
  await expect(header(page).getByRole('link', { name: 'Keranjang, 1 barang' })).toBeVisible();
});

test('an unknown item in the link shows a message, not an error', async ({ page }) => {
  await signedIn(page, '/keranjang?tambah=TIDAK-ADA');
  await expect(page.getByText('Barang ini sudah tidak dijual.')).toBeVisible();
  await expect(line(page, A)).toBeVisible();
});

test('a customer adds from the product page without leaving it', async ({ page }) => {
  await signedIn(page, urlOf(B));
  await page.getByRole('button', { name: 'Tambah ke keranjang' }).click();
  await expect(page.getByText('Masuk keranjang')).toBeVisible();
  await expect(page).toHaveURL((url) => url.pathname === `/produk/${productOf(B).slug}`);
  await expect(header(page).getByRole('link', { name: 'Keranjang, 2 barang' })).toBeVisible();
  await page.getByRole('link', { name: 'Lihat keranjang' }).click();
  await expect(line(page, B)).toBeVisible();
});

test('changes quantities, removes lines, and respects the limits', async ({ page }) => {
  await signedIn(page, '/keranjang');
  const more = line(page, A).getByRole('button', { name: /^Tambah jumlah/ });
  await more.click();
  await expect(page.getByText('3 dari 5 unit')).toBeVisible();
  await more.click();
  await expect(page.getByText('4 dari 5 unit')).toBeVisible();
  // Tiga per varian.
  await expect(more).toBeDisabled();
  const total = 3 * priceOf(A) + priceOf(B);
  await expect(page.getByText(formatRupiah(total), { exact: true })).toBeVisible();

  // Lima unit per pesanan.
  const moreB = line(page, B).getByRole('button', { name: /^Tambah jumlah/ });
  await moreB.click();
  await expect(page.getByText('5 dari 5 unit')).toBeVisible();
  await expect(moreB).toBeDisabled();

  await line(page, B)
    .getByRole('button', { name: /^Hapus/ })
    .click();
  await expect(line(page, B)).toHaveCount(0);
  await expect(page.getByText('3 dari 5 unit')).toBeVisible();
});

test('flags a line whose stock dropped after it was added (Review Focus 3)', async ({ page }) => {
  await signedIn(page, '/keranjang');
  await expect(line(page, A).getByText('Stok cukup')).toBeVisible();
  await setStockQty(A, 2);
  try {
    await page.reload();
    await expect(line(page, A).getByText('Stok tinggal 2. Kurangi jumlahnya.')).toBeVisible();
    await expect(page.getByText('Ada barang yang perlu diperbaiki dulu.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Lanjut ke checkout' })).toBeDisabled();
    await line(page, A)
      .getByRole('button', { name: /^Kurangi jumlah/ })
      .click();
    await expect(line(page, A).getByText('Stok cukup')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Lanjut ke checkout' })).toBeVisible();
  } finally {
    await setStockQty(A, stock[A] ?? 0);
  }
});

test('tells staff the cart is for customers', async ({ page }) => {
  await login(page, OPERATOR);
  await expect(page).toHaveURL('/operator', { timeout: 15_000 });
  await page.goto(urlOf(A));
  await expect(page.getByText('Keranjang hanya untuk akun pelanggan.')).toBeVisible();
  await expect(page.getByText('Tambah ke keranjang')).toHaveCount(0);
  await page.goto('/keranjang');
  await expect(page.getByText('Keranjang hanya untuk akun pelanggan.')).toBeVisible();
});

test('keeps the sign-in link on the cart page for guests', async ({ page }) => {
  await page.goto('/keranjang?tambah=ABC');
  await expect(page).toHaveURL(`/masuk?next=${encodeURIComponent('/keranjang?tambah=ABC')}`);
});

test('the cart fits 360 px without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signedIn(page, '/keranjang');
  await expect(line(page, A)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

// ── Checkout dan Pesanan saya ─────────────────────────────────────────────────

const ORDER_URL = /\/akun\/pesanan\/L2-[2-9A-HJKMNP-Z]{8}(\?baru=1)?$/;

async function resetShop(): Promise<void> {
  await clearCustomerShop(CUSTOMER);
  for (const sku of [A, B]) await setStockQty(sku, stock[sku] ?? 0);
}

/** Pelanggan yang sudah masuk menambah satu unit lewat tautan, lalu membuka checkout. */
async function toCheckout(page: Page, sku: string): Promise<void> {
  await page.goto(`/keranjang?tambah=${sku}`);
  await expect(page.getByText('Barang masuk keranjang.')).toBeVisible();
  await page.getByRole('link', { name: 'Lanjut ke checkout' }).click();
  await expect(page).toHaveURL('/checkout');
}

async function order(page: Page, sku: string): Promise<string> {
  await toCheckout(page, sku);
  await page.getByRole('button', { name: 'Buat pesanan' }).click();
  await expect(page).toHaveURL(ORDER_URL);
  return new URL(page.url()).pathname.split('/').at(-1) ?? '';
}

test('checks out and shows the code, QR, and waiting status', async ({ page }) => {
  await resetShop();
  await signedIn(page, '/keranjang');
  await toCheckout(page, A);
  await expect(page.getByLabel('Nama pengambil')).toHaveValue('Bayu Saputra');
  await expect(page.getByLabel('Nomor WhatsApp pengambil')).toHaveValue('0812-3450-0005');
  await expect(page.getByLabel('Nomor WhatsApp lu')).toHaveCount(0);
  await expect(page.getByText(variantLabelOf(A))).toBeVisible();
  await expect(page.getByText('Ambil dan bayar di toko. Tunai, QRIS, atau debit.')).toBeVisible();
  await page.getByLabel('Nama pengambil').fill('Adik Bayu');
  await page.getByLabel('Catatan (opsional)').fill('Diambil sore');
  await page.getByRole('button', { name: 'Buat pesanan' }).click();

  await expect(page).toHaveURL(ORDER_URL);
  const code = new URL(page.url()).pathname.split('/').at(-1) ?? '';
  await expect(page.getByText('Pesanan dibuat.')).toBeVisible();
  await expect(page.getByRole('img', { name: `QR ${code}` })).toBeVisible();
  await expect(page.getByText('Menunggu disiapkan').first()).toBeVisible();
  await expect(page.getByText('Adik Bayu')).toBeVisible();
  await expect(page.getByText('Diambil sore')).toBeVisible();
  await expect(
    page.getByText('Bayar di toko saat mengambil. Tunai, QRIS, atau debit.'),
  ).toBeVisible();
  expect(await stockQtyOf(A)).toBe((stock[A] ?? 0) - 1);

  await page.goto('/keranjang');
  await expect(page.getByText('Keranjang masih kosong.')).toBeVisible();
  await expect(header(page).getByRole('link', { name: 'Keranjang', exact: true })).toBeVisible();
});

test('cancels a waiting order and returns the stock', async ({ page }) => {
  await signedIn(page, '/akun/pesanan');
  await page.getByRole('link', { name: /^Detail pesanan L2-/ }).click();
  await page.getByRole('button', { name: 'Batalkan pesanan' }).click();
  await page.getByRole('button', { name: 'Ya, batalkan' }).click();
  await expect(page.getByText('Dibatalkan').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Batalkan pesanan' })).toHaveCount(0);
  await expect(page.getByRole('img', { name: /^QR / })).toHaveCount(0);
  expect(await stockQtyOf(A)).toBe(stock[A]);
});

test('explains why an order being prepared can no longer be cancelled', async ({ page }) => {
  await resetShop();
  await signedIn(page, '/keranjang');
  const code = await order(page, A);
  // Staf mulai menyiapkan selagi halaman pelanggan masih terbuka.
  await setOrderStatus(code, 'preparing');
  await page.getByRole('button', { name: 'Batalkan pesanan' }).click();
  await page.getByRole('button', { name: 'Ya, batalkan' }).click();
  await expect(
    page.getByText('Pesanan ini sudah tidak bisa dibatalkan. Statusnya baru saja berubah.'),
  ).toBeVisible();
  await expect(page.getByText('Sedang disiapkan').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Batalkan pesanan' })).toHaveCount(0);
});

test('sends a stale cart back with the line marked (Review Focus 3)', async ({ page }) => {
  await resetShop();
  await signedIn(page, '/keranjang');
  await toCheckout(page, A);
  await toCheckout(page, A);
  await setStockQty(A, 1);
  try {
    await page.getByRole('button', { name: 'Buat pesanan' }).click();
    await expect(page).toHaveURL((url) => url.pathname === '/keranjang');
    await expect(
      page.getByText('Stok beberapa barang tidak cukup. Cek keranjang lagi.'),
    ).toBeVisible();
    await expect(line(page, A).getByText('Stok tinggal 1. Kurangi jumlahnya.')).toBeVisible();

    // Setelah barisnya dibenerin, penolakannya tidak lagi berlaku dan pesannya hilang.
    await line(page, A)
      .getByRole('button', { name: /^Kurangi jumlah/ })
      .click();
    await expect(page.getByRole('link', { name: 'Lanjut ke checkout' })).toBeVisible();
    await expect(
      page.getByText('Stok beberapa barang tidak cukup. Cek keranjang lagi.'),
    ).toHaveCount(0);
  } finally {
    await setStockQty(A, stock[A] ?? 0);
  }
});

test('asks again when the total changed since the page was opened', async ({ page, context }) => {
  await resetShop();
  await signedIn(page, '/keranjang');
  await toCheckout(page, A);
  // Tab lain menambah satu unit, jadi total di halaman ini sudah basi.
  const other = await context.newPage();
  await other.goto(`/keranjang?tambah=${A}`);
  await expect(other.getByText('Barang masuk keranjang.')).toBeVisible();
  await other.close();

  await page.getByRole('button', { name: 'Buat pesanan' }).click();
  await expect(
    page.getByText('Harga ada yang berubah. Cek lagi totalnya sebelum memesan.'),
  ).toBeVisible();
  await expect(page.getByText(formatRupiah(2 * priceOf(A))).first()).toBeVisible();
  await page.getByRole('button', { name: 'Buat pesanan' }).click();
  await expect(page).toHaveURL(ORDER_URL);
});

test('points to the order when the checkout answer is lost on the way', async ({ page }) => {
  await resetShop();
  await signedIn(page, '/keranjang');
  await toCheckout(page, A);
  // Permintaan sampai ke server dan pesanan dibuat, tetapi jawabannya tidak pernah diterima.
  await page.route('**/checkout', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await route.fetch({ maxRedirects: 0 });
    await route.abort('connectionreset');
  });
  await page.getByRole('button', { name: 'Buat pesanan' }).click();
  await expect(page.getByText(/^Jawaban dari toko tidak sampai./)).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'Pesanan saya' })).toBeVisible();

  // Menekan lagi membawa ke keranjang yang sudah kosong, dan halaman itu menunjuk ke pesanannya.
  await page.unroute('**/checkout');
  await page.getByRole('button', { name: 'Buat pesanan' }).click();
  await expect(page).toHaveURL((url) => url.pathname === '/keranjang');
  await expect(page.getByText(/^Lu punya 1 pesanan aktif./)).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Pesanan saya' }).click();
  await expect(page.getByRole('region', { name: 'Aktif' }).getByRole('article')).toHaveCount(1);
});

test('asks for a WhatsApp number once when the profile has none (A4)', async ({ page }) => {
  await resetShop();
  await setWhatsapp(CUSTOMER, null);
  try {
    await signedIn(page, '/keranjang');
    await toCheckout(page, A);
    await page.getByRole('button', { name: 'Buat pesanan' }).click();
    await expect(page.getByText('Nomor WhatsApp belum benar.').first()).toBeVisible();
    await page.getByLabel('Nomor WhatsApp lu').fill('0812 9999 8888');
    // Nomor pengambil mengikuti nomor profil sampai diisi sendiri.
    await expect(page.getByLabel('Nomor WhatsApp pengambil')).toHaveValue('0812 9999 8888');
    await page.getByLabel('Nomor WhatsApp pengambil').fill('0812 7777 6666');
    await page.getByRole('button', { name: 'Buat pesanan' }).click();
    await expect(page).toHaveURL(ORDER_URL);
    await expect(page.getByText('0812-7777-6666')).toBeVisible();
    expect(await whatsappOf(CUSTOMER)).toBe('6281299998888');
  } finally {
    await setWhatsapp(CUSTOMER, WHATSAPP);
  }
});

test('stops a third active order and lists orders in the account', async ({ page }) => {
  await resetShop();
  await signedIn(page, '/keranjang');
  const first = await order(page, A);
  const second = await order(page, B);
  await page.goto(`/keranjang?tambah=${A}`);
  await expect(
    page.getByText('Lu sudah punya 2 pesanan aktif. Selesaikan atau batalkan salah satunya dulu.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lanjut ke checkout' })).toBeDisabled();
  // Membuka checkout langsung lewat URL juga kembali ke keranjang.
  await page.goto('/checkout');
  await expect(page).toHaveURL('/keranjang');

  await page.getByRole('link', { name: 'Pesanan saya' }).click();
  await expect(page).toHaveURL('/akun/pesanan');
  const active = page.getByRole('region', { name: 'Aktif' });
  await expect(active.getByRole('article')).toHaveCount(2);
  await expect(active.getByRole('article').first()).toContainText(second);

  await page.goto('/akun');
  const summary = page.getByRole('region', { name: 'Pesanan aktif' });
  for (const code of [first, second]) await expect(summary.getByText(code)).toBeVisible();
});

test("hides other accounts' orders behind the same not-found page (Review Focus 5)", async ({
  page,
}) => {
  await signedIn(page, '/akun/pesanan');
  const href = await page
    .getByRole('link', { name: /^Detail pesanan L2-/ })
    .first()
    .getAttribute('href');
  await page.context().clearCookies();
  await login(page, 'pelanggan2@lantaidua.test', '/akun/pesanan');
  await expect(page).toHaveURL('/akun/pesanan', { timeout: 15_000 });
  for (const path of [href ?? '', '/akun/pesanan/L2-ZZZZZZZZ', '/akun/pesanan/apa-saja']) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Pesanan tidak ditemukan' })).toBeVisible();
  }
});

test('checkout and order pages fit 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const fits = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  await resetShop();
  await signedIn(page, '/keranjang');
  await toCheckout(page, A);
  await fits();
  await page.getByRole('button', { name: 'Buat pesanan' }).click();
  await expect(page).toHaveURL(ORDER_URL);
  await fits();
  await page.goto('/akun/pesanan');
  await fits();
});

// ── Wishlist ──────────────────────────────────────────────────────────────────

test('saves a product to the wishlist and removes it', async ({ page }) => {
  await resetShop();
  await signedIn(page, '/akun/wishlist');
  await expect(page.getByText('Wishlist masih kosong.')).toBeVisible();

  for (const sku of [A, B]) {
    await page.goto(urlOf(sku));
    const save = page.getByRole('button', { name: 'Simpan ke wishlist' });
    await expect(save).toHaveAttribute('aria-pressed', 'false');
    await save.click();
    await expect(page.getByRole('button', { name: 'Tersimpan di wishlist' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  }
  await page.reload();
  await expect(page.getByRole('button', { name: 'Tersimpan di wishlist' })).toBeVisible();

  await page.goto('/akun/wishlist');
  const cards = page.getByTestId('product-card');
  await expect(cards).toHaveCount(2);
  // Terbaru disimpan dulu, dengan status stok dan demo dalam kata.
  await expect(cards.first()).toContainText(productOf(B).modelName);
  await expect(cards.first()).toContainText('Stok tersedia');

  await page.getByRole('button', { name: `Hapus ${productOf(B).modelName} dari wishlist` }).click();
  await expect(cards).toHaveCount(1);

  // Tombol di detail produk juga bisa melepasnya.
  await page.goto(urlOf(A));
  await page.getByRole('button', { name: 'Tersimpan di wishlist' }).click();
  await expect(page.getByRole('button', { name: 'Simpan ke wishlist' })).toBeVisible();
  await page.goto('/akun/wishlist');
  await expect(page.getByText('Wishlist masih kosong.')).toBeVisible();
});

test('sends a guest to sign in before saving, and hides the button from staff', async ({
  page,
}) => {
  await page.goto(urlOf(B));
  await expect(page.getByRole('link', { name: 'Simpan ke wishlist' })).toHaveAttribute(
    'href',
    `/masuk?next=${encodeURIComponent(`/produk/${productOf(B).slug}`)}`,
  );
  await login(page, OPERATOR);
  await expect(page).toHaveURL('/operator', { timeout: 15_000 });
  await page.goto(urlOf(B));
  await expect(page.getByText('Keranjang hanya untuk akun pelanggan.')).toBeVisible();
  await expect(page.getByText('Simpan ke wishlist')).toHaveCount(0);
});
