import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { adminClient, anonClient, clientFor, runId, userIdOf } from './clients';
import {
  createReservationFixture,
  deleteReservationFixture,
  deleteReservationsOf,
  minutesFromNow,
  type ReservationFixture,
  reserve,
  setStatusAsAdmin,
  setUnitAsAdmin,
  shiftReservation,
  slotAt,
  weekdayAhead,
} from './reservation-fixture';

// Fase 1C-4 Task 2: data showroom untuk tamu (desain 1C-4 §6.1, §6.2, §6.2a). Tamu hanya membaca
// lewat dua fungsi security definer. Tidak ada kode reservasi, id item, nomor meja, atau pemesan.

type Period = { from: string; to: string };
type UnitRow = {
  unit_id: string;
  status: string;
  service_until: string | null;
  variant_id: string;
  sku: string;
  variant_name: string;
  product_slug: string;
  model_name: string;
  brand_name: string;
  category_slug: string;
  category_name: string;
  category_sort: number;
  try_mode: string;
  area_id: string;
  area_name: string;
  area_kind: string;
  area_capacity: number;
  area_reservable: boolean;
  area_sort: number;
  overdue_session: boolean;
  busy: Period[];
};
type SeatsRow = { area_id: string; capacity: number; seats: Period[]; overdue_sessions: number };

const prefix = () => `rls-${runId()}-ss2-`;
let f: ReservationFixture;
let D = 0;
const unit = (i: number) => f.unitIds[i] as string;
const until = () => slotAt(D, '21.00');
const ms = (iso: string) => Date.parse(iso);

beforeAll(async () => {
  f = await createReservationFixture(adminClient(), prefix());
  D = weekdayAhead(2);
});
afterEach(async () => {
  await deleteReservationsOf([userIdOf('customer'), userIdOf('customer2')]);
  for (const i of [0, 3, 4]) {
    await setUnitAsAdmin(unit(i), { status: 'available', service_until: null });
  }
});
afterAll(async () => {
  await deleteReservationFixture(adminClient(), f);
});

async function allUnits(pUntil: string): Promise<UnitRow[]> {
  const { data, error } = await anonClient().rpc('showroom_units', { p_until: pUntil });
  if (error) throw new Error(`showroom_units: ${error.message}`);
  return data as UnitRow[];
}

async function fixtureUnits(pUntil = until()): Promise<UnitRow[]> {
  return (await allUnits(pUntil)).filter((r) => f.unitIds.includes(r.unit_id));
}

async function rowOf(unitId: string, pUntil = until()): Promise<UnitRow | undefined> {
  return (await fixtureUnits(pUntil)).find((r) => r.unit_id === unitId);
}

async function seatsOf(pUntil = until()): Promise<SeatsRow[]> {
  const { data, error } = await anonClient().rpc('showroom_seats', { p_until: pUntil });
  if (error) throw new Error(`showroom_seats: ${error.message}`);
  return data as SeatsRow[];
}

async function booked(who: 'customer' | 'customer2', variantId: string, at: string) {
  const r = await reserve(who, [variantId], at);
  if (r.error || !r.code) throw new Error(`reservasi gagal: ${r.error?.message}`);
  return r.code;
}

async function cancel(who: 'customer' | 'customer2', code: string) {
  const { error } = await clientFor(who).rpc('cancel_reservation', { p_code: code });
  if (error) throw new Error(`batal: ${error.message}`);
}

/** Reservasi Check-in yang slotnya sudah berakhir 10 menit lalu. */
async function overdueSession(): Promise<string> {
  const code = await booked('customer', f.vSolo, slotAt(D, '12.00'));
  await shiftReservation(code, minutesFromNow(-40));
  await setStatusAsAdmin(code, 'checked_in');
  return code;
}

async function adminUpdate(
  table: string,
  patch: Record<string, unknown>,
  col: string,
  val: string,
) {
  const { error } = await adminClient().from(table).update(patch).eq(col, val);
  if (error) throw new Error(`${table}: ${error.message}`);
}

describe('showroom_units', () => {
  it('lets a guest list fixture units with their variant and area', async () => {
    const rows = await fixtureUnits();
    expect(rows).toHaveLength(6);
    const solo = rows.find((r) => r.unit_id === unit(0));
    expect(solo).toMatchObject({
      status: 'available',
      service_until: null,
      variant_id: f.vSolo,
      sku: `${prefix()}v-solo`,
      variant_name: 'Varian solo',
      product_slug: `${prefix()}p-res`,
      model_name: 'Mouse reservasi',
      try_mode: 'unit',
      area_id: f.areaA,
      area_name: 'Meja tes A',
      area_kind: 'desk',
      area_capacity: 2,
      area_reservable: true,
      area_sort: 900,
      overdue_session: false,
      busy: [],
    });
    expect(typeof solo?.brand_name).toBe('string');
    expect(typeof solo?.category_sort).toBe('number');
    expect(rows.find((r) => r.unit_id === unit(2))?.status).toBe('in_use');
  });

  it('hides retired units, inactive areas, and hidden variants or products', async () => {
    const ids = async () => (await fixtureUnits()).map((r) => r.unit_id);

    await setUnitAsAdmin(unit(4), { status: 'retired' });
    try {
      expect(await ids()).not.toContain(unit(4));
    } finally {
      await setUnitAsAdmin(unit(4), { status: 'available' });
    }

    await adminUpdate('demo_areas', { is_active: false }, 'id', f.areaB);
    try {
      const left = await ids();
      expect(left).not.toContain(unit(3));
      expect(left).not.toContain(unit(4));
      expect(left).toContain(unit(0));
    } finally {
      await adminUpdate('demo_areas', { is_active: true }, 'id', f.areaB);
    }

    await adminUpdate('product_variants', { is_active: false }, 'id', f.vDuo);
    try {
      const left = await ids();
      expect(left).not.toContain(unit(1));
      expect(left).not.toContain(unit(2));
      expect(left).toContain(unit(0));
    } finally {
      await adminUpdate('product_variants', { is_active: true }, 'id', f.vDuo);
    }

    await adminUpdate('products', { is_for_sale: false }, 'slug', `${prefix()}p-res`);
    try {
      expect(await ids()).toEqual([]);
    } finally {
      await adminUpdate('products', { is_for_sale: true }, 'slug', `${prefix()}p-res`);
    }
  });

  it('lists only active reservation periods inside the window', async () => {
    await booked('customer', f.vSolo, slotAt(D, '11.00'));
    const other = await booked('customer2', f.vSolo, slotAt(D, '13.00'));
    await cancel('customer2', other);
    const busy = (await rowOf(unit(0)))?.busy ?? [];
    expect(busy.map((p) => [ms(p.from), ms(p.to)])).toEqual([
      [ms(slotAt(D, '11.00')), ms(slotAt(D, '11.30'))],
    ]);
  });

  it('leaves service blocks out of busy', async () => {
    await setUnitAsAdmin(unit(0), { status: 'servicing', service_until: slotAt(D, '15.00') });
    const row = await rowOf(unit(0));
    expect(row?.status).toBe('servicing');
    expect(ms(row?.service_until ?? '')).toBe(ms(slotAt(D, '15.00')));
    expect(row?.busy).toEqual([]);
  });

  it('counts the 8-day window in calendar days, like the next-opening search', async (ctx) => {
    // Temuan review akhir: halaman mencari hari buka berikutnya sampai hari ke-8 (kalender WIB).
    // Setelah libur seminggu, pemesanan di hari itu setelah jam sekarang harus tetap terlihat.
    // Slot 19.30 ada di hari biasa maupun Minggu.
    const late = slotAt(8, '19.30');
    if (ms(late) <= Date.now() + 8 * 24 * 60 * 60_000) ctx.skip();
    await booked('customer', f.vSolo, late);
    const far = new Date(Date.now() + 20 * 24 * 60 * 60_000).toISOString();
    expect((await rowOf(unit(0), far))?.busy.map((p) => ms(p.from))).toEqual([ms(late)]);
    const areaA = (await seatsOf(far)).find((r) => r.area_id === f.areaA);
    expect(areaA?.seats.map((p) => ms(p.from))).toEqual([ms(late)]);
  });

  it('caps the window at 8 days and survives a past p_until', async () => {
    await booked('customer', f.vSolo, slotAt(weekdayAhead(9), '11.00'));
    const far = new Date(Date.now() + 20 * 24 * 60 * 60_000).toISOString();
    expect((await rowOf(unit(0), far))?.busy).toEqual([]);
    await booked('customer2', f.vSolo, slotAt(D, '11.00'));
    expect((await rowOf(unit(0), far))?.busy).toHaveLength(1);
    expect((await rowOf(unit(0), minutesFromNow(-60).toISOString()))?.busy).toEqual([]);
  });

  it('flags an overdue checked-in session until it is completed', async () => {
    const code = await overdueSession();
    expect((await rowOf(unit(0)))?.overdue_session).toBe(true);
    await setStatusAsAdmin(code, 'completed');
    expect((await rowOf(unit(0)))?.overdue_session).toBe(false);
  });

  it('returns no reservation codes, item ids, or customer data', async () => {
    const code = await booked('customer', f.vSolo, slotAt(D, '11.00'));
    const { data: items } = await adminClient()
      .from('reservation_items')
      .select('id, reservation:reservations!inner(code)')
      .eq('reservation.code', code);
    const text = JSON.stringify([await allUnits(until()), await seatsOf()]);
    expect(text).not.toContain(code);
    expect(text).not.toContain(userIdOf('customer'));
    for (const item of items ?? []) expect(text).not.toContain(item.id as string);
  });
});

describe('showroom_seats', () => {
  const area = (rows: SeatsRow[], id: string) => rows.find((r) => r.area_id === id);

  it('counts active desk periods of an area for a guest', async () => {
    await booked('customer', f.vSolo, slotAt(D, '11.00'));
    await booked('customer2', f.vDuo, slotAt(D, '11.00'));
    const rows = await seatsOf();
    const a = area(rows, f.areaA);
    expect(a?.capacity).toBe(2);
    expect(a?.overdue_sessions).toBe(0);
    expect(a?.seats.map((p) => [ms(p.from), ms(p.to)])).toEqual([
      [ms(slotAt(D, '11.00')), ms(slotAt(D, '11.30'))],
      [ms(slotAt(D, '11.00')), ms(slotAt(D, '11.30'))],
    ]);
    expect(area(rows, f.areaB)?.seats).toEqual([]);
  });

  it('ignores cancelled reservations and periods outside the window', async () => {
    const code = await booked('customer', f.vSolo, slotAt(D, '11.00'));
    await cancel('customer', code);
    await booked('customer2', f.vSolo, slotAt(weekdayAhead(9), '11.00'));
    const far = new Date(Date.now() + 20 * 24 * 60 * 60_000).toISOString();
    expect(area(await seatsOf(far), f.areaA)?.seats).toEqual([]);
  });

  it('counts overdue checked-in sessions per area', async () => {
    await overdueSession();
    const rows = await seatsOf();
    expect(area(rows, f.areaA)?.overdue_sessions).toBe(1);
    expect(area(rows, f.areaB)?.overdue_sessions).toBe(0);
  });

  it('reveals no seat numbers or reservation ids', async () => {
    await booked('customer', f.vSolo, slotAt(D, '11.00'));
    const a = area(await seatsOf(), f.areaA);
    expect(Object.keys(a ?? {}).sort()).toEqual([
      'area_id',
      'capacity',
      'overdue_sessions',
      'seats',
    ]);
    expect(Object.keys(a?.seats[0] ?? {}).sort()).toEqual(['from', 'to']);
  });

  it('keeps reservation tables closed to guests', async () => {
    await booked('customer', f.vSolo, slotAt(D, '11.00'));
    for (const table of [
      'reservation_seats',
      'reservations',
      'reservation_items',
      'demo_unit_occupancy',
    ]) {
      const { data, error } = await anonClient().from(table).select('*').limit(1);
      expect(error !== null || (data ?? []).length === 0).toBe(true);
    }
  });
});

describe('store_settings', () => {
  it('lets a guest read directions', async () => {
    const { error } = await anonClient().from('store_settings').select('directions').single();
    expect(error).toBeNull();
  });
});
