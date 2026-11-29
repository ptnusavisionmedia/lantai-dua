import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { adminClient, anonClient, clientFor, runId, userIdOf } from './clients';
import {
  createReservationFixture,
  deleteReservationFixture,
  deleteReservationsOf,
  itemsOf,
  minutesFromNow,
  type ReservationFixture,
  reserve,
  setStatusAsAdmin,
  setUnitAsAdmin,
  shiftReservation,
  slotAt,
  unitCodeOf,
  unitSet,
  weekdayAhead,
} from './reservation-fixture';

// Fase 1C-3 Task 2: proses R6, riwayat unit, dan pilihan pelanggan (desain 1C-3 §5.3, §5.4, §5.7, §6.3).

const prefix = () => `rls-${runId()}-us-`;
let f: ReservationFixture;
let D: number;
const people = () => [userIdOf('customer'), userIdOf('customer2')];

// Urutan unitIds dari fixture: solo (A), duo-1 (A), duo-2 (A, in_use), solo-b (B), solo-b2 (B), serv (A).
const unit = {
  solo: () => f.unitIds[0] as string,
  duo1: () => f.unitIds[1] as string,
  duo2: () => f.unitIds[2] as string,
};
const INITIAL: [() => string, string][] = [
  [unit.solo, 'available'],
  [unit.duo1, 'available'],
  [unit.duo2, 'in_use'],
];
const touched = () => INITIAL.map(([id]) => id());

beforeAll(async () => {
  f = await createReservationFixture(adminClient(), prefix());
  D = weekdayAhead(2);
});
afterEach(async () => {
  await deleteReservationsOf(people());
  for (const [id, status] of INITIAL) {
    const { error } = await setUnitAsAdmin(id(), { status, service_until: null });
    if (error) throw new Error(`kembalikan unit: ${error.message}`);
  }
  const admin = adminClient();
  await admin.from('demo_unit_blocks').delete().in('unit_id', touched());
  await admin.from('demo_unit_events').delete().in('unit_id', touched());
});
afterAll(async () => {
  await deleteReservationsOf(people());
  await deleteReservationFixture(adminClient(), f);
});

async function made(
  who: 'customer' | 'customer2',
  variants: string[],
  hhmm: string,
): Promise<string> {
  const r = await reserve(who, variants, slotAt(D, hhmm));
  if (r.error || !r.code) throw new Error(`reservasi tes gagal: ${r.error?.message}`);
  return r.code;
}

/** Unit yang ditugaskan ke item pertama reservasi. */
async function unitOf(code: string): Promise<string> {
  const [item] = await itemsOf(code);
  if (!item?.unit_id) throw new Error(`${code} tidak punya unit`);
  return item.unit_id;
}
const otherDuo = (id: string) => (id === unit.duo1() ? unit.duo2() : unit.duo1());

async function eventsOf(id: string) {
  const { data, error } = await adminClient()
    .from('demo_unit_events')
    .select('old_status, new_status, service_until, note, actor_id')
    .eq('unit_id', id)
    .order('created_at');
  if (error) throw new Error(error.message);
  return data;
}

describe('servis memindahkan reservasi', () => {
  it('moves an affected reservation to a free unit of the same variant', async () => {
    const code = await made('customer', [f.vDuo], '11.00');
    const first = await unitOf(code);
    const second = otherDuo(first);
    const res = await unitSet('operator', await unitCodeOf(first), 'servicing', {
      until: new Date(slotAt(D, '12.00')),
    });
    expect(res.error).toBeNull();
    expect(res.data).toEqual([
      expect.objectContaining({
        kind: 'moved',
        reservation_code: code,
        unit_code: await unitCodeOf(second),
      }),
    ]);
    expect((await itemsOf(code))[0]).toMatchObject({ unit_id: second, lost_unit_id: null });
  });

  it('marks the item lost when no unit is free', async () => {
    const code = await made('customer', [f.vDuo], '11.00');
    await made('customer2', [f.vDuo], '11.00');
    const first = await unitOf(code);
    const res = await unitSet('operator', await unitCodeOf(first), 'servicing', {
      until: new Date(slotAt(D, '12.00')),
    });
    expect(res.data).toEqual([
      expect.objectContaining({ kind: 'lost', reservation_code: code, unit_code: null }),
    ]);
    expect((await itemsOf(code))[0]).toMatchObject({ unit_id: null, lost_unit_id: first });
    const admin = adminClient();
    const { data: r } = await admin
      .from('reservations')
      .select('status, reservation_seats(is_active)')
      .eq('code', code)
      .single();
    expect(r).toMatchObject({ status: 'scheduled', reservation_seats: [{ is_active: true }] });
  });

  it('leaves reservations outside the service period alone', async () => {
    const early = await made('customer', [f.vDuo], '10.30');
    const onTime = await made('customer', [f.vDuo], '11.00');
    const first = await unitOf(early);
    expect(await unitOf(onTime)).toBe(first);
    const res = await unitSet('operator', await unitCodeOf(first), 'servicing', {
      until: new Date(slotAt(D, '11.00')),
    });
    expect(res.data.map((r) => r.reservation_code)).toEqual([early]);
    expect(await unitOf(onTime)).toBe(first);
  });

  it('only processes the newly closed part when extended', async () => {
    const early = await made('customer', [f.vDuo], '10.30');
    const later = await made('customer', [f.vDuo], '11.00');
    const first = await unitOf(early);
    const code = await unitCodeOf(first);
    const a = await unitSet('operator', code, 'servicing', { until: new Date(slotAt(D, '11.00')) });
    expect(a.data.map((r) => r.reservation_code)).toEqual([early]);
    const b = await unitSet('operator', code, 'servicing', { until: new Date(slotAt(D, '12.00')) });
    expect(b.data.map((r) => [r.kind, r.reservation_code])).toEqual([['moved', later]]);
  });

  it('moves a running check-in session only to an available unit', async () => {
    const code = await made('customer', [f.vDuo], '10.00');
    await shiftReservation(code, minutesFromNow(-10));
    await setStatusAsAdmin(code, 'checked_in');
    const first = await unitOf(code);
    await setUnitAsAdmin(otherDuo(first), { status: 'in_use' });
    const lost = await unitSet('operator', await unitCodeOf(first), 'servicing', {
      until: minutesFromNow(60),
    });
    expect(lost.data.map((r) => r.kind)).toEqual(['lost']);

    await setUnitAsAdmin(first, { status: 'available', service_until: null });
    expect(await unitOf(code)).toBe(first);
    await setUnitAsAdmin(otherDuo(first), { status: 'available' });
    const moved = await unitSet('operator', await unitCodeOf(first), 'servicing', {
      until: minutesFromNow(60),
    });
    expect(moved.data.map((r) => r.kind)).toEqual(['moved']);
    expect(await unitOf(code)).toBe(otherDuo(first));
  });

  it('processes a direct change by the owner and a retirement the same way', async () => {
    const code = await made('customer', [f.vDuo], '11.00');
    const first = await unitOf(code);
    const second = otherDuo(first);
    const { error } = await clientFor('owner')
      .from('demo_units')
      .update({ status: 'servicing', service_until: slotAt(D, '12.00') })
      .eq('id', first);
    expect(error).toBeNull();
    expect(await unitOf(code)).toBe(second);

    expect((await setUnitAsAdmin(second, { status: 'retired' })).error).toBeNull();
    expect((await itemsOf(code))[0]).toMatchObject({ unit_id: null, lost_unit_id: second });
    // Unit pertama bisa duo-1 (available) atau duo-2 (in_use), tergantung kode acaknya.
    expect(await eventsOf(first)).toEqual([
      expect.objectContaining({
        old_status: first === unit.duo2() ? 'in_use' : 'available',
        new_status: 'servicing',
        actor_id: userIdOf('owner'),
      }),
    ]);
    expect((await eventsOf(second)).map((e) => e.new_status)).toEqual(['retired']);
  });

  it('never leaves a reservation holding a unit inside its service period when racing a booking', async () => {
    const solo = await unitCodeOf(unit.solo());
    for (let round = 0; round < 10; round += 1) {
      const [booking, service] = await Promise.all([
        reserve('customer2', [f.vSolo], slotAt(D, '15.00')),
        unitSet('operator', solo, 'servicing', { until: new Date(slotAt(D, '16.00')) }),
      ]);
      if (booking.error) expect(['unit_taken', 'unit_servicing']).toContain(booking.error.message);
      expect(service.error).toBeNull();
      const { data: items } = await adminClient()
        .from('reservation_items')
        .select('id')
        .eq('unit_id', unit.solo())
        .eq('is_active', true);
      expect(items).toEqual([]);
      await deleteReservationsOf(people());
      await setUnitAsAdmin(unit.solo(), { status: 'available', service_until: null });
    }
  });
});

describe('pemulihan', () => {
  it('gives the unit back when the service ends early', async () => {
    const code = await made('customer', [f.vDuo], '11.00');
    await made('customer2', [f.vDuo], '11.00');
    const first = await unitOf(code);
    const unitCode = await unitCodeOf(first);
    await unitSet('operator', unitCode, 'servicing', { until: new Date(slotAt(D, '12.00')) });
    const res = await unitSet('operator', unitCode, 'available');
    expect(res.data).toEqual([
      expect.objectContaining({ kind: 'healed', reservation_code: code, unit_code: unitCode }),
    ]);
    expect((await itemsOf(code))[0]).toMatchObject({ unit_id: first, lost_unit_id: null });
  });

  it('restores a running session after a mis-tapped service', async () => {
    const code = await made('customer', [f.vSolo], '10.00');
    await shiftReservation(code, minutesFromNow(-10));
    await setStatusAsAdmin(code, 'checked_in');
    const solo = await unitCodeOf(unit.solo());
    const lost = await unitSet('operator', solo, 'servicing', { until: minutesFromNow(60) });
    expect(lost.data.map((r) => r.kind)).toEqual(['lost']);
    const back = await unitSet('operator', solo, 'available');
    expect(back.data.map((r) => r.kind)).toEqual(['healed']);
    expect(await unitOf(code)).toBe(unit.solo());
  });

  it('heals when the estimate is moved earlier', async () => {
    const code = await made('customer', [f.vDuo], '11.00');
    await made('customer2', [f.vDuo], '11.00');
    const unitCode = await unitCodeOf(await unitOf(code));
    await unitSet('operator', unitCode, 'servicing', { until: new Date(slotAt(D, '12.00')) });
    const res = await unitSet('operator', unitCode, 'servicing', {
      until: new Date(slotAt(D, '10.30')),
    });
    expect(res.data.map((r) => [r.kind, r.reservation_code])).toEqual([['healed', code]]);
  });

  it('finds a newly freed unit on retry', async () => {
    const code = await made('customer', [f.vDuo], '11.00');
    const other = await made('customer2', [f.vDuo], '11.00');
    const first = await unitOf(code);
    await unitSet('operator', await unitCodeOf(first), 'servicing', {
      until: new Date(slotAt(D, '12.00')),
    });
    const { error: cancelError } = await clientFor('customer2').rpc('cancel_reservation', {
      p_code: other,
    });
    expect(cancelError).toBeNull();
    const { data, error } = await clientFor('operator').rpc('staff_retry_lost_units', {
      p_code: code,
    });
    expect(error).toBeNull();
    expect(data).toBe(1);
    expect(await unitOf(code)).toBe(otherDuo(first));
  });

  it('never deadlocks when Cari unit lagi races the service ending (review I2)', async () => {
    for (let round = 0; round < 8; round += 1) {
      const code = await made('customer', [f.vDuo], '11.00');
      await made('customer2', [f.vDuo], '11.00');
      const unitCode = await unitCodeOf(await unitOf(code));
      await unitSet('operator', unitCode, 'servicing', { until: new Date(slotAt(D, '12.00')) });
      // Beberapa operator menekan Cari unit lagi, sementara satu operator menandai unitnya Tersedia.
      const results = await Promise.all([
        ...Array.from({ length: 4 }, () =>
          clientFor('operator').rpc('staff_retry_lost_units', { p_code: code }),
        ),
        unitSet('owner', unitCode, 'available'),
      ]);
      const errors = results.map((r) => r.error?.message).filter(Boolean);
      expect(errors).toEqual([]);
      await deleteReservationsOf(people());
      await setUnitAsAdmin(unit.duo1(), { status: 'available', service_until: null });
      await setUnitAsAdmin(unit.duo2(), { status: 'in_use', service_until: null });
    }
  });

  it('refuses retry for customers and unknown codes', async () => {
    const code = await made('customer', [f.vDuo], '11.00');
    expect(
      (await clientFor('customer').rpc('staff_retry_lost_units', { p_code: code })).error?.message,
    ).toBe('not_staff');
    expect(
      (await clientFor('operator').rpc('staff_retry_lost_units', { p_code: 'L2D-ZZZZZZZZ' })).error
        ?.message,
    ).toBe('not_found');
  });
});

describe('staff_set_unit_status', () => {
  it.each([
    ['servicing', null, 'until_required'],
    ['servicing', -1, 'until_past'],
    ['servicing', 31 * 24 * 60, 'until_too_far'],
    ['retired', null, 'invalid_transition'],
  ] as const)('rejects %s (%s) with %s', async (status, minutes, message) => {
    const res = await unitSet('operator', await unitCodeOf(unit.solo()), status, {
      until: minutes === null ? null : minutesFromNow(minutes),
    });
    expect(res.error?.message).toBe(message);
  });

  it('rejects a note over 200 characters and trims it otherwise', async () => {
    const solo = await unitCodeOf(unit.solo());
    expect(
      (await unitSet('operator', solo, 'in_use', { note: 'x'.repeat(201) })).error?.message,
    ).toBe('note_too_long');
    expect((await unitSet('operator', solo, 'in_use', { note: '  Walk-in  ' })).error).toBeNull();
    expect((await eventsOf(unit.solo()))[0]?.note).toBe('Walk-in');
  });

  it.each(['customer', 'operatorInactive'] as const)('blocks %s', async (p) => {
    const res = await unitSet(p, await unitCodeOf(unit.solo()), 'in_use');
    expect(res.error?.message).toBe('not_staff');
  });

  it('blocks guests and reports unknown or retired units', async () => {
    const solo = await unitCodeOf(unit.solo());
    expect((await unitSet('anon', solo, 'in_use')).error).not.toBeNull();
    expect((await unitSet('operator', 'DM-Z-999', 'in_use')).error?.message).toBe('not_found');
    await setUnitAsAdmin(unit.solo(), { status: 'retired' });
    expect((await unitSet('operator', solo, 'available')).error?.message).toBe('unit_retired');
  });

  it('writes one history row per change and per note', async () => {
    const solo = await unitCodeOf(unit.solo());
    await unitSet('operator', solo, 'in_use', { note: 'Walk-in' });
    await unitSet('operator', solo, 'in_use', { note: 'Masih dipakai' });
    await unitSet('operator', solo, 'available');
    const events = await eventsOf(unit.solo());
    expect(events.map((e) => [e.old_status, e.new_status, e.note])).toEqual([
      ['available', 'in_use', 'Walk-in'],
      ['in_use', 'in_use', 'Masih dipakai'],
      ['in_use', 'available', null],
    ]);
    expect(events.every((e) => e.actor_id === userIdOf('operator'))).toBe(true);
  });

  it('does nothing for the same status without a note', async () => {
    const res = await unitSet('operator', await unitCodeOf(unit.solo()), 'available');
    expect(res).toEqual({ data: [], error: null });
    expect(await eventsOf(unit.solo())).toEqual([]);
  });

  it('refuses a change made from a stale status', async () => {
    const solo = await unitCodeOf(unit.solo());
    await unitSet('operator', solo, 'servicing', { until: minutesFromNow(120) });
    const res = await unitSet('operator', solo, 'in_use', { from: 'available' });
    expect(res.error?.message).toBe('status_changed');
    const { data } = await adminClient()
      .from('demo_units')
      .select('status')
      .eq('id', unit.solo())
      .single();
    expect(data?.status).toBe('servicing');
  });

  it('returns history with staff names', async () => {
    const solo = await unitCodeOf(unit.solo());
    await unitSet('operator', solo, 'in_use', { note: 'Walk-in' });
    await setUnitAsAdmin(unit.solo(), { status: 'available' });
    const { data, error } = await clientFor('operator').rpc('unit_history', { p_code: solo });
    expect(error).toBeNull();
    expect(data).toEqual([
      expect.objectContaining({ new_status: 'available', actor_name: null }),
      expect.objectContaining({
        new_status: 'in_use',
        note: 'Walk-in',
        actor_name: 'Tes operator',
      }),
    ]);
    expect((await clientFor('customer').rpc('unit_history', { p_code: solo })).error?.message).toBe(
      'not_staff',
    );
  });
});

describe('pilihan pelanggan', () => {
  /** Reservasi customer [vDuo, vSolo] yang item vDuo-nya belum dapat unit. */
  async function partlyLost(): Promise<string> {
    const code = await made('customer', [f.vDuo, f.vSolo], '11.00');
    await made('customer2', [f.vDuo], '11.00');
    const duo = (await itemsOf(code)).find((i) => i.variant_id === f.vDuo)?.unit_id as string;
    await unitSet('operator', await unitCodeOf(duo), 'servicing', {
      until: new Date(slotAt(D, '12.00')),
    });
    return code;
  }
  const keep = (who: 'customer' | 'customer2', code: string) =>
    clientFor(who).rpc('keep_reservation_without_lost', { p_code: code });

  it('drops lost items and keeps the rest', async () => {
    const code = await partlyLost();
    expect((await keep('customer', code)).error).toBeNull();
    const items = await itemsOf(code);
    expect(items).toEqual([expect.objectContaining({ variant_id: f.vSolo, lost_unit_id: null })]);
    const { data } = await adminClient()
      .from('reservations')
      .select('status')
      .eq('code', code)
      .single();
    expect(data?.status).toBe('scheduled');
  });

  it('reports not_found for someone else', async () => {
    const code = await partlyLost();
    expect((await keep('customer2', code)).error?.message).toBe('not_found');
  });

  it('reports not_cancellable once the session started', async () => {
    const code = await partlyLost();
    await shiftReservation(code, minutesFromNow(-5));
    expect((await keep('customer', code)).error?.message).toBe('not_cancellable');
  });

  it('reports nothing_lost for a normal reservation', async () => {
    const code = await made('customer', [f.vSolo], '13.00');
    expect((await keep('customer', code)).error?.message).toBe('nothing_lost');
  });

  it('reports nothing_left when every item lost its unit', async () => {
    const code = await made('customer', [f.vSolo], '13.00');
    await unitSet('operator', await unitCodeOf(unit.solo()), 'servicing', {
      until: new Date(slotAt(D, '14.00')),
    });
    expect((await keep('customer', code)).error?.message).toBe('nothing_left');
  });

  it('lets an affected customer cancel inside the usual cutoff', async () => {
    const lost = await made('customer', [f.vSolo], '13.00');
    await unitSet('operator', await unitCodeOf(unit.solo()), 'servicing', {
      until: new Date(slotAt(D, '14.00')),
    });
    await shiftReservation(lost, minutesFromNow(30));
    expect(
      (await clientFor('customer').rpc('cancel_reservation', { p_code: lost })).error,
    ).toBeNull();

    const normal = await made('customer2', [f.vDuo], '13.00');
    await shiftReservation(normal, minutesFromNow(30));
    expect(
      (await clientFor('customer2').rpc('cancel_reservation', { p_code: normal })).error?.message,
    ).toBe('cancel_too_late');
  });
});

describe('akses riwayat', () => {
  it('lets staff read events and nobody write them', async () => {
    await unitSet('operator', await unitCodeOf(unit.solo()), 'in_use');
    const read = await clientFor('operator')
      .from('demo_unit_events')
      .select('id')
      .eq('unit_id', unit.solo());
    expect(read.data).toHaveLength(1);
    expect(
      (await anonClient().from('demo_unit_events').select('id').eq('unit_id', unit.solo())).data,
    ).toEqual([]);
    const { data } = await clientFor('owner')
      .from('demo_unit_events')
      .insert({ unit_id: unit.solo(), old_status: 'available', new_status: 'in_use' })
      .select('id');
    expect(data ?? []).toEqual([]);
  });
});
