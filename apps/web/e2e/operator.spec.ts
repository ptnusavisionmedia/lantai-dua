import { expect, type Page, test } from '@playwright/test';
import {
  addUnitHistory,
  clearReservations,
  createTestUnit,
  deleteTestUnits,
  markItemLost,
  minutesFromNow,
  openMinutesToday,
  reservationStatus,
  reserveAs,
  setUnitStatus,
  setWhatsapp,
  shiftReservation,
  startsAtOn,
  unitOfItem,
  updateReservation,
  wibDateIn,
  wibFields,
} from './admin';
import { login, variantLabelOf } from './data';

// Berurutan: satu pelanggan tidak boleh punya dua reservasi aktif yang tumpang tindih,
// jadi setiap tes menutup reservasinya sendiri sebelum tes berikutnya.
test.describe.configure({ mode: 'serial' });

const OPERATOR = 'operator1@lantaidua.test';
const CUSTOMER = 'pelanggan1@lantaidua.test'; // Raka Pratama
const HEADSET = 'L2-DBE-GS1XPRO-STD'; // unit DM-H-001, kategori dengan catatan kebersihan
const KEYBOARD = 'L2-KCH-K8PRO-BRN';

/** Sekarang + `min` menit, tetapi tidak sebelum awal hari ini (WIB), supaya sesi tetap "hari ini". */
function at(min: number): Date {
  const todayStart = Date.parse(startsAtOn(wibDateIn(0), '00.00'));
  return new Date(Math.max(minutesFromNow(min).getTime(), todayStart));
}

/** Reservasi pelanggan dibuat di slot masa depan, lalu digeser ke `start`. */
async function make(skus: string[], start: Date, note: string | null = null): Promise<string> {
  const code = await reserveAs(CUSTOMER, skus, startsAtOn(wibDateIn(9), '12.00'), note);
  await shiftReservation(code, start);
  return code;
}

async function asOperator(page: Page, path = '/operator'): Promise<void> {
  await login(page, OPERATOR);
  await expect(page).toHaveURL('/operator', { timeout: 15_000 });
  if (path !== '/operator') await page.goto(path);
}

const rowOf = (page: Page, code: string) => page.locator('article', { hasText: code });

let first = '';
let cancelled = '';

test.beforeAll(async () => {
  await clearReservations([CUSTOMER]);
  await setWhatsapp(CUSTOMER, '6281234500001');
});

test.afterAll(async () => {
  await clearReservations([CUSTOMER]);
});

test("shows today's reservation with contact, units, hygiene note, and note", async ({ page }) => {
  first = await make([HEADSET, KEYBOARD], at(-5), 'Bawa mouse lama');
  await asOperator(page);
  const row = rowOf(page, first);
  await expect(row).toBeVisible();
  await expect(row.getByText('Raka Pratama')).toBeVisible();
  await expect(row.getByRole('link', { name: '0812-3450-0001' })).toHaveAttribute(
    'href',
    'https://wa.me/6281234500001',
  );
  await expect(row.getByText(variantLabelOf(HEADSET))).toBeVisible();
  await expect(row.getByText('DM-H-001')).toBeVisible();
  await expect(row.getByText('Meja Kontrol').first()).toBeVisible();
  await expect(
    row.getByText('Pasang cover telinga sekali pakai sebelum dipakai pelanggan.'),
  ).toBeVisible();
  await expect(row.getByText('Bawa mouse lama')).toBeVisible();
  await expect(row.getByText('Terjadwal', { exact: true })).toBeVisible();
  await expect(row.getByText('Baru', { exact: true })).toBeVisible();
});

test('checks in and completes from the timeline, with undo', async ({ page }) => {
  await asOperator(page);
  const row = rowOf(page, first);
  await row.getByRole('button', { name: 'Check-in', exact: true }).click();
  await expect(row.getByRole('button', { name: 'Selesai', exact: true })).toBeVisible();
  await expect(row.getByRole('button', { name: 'Urungkan check-in' })).toBeVisible();
  await row.getByRole('button', { name: 'Selesai', exact: true }).click();
  await expect(row.getByRole('button', { name: 'Urungkan selesai' })).toBeVisible();
  await expect(row.getByText('Selesai', { exact: true })).toBeVisible();
  expect(await reservationStatus(first)).toBe('completed');
});

test('marks a no-show on the detail page and still lets a late customer in', async ({ page }) => {
  const code = await make(['L2-RKG-M75-BLK-VIR'], at(-20));
  await asOperator(page, `/operator/reservasi/${code}`);
  await page.getByRole('button', { name: 'Tidak datang', exact: true }).click();
  // Tombolnya hilang setelah status berubah; teks yang tersisa adalah chip status.
  await expect(page.getByRole('button', { name: 'Tidak datang', exact: true })).toHaveCount(0);
  await expect(page.getByText('Tidak datang', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check-in', exact: true })).toBeVisible();
  expect(await reservationStatus(code)).toBe('no_show');
  await updateReservation(code, { status: 'cancelled', cancel_reason: 'bersih-bersih tes' });
});

test('cancels with a reason that the customer can read', async ({ page, browser }) => {
  cancelled = await make(['L2-RZR-DAV3PRO-BLK'], at(90));
  await asOperator(page, `/operator/reservasi/${cancelled}`);
  await page.getByRole('button', { name: 'Batalkan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Batalkan reservasi ini?' });
  await expect(dialog.getByText('Alasan ini tampil di halaman reservasi pelanggan.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Batalkan reservasi' }).click();
  await expect(dialog.getByText('Tulis alasan pembatalan (3–200 karakter).')).toBeVisible();
  await dialog.getByLabel('Alasan pembatalan').fill('Unit sedang dibersihkan');
  await dialog.getByRole('button', { name: 'Batalkan reservasi' }).click();
  await expect(page.getByText('Dibatalkan', { exact: true })).toBeVisible();
  await expect(page.getByText('Unit sedang dibersihkan')).toBeVisible();

  const customer = await browser.newContext();
  const customerPage = await customer.newPage();
  await login(customerPage, CUSTOMER, `/akun/reservasi/${cancelled}`);
  await expect(customerPage).toHaveURL(new RegExp(`/akun/reservasi/${cancelled}`), {
    timeout: 15_000,
  });
  await expect(customerPage.getByText('Dibatalkan toko', { exact: true })).toBeVisible();
  await expect(customerPage.getByText('Alasan dari toko: Unit sedang dibersihkan')).toBeVisible();
  await customer.close();
});

test('opens a reservation from a typed code and explains bad ones', async ({ page }) => {
  await asOperator(page);
  const field = page.getByLabel('Kode reservasi');
  await field.fill(cancelled.replace('L2D-', '').toLowerCase());
  await field.press('Enter');
  await expect(page).toHaveURL(`/operator/reservasi/${cancelled}`);

  await page.goto('/operator');
  await page.getByLabel('Kode reservasi').fill('zzz');
  await page.getByRole('button', { name: 'Buka' }).click();
  await expect(page.getByText('Kode tidak dikenali. Contoh: L2D-H7K3QX9P')).toBeVisible();

  await page.goto('/operator/reservasi/L2D-22222222');
  await expect(page.getByText('Kode reservasi tidak ditemukan')).toBeVisible();
  await expect(page.getByLabel('Kode reservasi')).toBeVisible();
});

test('lists unrecorded reservations for correction', async ({ page }) => {
  const code = await make(['L2-PRS-ESS75HE-SBK'], new Date(startsAtOn(wibDateIn(-1), '14.00')));
  await updateReservation(code, { status: 'unrecorded' });
  await asOperator(page);
  const corrections = page.getByRole('region', { name: /Perlu dikoreksi/ });
  const row = corrections.locator('article', { hasText: code });
  await expect(row.getByText('Raka Pratama')).toBeVisible();
  await row.getByRole('button', { name: 'Datang', exact: true }).click();
  await expect(page.locator('article', { hasText: code })).toHaveCount(0);
  expect(await reservationStatus(code)).toBe('completed');
});

test('keeps customers out of the operator pages', async ({ page }) => {
  await login(page, CUSTOMER);
  await expect(page).toHaveURL('/akun', { timeout: 15_000 });
  await page.goto('/operator');
  await expect(page).toHaveURL('/akun');
});

test('fits a 360 px screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await asOperator(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('shows a new reservation without reloading', async ({ page }) => {
  await asOperator(page);
  await expect(page.getByText('Langsung', { exact: true })).toBeVisible({ timeout: 15_000 });
  let reloaded = false;
  page.on('load', () => {
    reloaded = true;
  });
  const code = await make(['L2-VTX-IGNIXR1PRO-BLK'], at(-5));
  await expect(rowOf(page, code)).toBeVisible({ timeout: 10_000 });
  expect(reloaded).toBe(false);
  await updateReservation(code, { status: 'cancelled', cancel_reason: 'bersih-bersih tes' });
});

test('stays live after visiting a detail page and coming back', async ({ page }) => {
  await asOperator(page);
  await expect(page.getByText('Langsung', { exact: true })).toBeVisible({ timeout: 15_000 });
  await rowOf(page, first)
    .getByRole('link', { name: new RegExp(first) })
    .click();
  await expect(page).toHaveURL(`/operator/reservasi/${first}`);
  await page.getByRole('link', { name: '← Hari ini' }).click();
  await expect(page).toHaveURL('/operator');
  await expect(page.getByText('Langsung', { exact: true })).toBeVisible({ timeout: 15_000 });
  const code = await make(['L2-VTX-IGNIXR1PRO-BLK'], at(-5));
  await expect(rowOf(page, code)).toBeVisible({ timeout: 10_000 });
  await updateReservation(code, { status: 'cancelled', cancel_reason: 'bersih-bersih tes' });
});

test('says when the live connection is lost, with a reload button big enough to tap', async ({
  page,
}) => {
  test.setTimeout(60_000);
  // Semua koneksi realtime langsung ditutup, seperti Wi-Fi yang hilang.
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    ws.close();
  });
  await asOperator(page);
  await expect(page.getByText('Menyambung ulang…', { exact: true })).toBeVisible();
  const reload = page.getByRole('button', { name: 'Muat ulang' });
  await expect(reload).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Terputus', { exact: true })).toBeVisible();
  expect((await reload.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
});

test('explains a blocked camera and keeps the code field usable', async ({ page }) => {
  await asOperator(page);
  await page.getByRole('button', { name: 'Scan kamera' }).click();
  const dialog = page.getByRole('dialog', { name: 'Scan QR reservasi' });
  await expect(dialog.getByText('Kamera tidak bisa dipakai. Ketik kodenya saja.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Tutup' }).click();
  await expect(dialog).toBeHidden();
  await page.getByLabel('Kode reservasi').fill(first);
  await page.getByRole('button', { name: 'Buka' }).click();
  await expect(page).toHaveURL(`/operator/reservasi/${first}`);
});

// ── Unit demo (Fase 1C-3, desain §5.1–§5.6) ───────────────────────────────────
// Unit tes DM-E-001 dan DM-E-002 untuk DeathAdder V3 Pro · Black. Kodenya lebih kecil dari unit
// data contoh, jadi reservasi baru varian itu mendapat DM-E-001 lebih dulu (rencana 1C-3 P6).

test.describe('unit demo', () => {
  const DAV3 = 'L2-RZR-DAV3PRO-BLK';
  const U1 = 'DM-E-001';
  const U2 = 'DM-E-002';
  const unitRow = (page: Page, code: string) =>
    page.locator('#unit li', { has: page.getByRole('link', { name: code, exact: true }) });

  /** Toko buka sekarang dan masih buka minimal 60 menit lagi (jendela pinjam utuh). */
  async function openLongEnough(): Promise<boolean> {
    const hours = await openMinutesToday();
    if (!hours) return false;
    const { time } = wibFields(new Date());
    const now = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    return now >= hours.opens && now + 60 <= hours.closes;
  }

  test.beforeAll(async () => {
    await clearReservations([CUSTOMER]);
    await createTestUnit(U1, DAV3);
    await createTestUnit(U2, DAV3);
  });
  test.beforeEach(async () => {
    await clearReservations([CUSTOMER]);
    await setUnitStatus(U1, 'available');
    await setUnitStatus(U2, 'available');
  });
  test.afterAll(async () => {
    await clearReservations([CUSTOMER]);
    await deleteTestUnits([U1, U2]);
  });

  test('marks a unit as serviced and moves the reservation to another unit', async ({ page }) => {
    const code = await make([DAV3], at(180));
    expect(await unitOfItem(code, DAV3)).toBe(U1);
    await asOperator(page, `/operator/unit/${U1}`);
    await page.getByRole('radio', { name: 'Diservis' }).check();
    const until = wibFields(minutesFromNow(240));
    await page.getByLabel('Tanggal').fill(until.date);
    await page.getByLabel('Jam').fill(until.time);
    await page.getByLabel('Catatan (opsional)').fill('Klik kiri dobel');
    await page.getByRole('button', { name: 'Simpan' }).click();
    await expect(
      page.getByText(`1 reservasi dipindah ke unit lain: ${code} (${U2}).`, { exact: false }),
    ).toBeVisible();
    expect(await unitOfItem(code, DAV3)).toBe(U2);
    await expect(page.getByText('Klik kiri dobel')).toBeVisible();
  });

  test('shows a reservation without a unit under Perlu perhatian and heals it', async ({
    page,
  }) => {
    const code = await make([DAV3, HEADSET], at(180));
    await markItemLost(code, DAV3, U2);
    await setUnitStatus(U2, 'servicing', minutesFromNow(180));
    await asOperator(page);
    const attention = page.getByRole('region', { name: /Perlu perhatian/ });
    await expect(attention.getByText('Reservasi belum dapat unit (1)')).toBeVisible();
    const row = attention.locator('li', { hasText: code });
    await expect(row.getByText(`belum dapat unit (${U2} diservis)`)).toBeVisible();
    await expect(row.getByRole('link', { name: '0812-3450-0001' })).toHaveAttribute(
      'href',
      /^https:\/\/wa\.me\/6281234500001\?text=/,
    );
    await expect(unitRow(page, U2).getByText(/^Diservis sampai /)).toBeVisible();

    await page.goto(`/operator/unit/${U2}`);
    await page.getByRole('radio', { name: 'Tersedia' }).check();
    await page.getByRole('button', { name: 'Simpan' }).click();
    await expect(page.getByText(`1 reservasi dapat unitnya lagi: ${code}.`)).toBeVisible();
    expect(await unitOfItem(code, DAV3)).toBe(U2);
  });

  test('lends a safe unit to a walk-in and takes it back', async ({ page }) => {
    test.skip(!(await openLongEnough()), 'Toko tutup atau hampir tutup.');
    await asOperator(page);
    const row = unitRow(page, U1);
    await expect(row.getByText('Tersedia · aman dipinjamkan')).toBeVisible();
    await row.getByRole('button', { name: 'Pinjamkan' }).click();
    await expect(row.getByText(/^Dipakai walk-in sejak /)).toBeVisible();
    await row.getByRole('button', { name: 'Selesai dipakai' }).click();
    await expect(row.getByText('Tersedia · aman dipinjamkan')).toBeVisible();
  });

  test('does not offer Pinjamkan for a unit booked in the lending window', async ({ page }) => {
    test.skip(!(await openLongEnough()), 'Toko tutup atau hampir tutup.');
    const code = await make([DAV3], at(10));
    expect(await unitOfItem(code, DAV3)).toBe(U1);
    await asOperator(page);
    const row = unitRow(page, U1);
    await expect(row.getByText(/^Tersedia · dipesan /)).toBeVisible();
    await expect(row.getByRole('button', { name: 'Pinjamkan' })).toHaveCount(0);
  });

  test('shows a checked-in unit as in session', async ({ page }) => {
    const code = await make([DAV3], at(-5));
    await updateReservation(code, { status: 'checked_in' });
    await asOperator(page);
    await expect(unitRow(page, U1).getByText(`Dipakai sesi ${code}`)).toBeVisible();
  });

  test('updates the board in another tab without reloading', async ({ page }) => {
    await asOperator(page);
    await expect(page.getByText('Langsung', { exact: true })).toBeVisible({ timeout: 15_000 });
    await setUnitStatus(U1, 'in_use');
    await expect(unitRow(page, U1).getByText(/^Dipakai walk-in sejak /)).toBeVisible({
      timeout: 10_000,
    });
  });

  test('refuses a quick action from a stale board', async ({ page }) => {
    test.skip(!(await openLongEnough()), 'Toko tutup atau hampir tutup.');
    // Tanpa realtime, papan di tab ini tidak tahu unitnya baru saja diservis.
    await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
      ws.close();
    });
    await asOperator(page);
    const row = unitRow(page, U1);
    await expect(row.getByRole('button', { name: 'Pinjamkan' })).toBeVisible();
    await setUnitStatus(U1, 'servicing', minutesFromNow(120));
    await row.getByRole('button', { name: 'Pinjamkan' }).click();
    await expect(
      page.getByText('Status unit ini baru saja berubah. Data sudah dimuat ulang.'),
    ).toBeVisible();
    await expect(row.getByText(/^Diservis sampai /)).toBeVisible();
  });

  test('lists units that need a service check', async ({ page }) => {
    await setUnitStatus(U2, 'servicing', null);
    await asOperator(page);
    const attention = page.getByRole('region', { name: /Perlu perhatian/ });
    const row = attention.locator('li', { hasText: U2 });
    await expect(row.getByText('Diservis · belum ada perkiraan')).toBeVisible();
    await expect(row.getByRole('link', { name: 'Perpanjang' })).toHaveAttribute(
      'href',
      `/operator/unit/${U2}`,
    );
  });

  test('rejects a bad estimate with a message', async ({ page }) => {
    await asOperator(page, `/operator/unit/${U1}`);
    await page.getByRole('radio', { name: 'Diservis' }).check();
    const past = wibFields(minutesFromNow(-24 * 60));
    await page.getByLabel('Tanggal').fill(past.date);
    await page.getByLabel('Jam').fill(past.time);
    await page.getByRole('button', { name: 'Simpan' }).click();
    await expect(page.getByText('Perkiraan selesai harus setelah sekarang.')).toBeVisible();
  });

  test('returns 404 for an unknown unit and keeps customers out', async ({ page }) => {
    await asOperator(page, '/operator/unit/DM-Z-999');
    await expect(page.getByRole('heading', { name: 'Unit demo tidak ditemukan' })).toBeVisible();
    await page.context().clearCookies();
    await login(page, CUSTOMER);
    await expect(page).toHaveURL('/akun', { timeout: 15_000 });
    await page.goto(`/operator/unit/${U1}`);
    await expect(page).toHaveURL('/akun');
  });

  test('reloads the board when the lending window moves (review I1)', async ({ page }) => {
    test.skip(!(await openLongEnough()), 'Toko tutup atau hampir tutup.');
    // Tanpa realtime, satu-satunya yang memuat ulang papan adalah jadwal waktu. Jadwalnya dihitung
    // dari jam server saat render, jadi jam baru boleh dimajukan setelah LiveRefresh terpasang. Tanda
    // terpasangnya: percobaan koneksi realtime dari halaman ini (Supabase mencoba lagi setelah ditutup).
    let connected: () => void = () => {};
    await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
      connected();
      ws.close();
    });
    await asOperator(page);
    await page.clock.install();
    await page.goto('/operator');
    await expect(page.getByRole('heading', { name: 'Unit demo' })).toBeVisible();
    await new Promise<void>((resolve) => {
      connected = resolve;
    });
    const reload = page.waitForRequest(
      (r) => new URL(r.url()).pathname === '/operator' && r.headers().rsc === '1',
      { timeout: 15_000 },
    );
    await page.clock.fastForward('31:00');
    await reload;
  });

  test('lists current reservations of a unit with a long history (review I3)', async ({ page }) => {
    test.setTimeout(90_000);
    // Lebih dari batas 1000 baris PostgREST, lalu reservasi yang masih aktif dibuat paling akhir.
    await addUnitHistory(CUSTOMER, U1, DAV3, 1005);
    const code = await make([DAV3], at(180));
    expect(await unitOfItem(code, DAV3)).toBe(U1);
    await asOperator(page, `/operator/unit/${U1}`);
    const list = page.getByRole('region', { name: 'Reservasi unit ini' });
    await expect(list.getByRole('link', { name: code })).toBeVisible();
  });

  test('fits 360 px without horizontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await asOperator(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
    await page.goto(`/operator/unit/${U1}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  });
});

// ── Pelanggan dengan unit diservis (Fase 1C-3, desain §5.7) ────────────────────
// Keadaan "belum dapat unit" disiapkan admin (rencana 1C-3 P6); logika R6 sendiri dites di database.

test.describe('pelanggan dengan unit diservis', () => {
  const DAV3 = 'L2-RZR-DAV3PRO-BLK';
  const U1 = 'DM-E-001';
  const U2 = 'DM-E-002';
  const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  test.beforeAll(async () => {
    await clearReservations([CUSTOMER]);
    await createTestUnit(U1, DAV3);
    await createTestUnit(U2, DAV3);
  });
  test.beforeEach(async () => {
    await clearReservations([CUSTOMER]);
    await setUnitStatus(U1, 'available');
    await setUnitStatus(U2, 'available');
  });
  test.afterAll(async () => {
    await clearReservations([CUSTOMER]);
    await deleteTestUnits([U1, U2]);
  });

  /** Reservasi DeathAdder');

  test.beforeAll(async () => {
    await clearReservations([CUSTOMER]);
    await createTestUnit(U1, DAV3);
    await createTestUnit(U2, DAV3);
  });
  test.beforeEach(async () => {
    await clearReservations([CUSTOMER]);
    await setUnitStatus(U1, 'available');
    await setUnitStatus(U2, 'available');
  });
  test.afterAll(async () => {
    await clearReservations([CUSTOMER]);
    await deleteTestUnits([U1, U2]);
  });

  /** Reservasi DeathAdder + headset yang item DeathAdder-nya belum dapat unit karena U2 diservis. */
  async function partlyLost(start: Date): Promise<string> {
    const code = await make([DAV3, HEADSET], start);
    await markItemLost(code, DAV3, U2);
    await setUnitStatus(U2, 'servicing', minutesFromNow(240));
    return code;
  }

  async function asCustomer(page: Page, code: string): Promise<void> {
    await login(page, CUSTOMER, `/akun/reservasi/${code}`);
    await expect(page).toHaveURL(`/akun/reservasi/${code}`, { timeout: 15_000 });
  }

  test('offers the three choices before the session and keeps the rest of the reservation', async ({
    page,
  }) => {
    const code = await partlyLost(at(180));
    await asCustomer(page, code);
    await expect(
      page.getByText(
        new RegExp(
          `^Unit demo ${escapeRe(variantLabelOf(DAV3))} sedang diservis sampai .+, dan unit penggantinya belum ada\\.$`,
        ),
      ),
    ).toBeVisible();
    await expect(page.getByText(`${variantLabelOf(DAV3)} · Unit belum tersedia`)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ganti jadwal' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Batalkan reservasi' })).toBeVisible();
    await page.getByRole('button', { name: 'Tetap datang tanpa unit ini' }).click();
    await page.getByRole('button', { name: 'Ya, tetap datang' }).click();
    await expect(page.getByText(/sedang diservis/)).toHaveCount(0);
    await expect(page.getByText(variantLabelOf(DAV3))).toHaveCount(0);
    await expect(page.getByText(variantLabelOf(HEADSET), { exact: false })).toBeVisible();
    expect(await reservationStatus(code)).toBe('scheduled');
  });

  test('reschedules with the same variants', async ({ page }) => {
    const code = await partlyLost(at(180));
    await asCustomer(page, code);
    await page.getByRole('button', { name: 'Ganti jadwal' }).click();
    await page.getByRole('button', { name: 'Ya, ganti jadwal' }).click();
    await expect(page).toHaveURL(/\/reservasi\/baru\?varian=/, { timeout: 15_000 });
    expect(page.url()).toContain(DAV3);
    expect(page.url()).toContain(HEADSET);
    expect(await reservationStatus(code)).toBe('cancelled');
  });

  test('lets an affected customer cancel 30 minutes before the session', async ({ page }) => {
    const code = await partlyLost(at(30));
    await asCustomer(page, code);
    await page.getByRole('button', { name: 'Batalkan reservasi' }).click();
    await page.getByRole('button', { name: 'Ya, batalkan' }).click();
    await expect.poll(() => reservationStatus(code)).toBe('cancelled');
  });

  test('hides the choices once the session has started', async ({ page }) => {
    const code = await partlyLost(at(-5));
    await asCustomer(page, code);
    await expect(page.getByText('Staf toko akan membantu di lokasi.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ganti jadwal' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Tetap datang tanpa unit ini' })).toHaveCount(0);
  });

  test('shows a message when the unit came back meanwhile', async ({ page }) => {
    const code = await partlyLost(at(180));
    await asCustomer(page, code);
    await expect(page.getByRole('button', { name: 'Tetap datang tanpa unit ini' })).toBeVisible();
    await setUnitStatus(U2, 'available'); // servis selesai: item pulih ke U2
    await page.getByRole('button', { name: 'Tetap datang tanpa unit ini' }).click();
    await page.getByRole('button', { name: 'Ya, tetap datang' }).click();
    await expect(
      page.getByText('Unit di reservasi ini sudah tersedia lagi. Data sudah dimuat ulang.'),
    ).toBeVisible();
    expect(await unitOfItem(code, DAV3)).toBe(U2);
  });

  test('flags the reservation card', async ({ page }) => {
    const code = await partlyLost(at(180));
    await login(page, CUSTOMER, '/akun/reservasi');
    await expect(page).toHaveURL('/akun/reservasi', { timeout: 15_000 });
    const card = page.locator('article', { hasText: code });
    await expect(card.getByText('⚠ Perlu tindakan: unit diservis')).toBeVisible();
  });
});
