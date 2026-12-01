import { expect, type Page, test } from '@playwright/test';
import {
  clearReservations,
  createTestUnit,
  deleteTestUnits,
  openMinutesToday,
  reserveAs,
  setUnitStatus,
  startsAtOn,
  wibDateIn,
} from './admin';
import { allProducts, variantLabelOf } from './data';

// Halaman showroom (desain 1C-4). Berurutan, dengan akun dan unit tes sendiri: tes lain berjalan
// paralel dan bergantung pada unit data contoh serta akun pelanggan1–3 (rencana 1C-4 P10).
test.describe.configure({ mode: 'serial' });

const CUSTOMER = 'pelanggan4@lantaidua.test';
const SKU = 'L2-LOG-GPXS2-BLK'; // belum punya unit di data contoh
const NAME = variantLabelOf(SKU);
const SLUG = allProducts.find((p) => p.variants.some((v) => v.sku === SKU))?.slug ?? '';
const KEYBOARD = variantLabelOf('L2-RKG-M75-BLU-FSV');
const UNITS = ['DM-S-001', 'DM-S-002'];
const ADDRESS = 'Jl. Contoh Raya No. 2, Surabaya';
const MAPS = 'https://www.google.com/maps/search/?api=1&query=Surabaya';
const DIRECTIONS =
  'Parkir motor di depan toko. Masuk lewat lantai 1, lalu naik tangga ke lantai 2. Meja demo ada di sebelah kanan tangga.';
const HOUR = 60 * 60 * 1000;

const row = (page: Page, name = NAME) =>
  page
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name, exact: true }) })
    .first();

/** Menit WIB sejak tengah malam, saat ini. */
function wibMinutesNow(): number {
  return Math.floor(((Date.now() + 7 * HOUR) % (24 * HOUR)) / 60_000);
}

async function isOpenNow(): Promise<boolean> {
  const hours = await openMinutesToday();
  const now = wibMinutesNow();
  return hours !== null && now >= hours.opens && now < hours.closes;
}

/**
 * Slot 30 menit pertama hari ini yang masih bisa dipesan (≥ 60 menit lagi, batas min_lead), dan
 * selesai sebelum tutup. Null kalau tidak ada.
 */
async function nextSlot(): Promise<{ startsAt: string; time: string } | null> {
  const hours = await openMinutesToday();
  if (!hours) return null;
  const need = wibMinutesNow() + 61;
  const start = hours.opens + Math.max(0, Math.ceil((need - hours.opens) / 30)) * 30;
  if (start + 30 > hours.closes) return null;
  const time = `${String(Math.floor(start / 60)).padStart(2, '0')}.${String(start % 60).padStart(2, '0')}`;
  return { startsAt: startsAtOn(wibDateIn(0), time), time };
}

async function resetUnits(): Promise<void> {
  for (const code of UNITS) await setUnitStatus(code, 'available');
}

test.beforeAll(async () => {
  await clearReservations([CUSTOMER]);
  for (const code of UNITS) await createTestUnit(code, SKU);
});

test.afterAll(async () => {
  await clearReservations([CUSTOMER]);
  await deleteTestUnits(UNITS);
});

test('shows open status, address, and units by variant to a guest', async ({ page }) => {
  await page.goto('/showroom');
  await expect(page.getByRole('heading', { level: 1, name: 'Showroom' })).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByText(/^(Buka sekarang · tutup \d\d\.\d\d|Tutup)/).first()).toBeVisible();
  await expect(main.getByText(ADDRESS).first()).toBeVisible();
  await expect(main.getByText('Lantai 2').first()).toBeVisible();
  const r = row(page);
  await expect(r.getByRole('link', { name: NAME })).toHaveAttribute(
    'href',
    `/produk/${SLUG}?varian=${SKU}`,
  );
  await expect(r.getByText(/^Tersedia( saat buka)? · 2 unit$/)).toBeVisible();
});

test('shows the desk line in the reservable area', async ({ page }) => {
  await page.goto('/showroom');
  const area = page.getByRole('region', { name: 'Meja Kontrol' });
  await expect(area.getByText(/^Meja dipesan (sekarang|saat buka): [0-3] dari 3/)).toBeVisible();
});

test('reflects bookings, walk-ins, and service', async ({ page }) => {
  const slot = await nextSlot();
  test.skip(!(await isOpenNow()) || slot === null, 'Toko tutup atau tidak ada slot lagi hari ini.');
  if (!slot) return;
  try {
    await reserveAs(CUSTOMER, [SKU], slot.startsAt);
    await page.goto('/showroom');
    await expect(row(page).getByText('Tersedia', { exact: true })).toBeVisible();

    await setUnitStatus('DM-S-002', 'servicing', new Date(Date.now() + 3 * HOUR));
    await page.reload();
    await expect(row(page).getByText(`Tersedia · dipesan mulai ${slot.time}`)).toBeVisible();

    await setUnitStatus('DM-S-001', 'in_use');
    await page.reload();
    await expect(row(page).getByText('Dipakai', { exact: true })).toBeVisible();

    await setUnitStatus('DM-S-001', 'servicing');
    await page.reload();
    await expect(row(page).getByText(/^Diservis · perkiraan selesai /)).toBeVisible();
  } finally {
    await resetUnits();
  }
});

test('filters by category through the URL', async ({ page }) => {
  await page.goto('/showroom');
  const chips = page.getByRole('navigation', { name: 'Kategori unit demo' });
  await chips.getByRole('link', { name: 'Keyboard', exact: true }).click();
  await expect(page).toHaveURL(/\/showroom\?kategori=keyboard$/);
  await expect(chips.getByRole('link', { name: 'Keyboard', exact: true })).toHaveAttribute(
    'aria-current',
    'true',
  );
  await expect(row(page, KEYBOARD)).toBeVisible();
  await expect(page.getByRole('link', { name: NAME, exact: true })).toHaveCount(0);
  await expect(page.getByText(/coba bebas, tanpa reservasi/)).toHaveCount(0);

  await chips.getByRole('link', { name: 'Semua', exact: true }).click();
  await expect(page).toHaveURL(/\/showroom$/);
  await expect(page.getByText(/coba bebas, tanpa reservasi/)).toBeVisible();

  await page.goto('/showroom?kategori=tidak-ada');
  await expect(row(page)).toBeVisible();
  await expect(row(page, KEYBOARD)).toBeVisible();
});

test('offers the free-try area, directions, hours, and WhatsApp', async ({ page }) => {
  await page.goto('/showroom');
  const main = page.getByRole('main');
  await expect(main.getByText('Meja Permukaan · coba bebas, tanpa reservasi')).toBeVisible();
  await expect(main.getByRole('link', { name: 'Mousepad kain', exact: true })).toHaveAttribute(
    'href',
    '/katalog/mousepad?demo=1',
  );

  const way = page.getByRole('region', { name: 'Cara ke sini' });
  await expect(
    way.getByRole('img', {
      name: 'Ilustrasi lantai dua LANTAI DUA: meja demo dengan mouse, keyboard, dan headset',
    }),
  ).toBeVisible();
  await expect(way.getByText(DIRECTIONS)).toBeVisible();
  await expect(way.getByText(ADDRESS)).toBeVisible();
  const map = way.getByRole('link', { name: 'Buka peta' });
  await expect(map).toHaveAttribute('href', MAPS);
  await expect(map).toHaveAttribute('target', '_blank');

  const hours = page.getByRole('region', { name: 'Jam buka (WIB)' });
  await expect(hours.getByText('Senin–Sabtu')).toBeVisible();
  await expect(hours.getByText('10.00–21.00')).toBeVisible();
  await expect(hours.getByText('(hari ini)')).toBeVisible();

  await expect(main.getByRole('link', { name: /Chat WhatsApp/ })).toHaveAttribute(
    'href',
    'https://wa.me/6281200000000?text=Halo%20LANTAI%20DUA%2C%20mau%20tanya%20soal%20showroom.',
  );
  await expect(main.getByRole('link', { name: /Lihat Jadwal Demo/ })).toHaveAttribute(
    'href',
    '/reservasi/baru',
  );
  await expect(main.getByText('Biar pasti kebagian, reservasi dulu.')).toBeVisible();
});

test('never shows unit or reservation codes (Review Focus 5)', async ({ page }) => {
  await clearReservations([CUSTOMER]);
  const slot = await nextSlot();
  const code = slot ? await reserveAs(CUSTOMER, [SKU], slot.startsAt) : null;
  await page.goto('/showroom');
  await expect(row(page)).toBeVisible();
  const html = await page.content();
  expect(html).not.toMatch(/DM-[A-Z]-\d{3}/);
  if (code) expect(html).not.toContain(code);
});

test('describes the next opening while the store is closed', async ({ page }) => {
  test.skip(await isOpenNow(), 'Toko sedang buka; status tutup dites di logika bersama.');
  await page.goto('/showroom');
  const main = page.getByRole('main');
  await expect(main.getByText(/^Tutup/).first()).toBeVisible();
  await expect(main.getByText(/^Status untuk /).first()).toBeVisible();
});

test('updates a guest page without reloading when units and bookings change', async ({ page }) => {
  const slot = await nextSlot();
  test.skip(!(await isOpenNow()) || slot === null, 'Toko tutup atau tidak ada slot lagi hari ini.');
  if (!slot) return;
  await clearReservations([CUSTOMER]);
  await resetUnits();
  try {
    await page.goto('/showroom');
    await expect(page.getByText('Diperbarui otomatis')).toBeVisible({ timeout: 20_000 });
    await expect(row(page).getByText(/^Tersedia · 2 unit$/)).toBeVisible();
    await page.evaluate(() => {
      (window as unknown as { __tetap: number }).__tetap = 1;
    });

    // Unit masuk servis di "konteks lain" (jalur trigger yang sama dengan operator).
    await setUnitStatus('DM-S-002', 'servicing', new Date(Date.now() + 3 * HOUR));
    await expect(row(page).getByText('Tersedia', { exact: true })).toBeVisible({ timeout: 15_000 });

    // Reservasi baru dari pelanggan lain.
    await reserveAs(CUSTOMER, [SKU], slot.startsAt);
    await expect(row(page).getByText(`Tersedia · dipesan mulai ${slot.time}`)).toBeVisible({
      timeout: 15_000,
    });

    // Halaman tidak pernah dimuat ulang penuh.
    expect(await page.evaluate(() => (window as unknown as { __tetap?: number }).__tetap)).toBe(1);
  } finally {
    await setUnitStatus('DM-S-002', 'available');
  }
});

test('reloads by itself when a booking starts, even without realtime (review I1)', async ({
  page,
}) => {
  const slot = await nextSlot();
  test.skip(!(await isOpenNow()) || slot === null, 'Toko tutup atau tidak ada slot lagi hari ini.');
  if (!slot) return;
  await clearReservations([CUSTOMER]);
  await reserveAs(CUSTOMER, [SKU], slot.startsAt);
  // Tanpa realtime, satu-satunya yang memuat ulang halaman adalah jadwal waktu. Percobaan koneksi
  // pertama menandai bahwa ShowroomLive sudah terpasang, jadi jadwalnya sudah dipasang sebelum jam
  // dimajukan (di mode dev, hidrasi bisa selesai beberapa detik setelah halaman tampil).
  let mounted: () => void = () => {};
  const live = new Promise<void>((resolve) => {
    mounted = resolve;
  });
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    mounted();
    ws.close();
  });
  await page.clock.install();
  await page.goto('/showroom');
  await expect(row(page)).toBeVisible();
  await live;
  const reload = page.waitForRequest(
    (r) => new URL(r.url()).pathname === '/showroom' && r.headers().rsc === '1',
    { timeout: 15_000 },
  );
  await page.clock.fastForward(Date.parse(slot.startsAt) - Date.now() + 5_000);
  await reload;
  await expect(page.getByText('Terputus')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Muat ulang' })).toBeVisible();
});

test('fits 360 px without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/showroom');
  await expect(page.getByRole('heading', { level: 1, name: 'Showroom' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
