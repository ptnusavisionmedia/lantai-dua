import type { SupabaseClient } from '@supabase/supabase-js';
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
  staffSet,
  toWibTime,
  weekdayAhead,
  wibDay,
} from './reservation-fixture';

// Fase 1C-3 Task 1: masa servis menutup unit lewat demo_unit_occupancy (desain 1C-3 §5.4, §6.1, §6.2).

type SlotRow = { starts_at: string; available: boolean; reason: string | null };

const prefix = () => `rls-${runId()}-uo-`;
let f: ReservationFixture;
let D: number;
const people = () => [userIdOf('customer'), userIdOf('customer2')];

// Urutan unitIds dari fixture: solo (A), duo-1 (A), duo-2 (A, in_use), solo-b (B), solo-b2 (B), serv (A).
const unit = {
  solo: () => f.unitIds[0] as string,
  duo1: () => f.unitIds[1] as string,
  duo2: () => f.unitIds[2] as string,
  serv: () => f.unitIds[5] as string,
};
const INITIAL: [() => string, string][] = [
  [unit.solo, 'available'],
  [unit.duo1, 'available'],
  [unit.duo2, 'in_use'],
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Jam database bisa berbeda beberapa detik dari jam mesin tes. Tes "perkiraan lewat" memakai jam
// database, yang diukur dari status_changed_at (diisi now() di database).
let skewMs = 0;
const dbNow = () => Date.now() + skewMs;
const inDbSeconds = (s: number) => new Date(dbNow() + s * 1000).toISOString();

beforeAll(async () => {
  f = await createReservationFixture(adminClient(), prefix());
  D = weekdayAhead(2);
  const t0 = Date.now();
  await adminClient().from('demo_units').update({ status: 'in_use' }).eq('id', f.unitIds[0]);
  const t1 = Date.now();
  const { data } = await adminClient()
    .from('demo_units')
    .select('status_changed_at')
    .eq('id', f.unitIds[0])
    .single();
  skewMs = Date.parse(data?.status_changed_at as string) - (t0 + t1) / 2;
  await adminClient().from('demo_units').update({ status: 'available' }).eq('id', f.unitIds[0]);
});
afterEach(async () => {
  await deleteReservationsOf(people());
  for (const [id, status] of INITIAL) {
    const { error } = await setUnitAsAdmin(id(), { status, service_until: null });
    if (error) throw new Error(`kembalikan unit: ${error.message}`);
  }
  // Riwayat blok unit yang diubah tes ini dihapus, supaya setiap tes menghitung bloknya sendiri.
  // Blok tanpa batas milik unit vServ tetap ada.
  const { error } = await adminClient()
    .from('demo_unit_blocks')
    .delete()
    .in(
      'unit_id',
      INITIAL.map(([id]) => id()),
    );
  if (error) throw new Error(`hapus riwayat blok: ${error.message}`);
});
afterAll(async () => {
  await deleteReservationsOf(people());
  await deleteReservationFixture(adminClient(), f);
});

async function slots(c: SupabaseClient, ids: string[]): Promise<SlotRow[]> {
  const { data, error } = await c.rpc('reservation_slots', {
    p_from: wibDay(D),
    p_to: wibDay(D),
    p_variant_ids: ids,
  });
  if (error) throw new Error(error.message);
  return data as SlotRow[];
}
const at = (rows: SlotRow[], hhmm: string) => rows.find((r) => toWibTime(r.starts_at) === hhmm);

async function mustSet(id: string, patch: { status?: string; service_until?: string | null }) {
  const { error } = await setUnitAsAdmin(id, patch);
  if (error) throw new Error(`ubah unit: ${error.message}`);
}

async function blocksOf(id: string): Promise<{ period: string; kind: string }[]> {
  const { data, error } = await adminClient()
    .from('demo_unit_blocks')
    .select('period, kind, created_at')
    .eq('unit_id', id)
    .order('created_at');
  if (error) throw new Error(error.message);
  return data as { period: string; kind: string }[];
}

/** Batas bawah dan atas tstzrange dari Postgres, misalnya `["2026-11-28 13:00:00+00","infinity")`. */
function bounds(range: string): [number, number] {
  const [lo, hi] = range
    .slice(1, -1)
    .split(',')
    .map((s) => s.trim().replace(/"/g, ''));
  // "2026-11-29 06:30:12.345+00" → ISO dengan offset lengkap.
  const parse = (s = '') =>
    s === 'infinity' || s === ''
      ? Infinity
      : Date.parse(s.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'));
  return [parse(lo), parse(hi)];
}

describe('masa servis menutup unit', () => {
  it('blocks every slot of a unit serviced without an estimate', async () => {
    const rows = await slots(anonClient(), [f.vServ]);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => !r.available && r.reason === 'unit_servicing')).toBe(true);
  });

  it('blocks only the slots before the estimate', async () => {
    await mustSet(unit.solo(), { status: 'servicing', service_until: slotAt(D, '15.00') });
    const rows = await slots(anonClient(), [f.vSolo]);
    expect(at(rows, '14.30')).toMatchObject({ available: false, reason: 'unit_servicing' });
    expect(at(rows, '15.00')).toMatchObject({ available: true });
    expect((await reserve('customer', [f.vSolo], slotAt(D, '14.30'))).error?.message).toBe(
      'unit_servicing',
    );
    expect((await reserve('customer', [f.vSolo], slotAt(D, '15.00'))).error).toBeNull();
  });

  it('books slots after a lapsed estimate while the unit is still in service', async () => {
    await mustSet(unit.solo(), {
      status: 'servicing',
      service_until: inDbSeconds(2),
    });
    await sleep(2500);
    expect((await reserve('customer', [f.vSolo], slotAt(D, '10.00'))).error).toBeNull();
    const { data } = await adminClient()
      .from('demo_units')
      .select('status')
      .eq('id', unit.solo())
      .single();
    expect(data?.status).toBe('servicing');
  });

  it('rejects a reservation item inserted directly into a service period', async () => {
    const r = await reserve('customer', [f.vDuo], slotAt(D, '11.00'));
    expect(r.error).toBeNull();
    await mustSet(unit.solo(), { status: 'servicing', service_until: slotAt(D, '12.00') });
    const admin = adminClient();
    const res = await admin.from('reservations').select('id').eq('code', r.code).single();
    const { error } = await admin.from('reservation_items').insert({
      reservation_id: res.data?.id,
      variant_id: f.vSolo,
      unit_id: unit.solo(),
      period: `[${slotAt(D, '11.00')},${slotAt(D, '11.30')})`,
    });
    expect(error?.code).toBe('23P01');
  });

  it('rejects an estimate in the past', async () => {
    const { error } = await setUnitAsAdmin(unit.solo(), {
      status: 'servicing',
      service_until: minutesFromNow(-1).toISOString(),
    });
    expect(error?.message).toBe('until_past');
  });

  it('processes a direct service change instead of failing', async () => {
    const r = await reserve('customer', [f.vSolo], slotAt(D, '11.00'));
    expect(r.error).toBeNull();
    const { error } = await setUnitAsAdmin(unit.solo(), {
      status: 'servicing',
      service_until: slotAt(D, '12.00'),
    });
    expect(error).toBeNull();
    // vSolo hanya punya satu unit, jadi itemnya belum dapat unit.
    const { data } = await adminClient()
      .from('reservation_items')
      .select('unit_id, lost_unit_id, reservation:reservations!inner(code)')
      .eq('reservation.code', r.code)
      .single();
    expect(data).toMatchObject({ unit_id: null, lost_unit_id: unit.solo() });
  });

  it('ends the block when the unit is available again, keeping its history', async () => {
    await mustSet(unit.solo(), { status: 'servicing', service_until: slotAt(D, '15.00') });
    await mustSet(unit.solo(), { status: 'available', service_until: null });
    const blocks = await blocksOf(unit.solo());
    expect(blocks).toHaveLength(1);
    expect(bounds(blocks[0]?.period ?? '')[1]).toBeLessThanOrEqual(dbNow() + 1000);
    expect((await reserve('customer', [f.vSolo], slotAt(D, '14.30'))).error).toBeNull();
  });

  it('starts a new block when a lapsed estimate is extended', async () => {
    await mustSet(unit.solo(), {
      status: 'servicing',
      service_until: inDbSeconds(2),
    });
    await sleep(2500);
    const before = dbNow();
    await mustSet(unit.solo(), { service_until: slotAt(D, '15.00') });
    const blocks = await blocksOf(unit.solo());
    expect(blocks).toHaveLength(2);
    const [lo, hi] = bounds(blocks[1]?.period ?? '');
    expect(lo).toBeGreaterThanOrEqual(before - 1000);
    expect(hi).toBe(Date.parse(slotAt(D, '15.00')));
  });

  it('stretches the current block when the estimate is still ahead', async () => {
    await mustSet(unit.solo(), { status: 'servicing', service_until: slotAt(D, '12.00') });
    await mustSet(unit.solo(), { service_until: slotAt(D, '15.00') });
    const blocks = await blocksOf(unit.solo());
    expect(blocks).toHaveLength(1);
    expect(bounds(blocks[0]?.period ?? '')[1]).toBe(Date.parse(slotAt(D, '15.00')));
  });

  it('fills status_changed_at only when the status changes', async () => {
    const read = async () =>
      (
        await adminClient()
          .from('demo_units')
          .select('status_changed_at')
          .eq('id', unit.solo())
          .single()
      ).data?.status_changed_at as string;
    await mustSet(unit.solo(), { status: 'servicing', service_until: slotAt(D, '12.00') });
    const first = await read();
    await sleep(50);
    await mustSet(unit.solo(), { service_until: slotAt(D, '13.00') });
    expect(await read()).toBe(first);
    await mustSet(unit.solo(), { status: 'available', service_until: null });
    expect(Date.parse(await read())).toBeGreaterThan(Date.parse(first));
  });

  it('keeps service_until empty outside servicing', async () => {
    const { error } = await setUnitAsAdmin(unit.solo(), {
      status: 'available',
      service_until: slotAt(D, '12.00'),
    });
    expect(error?.code).toBe('23514');
  });
});

describe('perencana', () => {
  it('treats in_use units as assignable', async () => {
    expect((await reserve('customer', [f.vDuo], slotAt(D, '13.00'))).error).toBeNull();
    expect((await reserve('customer2', [f.vDuo], slotAt(D, '13.00'))).error).toBeNull();
  });

  it('reports unit_taken when some units are reserved and the rest serviced', async () => {
    const r = await reserve('customer', [f.vDuo], slotAt(D, '13.00'));
    expect(r.error).toBeNull();
    const { data: item } = await adminClient()
      .from('reservation_items')
      .select('unit_id, reservation:reservations!inner(code)')
      .eq('reservation.code', r.code)
      .single();
    const other = item?.unit_id === unit.duo1() ? unit.duo2() : unit.duo1();
    await mustSet(other, { status: 'servicing', service_until: slotAt(D, '18.00') });
    const rows = await slots(clientFor('customer2'), [f.vDuo]);
    expect(at(rows, '13.00')).toMatchObject({ available: false, reason: 'unit_taken' });
    expect(at(rows, '12.00')).toMatchObject({ available: true });
  });

  it('gives servicing_until when every unit is serviced with an estimate', async () => {
    await mustSet(unit.solo(), { status: 'servicing', service_until: slotAt(D, '15.00') });
    const { data, error } = await anonClient().rpc('reservable_variants');
    expect(error).toBeNull();
    const rows = data as {
      variant_id: string;
      assignable_units: number;
      servicing_units: number;
      servicing_until: string | null;
    }[];
    const solo = rows.find((r) => r.variant_id === f.vSolo);
    expect(solo).toMatchObject({ assignable_units: 1, servicing_units: 1 });
    expect(Date.parse(solo?.servicing_until ?? '')).toBe(Date.parse(slotAt(D, '15.00')));
    expect(rows.find((r) => r.variant_id === f.vServ)).toMatchObject({
      assignable_units: 0,
      servicing_units: 1,
      servicing_until: null,
    });
    expect(rows.find((r) => r.variant_id === f.vDuo)?.servicing_until).toBeNull();
  });

  it('never leaves a reservation inside a service period when racing a booking', async () => {
    const [booking] = await Promise.all([
      reserve('customer', [f.vSolo], slotAt(D, '16.00')),
      setUnitAsAdmin(unit.solo(), { status: 'servicing', service_until: slotAt(D, '17.00') }),
    ]);
    if (booking.error) expect(['unit_taken', 'unit_servicing']).toContain(booking.error.message);
    const { data: u } = await adminClient()
      .from('demo_units')
      .select('status')
      .eq('id', unit.solo())
      .single();
    if (u?.status === 'servicing') {
      const { data: items } = await adminClient()
        .from('reservation_items')
        .select('id')
        .eq('unit_id', unit.solo())
        .eq('is_active', true);
      expect(items).toEqual([]);
    }
  });
});

describe('reservasi yang diaktifkan lagi', () => {
  it('cannot return to check-in while its unit is serviced', async () => {
    const r = await reserve('customer', [f.vSolo], slotAt(D, '10.00'));
    expect(r.error).toBeNull();
    const code = r.code as string;
    await shiftReservation(code, minutesFromNow(-10));
    await setStatusAsAdmin(code, 'no_show');
    await mustSet(unit.solo(), {
      status: 'servicing',
      service_until: minutesFromNow(60).toISOString(),
    });
    expect((await staffSet('operator', code, 'checked_in')).error?.message).toBe('slot_conflict');
  });
});

describe('akses', () => {
  it('hides occupancy from everyone but the database', async () => {
    for (const c of [clientFor('operator'), clientFor('owner'), anonClient()]) {
      const { data, error } = await c.from('demo_unit_occupancy').select('id').limit(1);
      expect(error !== null || (data ?? []).length === 0).toBe(true);
    }
  });

  it('lets staff read blocks and nobody write them', async () => {
    await mustSet(unit.solo(), { status: 'servicing', service_until: slotAt(D, '15.00') });
    const read = await clientFor('operator')
      .from('demo_unit_blocks')
      .select('id')
      .eq('unit_id', unit.solo());
    expect(read.data).toHaveLength(1);
    expect(
      (await anonClient().from('demo_unit_blocks').select('id').eq('unit_id', unit.solo())).data,
    ).toEqual([]);
    for (const p of ['operator', 'owner'] as const) {
      const { data } = await clientFor(p)
        .from('demo_unit_blocks')
        .insert({ unit_id: unit.solo(), period: '[2030-01-01,2030-01-02)', kind: 'service' })
        .select('id');
      expect(data ?? []).toEqual([]);
    }
  });
});
