import { formatRupiah } from '@lantai-dua/shared/catalog';
import { expect, type Page, test } from '@playwright/test';
import { clearCustomerShop, setStockQty, stockQtyOf } from './admin';
import { allProducts, fillLogin, login, variantLabelOf } from './data';

// Keranjang, checkout, pesanan, dan wishlist (desain 1D-1). Berurutan, dengan akun dan varian
// sendiri: tes lain berjalan paralel dan bergantung pada stok data contoh. Setiap pesanan paling
// banyak 1 unit per varian, dan stok dikembalikan persis di akhir.
test.describe.configure({ mode: 'serial' });

const CUSTOMER = 'pelanggan5@lantaidua.test';
const OPERATOR = 'operator1@lantaidua.test';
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
