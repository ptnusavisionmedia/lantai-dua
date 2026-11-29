import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { adminClient, clientFor, realtimeFor, runId } from './clients';
import {
  createReservationFixture,
  deleteReservationFixture,
  type ReservationFixture,
  setUnitAsAdmin,
  slotAt,
} from './reservation-fixture';

// Fase 1C-3 Task 3: walk-in dikembalikan otomatis setelah toko tutup, job, dan realtime unit
// (desain 1C-3 §5.5, §5.9, §6.3). Job asli juga berjalan setiap 15 menit di database dev, jadi tes
// memeriksa keadaan akhir unit fixture, bukan jumlah unit yang diubah.

const prefix = () => `rls-${runId()}-uw-`;
let f: ReservationFixture;
const solo = () => f.unitIds[0] as string;
const AUTO_NOTE = 'Dikembalikan otomatis setelah toko tutup.';
// 2030-01-05 Sabtu (10.00–21.00), 2030-01-06 Minggu (12.00–20.00), 2030-01-07 Senin.
const CLOSED_DAY = '2030-01-07';

beforeAll(async () => {
  f = await createReservationFixture(adminClient(), prefix());
});
afterEach(async () => {
  await setUnitAsAdmin(solo(), { status: 'available', service_until: null });
  await adminClient().from('demo_unit_events').delete().eq('unit_id', solo());
  await adminClient().from('store_closures').delete().eq('date', CLOSED_DAY);
});
afterAll(async () => {
  await deleteReservationFixture(adminClient(), f);
});

/** Unit fixture menjadi in_use, dengan waktu pinjam yang ditentukan tes. */
async function lentAt(at: string): Promise<void> {
  const admin = adminClient();
  await setUnitAsAdmin(solo(), { status: 'in_use' });
  const { error } = await admin
    .from('demo_units')
    .update({ status_changed_at: at })
    .eq('id', solo());
  if (error) throw new Error(error.message);
}

async function statusOf(): Promise<string> {
  const { data } = await adminClient()
    .from('demo_units')
    .select('status')
    .eq('id', solo())
    .single();
  return data?.status as string;
}

describe('batas pengembalian', () => {
  const releaseAt = async (at: string) => {
    const { data, error } = await adminClient().rpc('walk_in_release_at', { p_lent_at: at });
    if (error) throw new Error(error.message);
    return Date.parse(data as string);
  };

  it('is closing time of the day the unit was lent', async () => {
    expect(await releaseAt('2030-01-05T15:00:00+07:00')).toBe(
      Date.parse('2030-01-05T21:00:00+07:00'),
    );
    expect(await releaseAt('2030-01-06T13:00:00+07:00')).toBe(
      Date.parse('2030-01-06T20:00:00+07:00'),
    );
  });

  it('is the next midnight when the unit was lent after closing', async () => {
    expect(await releaseAt('2030-01-05T21:30:00+07:00')).toBe(
      Date.parse('2030-01-06T00:00:00+07:00'),
    );
  });

  it('is the next midnight on a day the store was closed', async () => {
    await adminClient().from('store_closures').insert({ date: CLOSED_DAY, reason: 'tes walk-in' });
    expect(await releaseAt('2030-01-07T15:00:00+07:00')).toBe(
      Date.parse('2030-01-08T00:00:00+07:00'),
    );
  });
});

describe('release_walk_in_units', () => {
  it('returns a walk-in unit after closing time of the day it was lent', async () => {
    await lentAt(slotAt(-1, '15.00'));
    const { data, error } = await adminClient().rpc('release_walk_in_units');
    expect(error).toBeNull();
    expect(data).toBeGreaterThanOrEqual(1);
    expect(await statusOf()).toBe('available');
    const { data: events } = await adminClient()
      .from('demo_unit_events')
      .select('old_status, new_status, note, actor_id')
      .eq('unit_id', solo())
      .order('created_at', { ascending: false })
      .limit(1);
    expect(events).toEqual([
      { old_status: 'in_use', new_status: 'available', note: AUTO_NOTE, actor_id: null },
    ]);
  });

  it('keeps a unit whose day has not closed yet', async () => {
    await lentAt(slotAt(1, '10.00'));
    await adminClient().rpc('release_walk_in_units');
    expect(await statusOf()).toBe('in_use');
  });

  it('is safe to run twice', async () => {
    await lentAt(slotAt(-1, '15.00'));
    await adminClient().rpc('release_walk_in_units');
    await adminClient().rpc('release_walk_in_units');
    expect(await statusOf()).toBe('available');
    const { data } = await adminClient()
      .from('demo_unit_events')
      .select('id')
      .eq('unit_id', solo())
      .eq('note', AUTO_NOTE);
    expect(data).toHaveLength(1);
  });

  it('cannot be called by signed-in users', async () => {
    for (const p of ['operator', 'owner'] as const) {
      expect((await clientFor(p).rpc('release_walk_in_units')).error).not.toBeNull();
      expect(
        (await clientFor(p).rpc('walk_in_release_at', { p_lent_at: new Date().toISOString() }))
          .error,
      ).not.toBeNull();
    }
  });
});

describe('job dan realtime', () => {
  it('is scheduled and the unit tables are published', async () => {
    const { data, error } = await adminClient().rpc('reservation_ops_check');
    expect(error).toBeNull();
    expect(data).toEqual([
      expect.objectContaining({
        walk_in_job_schedule: '*/15 * * * *',
        walk_in_job_active: true,
        units_published: true,
        items_published: true,
      }),
    ]);
  });

  it('lets staff receive unit changes over realtime', { timeout: 30_000 }, async () => {
    const client = await realtimeFor('operator');
    const ids: string[] = [];
    const channel = client
      .channel(`tes-unit-${randomUUID()}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'demo_units' }, (p) => {
        ids.push((p.new as { id: string }).id);
      });
    try {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('tidak tersambung ke realtime')), 10_000);
        channel.subscribe((status, err) => {
          if (status === 'SUBSCRIBED') {
            clearTimeout(timer);
            resolve();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            clearTimeout(timer);
            reject(err ?? new Error(status));
          }
        });
      });
      await new Promise((r) => setTimeout(r, 1500));
      await setUnitAsAdmin(solo(), { status: 'in_use' });
      const until = Date.now() + 10_000;
      while (Date.now() < until && !ids.includes(solo())) {
        await new Promise((r) => setTimeout(r, 200));
      }
      expect(ids).toContain(solo());
    } finally {
      await client.removeChannel(channel);
      client.realtime.disconnect();
    }
  });
});
