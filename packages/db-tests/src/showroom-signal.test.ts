import { randomUUID } from 'node:crypto';
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { adminClient, anonClient, clientFor, realtimeFor, runId, userIdOf } from './clients';
import {
  createReservationFixture,
  deleteReservationFixture,
  deleteReservationsOf,
  minutesFromNow,
  type ReservationFixture,
  reserve,
  setUnitAsAdmin,
  shiftReservation,
  slotAt,
  staffSet,
  unitCodeOf,
  unitSet,
  weekdayAhead,
} from './reservation-fixture';

// Fase 1C-4 Task 1: sinyal showroom dari database (desain 1C-4 §6.3, §6.4). Setiap perubahan
// pemakaian unit, status unit, kursi, atau status reservasi mengirim sinyal kosong `changed` ke
// saluran privat `showroom`. Semua orang bisa mendengar, tidak ada klien yang bisa mengirim.

const prefix = () => `rls-${runId()}-ss-`;
let f: ReservationFixture;
let D = 0;
const soloB = () => f.unitIds[3] as string;
const soloB2 = () => f.unitIds[4] as string;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  f = await createReservationFixture(adminClient(), prefix());
  D = weekdayAhead(2);
});
afterEach(async () => {
  await deleteReservationsOf([userIdOf('customer'), userIdOf('customer2')]);
  for (const id of [soloB(), soloB2()]) {
    await setUnitAsAdmin(id, { status: 'available', service_until: null });
  }
});
afterAll(async () => {
  await deleteReservationFixture(adminClient(), f);
});

type Listener = { client: SupabaseClient; channel: RealtimeChannel; payloads: unknown[] };
const open: Listener[] = [];

afterEach(async () => {
  for (const l of open.splice(0)) {
    await l.client.removeChannel(l.channel);
    l.client.realtime.disconnect();
  }
});

/** Klien tamu yang memakai kunci publishable di koneksi realtime. */
async function guest(): Promise<SupabaseClient> {
  const client = anonClient();
  await client.realtime.setAuth();
  return client;
}

function showroomChannel(client: SupabaseClient): RealtimeChannel {
  return client.channel('showroom', { config: { private: true } });
}

async function joined(channel: RealtimeChannel): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('tidak tersambung ke saluran showroom')),
      10_000,
    );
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
}

/** Mendengar saluran showroom dan menyimpan isi setiap sinyal `changed`. */
async function listen(client: SupabaseClient): Promise<Listener> {
  const payloads: unknown[] = [];
  const channel = showroomChannel(client).on('broadcast', { event: 'changed' }, (msg) => {
    payloads.push(msg.payload ?? null);
  });
  await joined(channel);
  const l = { client, channel, payloads };
  open.push(l);
  // Beri realtime sedikit waktu setelah SUBSCRIBED sebelum ada perubahan.
  await sleep(1500);
  return l;
}

async function waitFor(check: () => boolean, ms: number): Promise<boolean> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (check()) return true;
    await sleep(200);
  }
  return check();
}

/** Sinyal yang datang setelah `action`, dalam 10 detik. */
async function heardAfter(l: Listener, action: () => Promise<unknown>): Promise<unknown[]> {
  l.payloads.length = 0;
  await action();
  await waitFor(() => l.payloads.length > 0, 10_000);
  return [...l.payloads];
}

async function booked(who: 'customer' | 'customer2', variantId: string, at: string) {
  const r = await reserve(who, [variantId], at);
  if (r.error || !r.code) throw new Error(`reservasi gagal: ${r.error?.message}`);
  return r.code;
}

describe('sinyal showroom', { timeout: 45_000 }, () => {
  it('lets a guest join the private showroom channel', async () => {
    await listen(await guest());
  });

  it('signals a guest when a reservation is created', async () => {
    const l = await listen(await guest());
    const heard = await heardAfter(l, () => booked('customer', f.vSolo, slotAt(D, '11.00')));
    expect(heard.length).toBeGreaterThan(0);
  });

  it('signals a guest when a reservation is cancelled', async () => {
    const code = await booked('customer', f.vSolo, slotAt(D, '11.30'));
    const l = await listen(await guest());
    const heard = await heardAfter(l, async () => {
      const { error } = await clientFor('customer').rpc('cancel_reservation', { p_code: code });
      if (error) throw new Error(error.message);
    });
    expect(heard.length).toBeGreaterThan(0);
  });

  it('signals a guest on check-in', async () => {
    const code = await booked('customer', f.vSolo, slotAt(D, '12.00'));
    await shiftReservation(code, minutesFromNow(-5));
    const l = await listen(await guest());
    const heard = await heardAfter(l, async () => {
      const { error } = await staffSet('operator', code, 'checked_in');
      if (error) throw new Error(error.message);
    });
    expect(heard.length).toBeGreaterThan(0);
  });

  it('signals a guest when a unit goes into service', async () => {
    const code = await unitCodeOf(soloB());
    const l = await listen(await guest());
    const heard = await heardAfter(l, async () => {
      const { error } = await unitSet('operator', code, 'servicing', {
        until: minutesFromNow(120),
        from: 'available',
      });
      if (error) throw new Error(error.message);
    });
    expect(heard.length).toBeGreaterThan(0);
  });

  it('signals a guest when a unit is lent to a walk-in', async () => {
    const code = await unitCodeOf(soloB2());
    const l = await listen(await guest());
    const heard = await heardAfter(l, async () => {
      const { error } = await unitSet('operator', code, 'in_use', { from: 'available' });
      if (error) throw new Error(error.message);
    });
    expect(heard.length).toBeGreaterThan(0);
  });

  it('carries no reservation data', async () => {
    const l = await listen(await guest());
    let code = '';
    const heard = await heardAfter(l, async () => {
      code = await booked('customer', f.vSolo, slotAt(D, '14.00'));
    });
    expect(heard.length).toBeGreaterThan(0);
    for (const payload of heard) {
      const text = JSON.stringify(payload);
      expect(text).not.toContain(code);
      expect(text).not.toContain(userIdOf('customer'));
      for (const id of f.unitIds) expect(text).not.toContain(id);
      const keys = Object.keys((payload ?? {}) as object).filter((k) => k !== 'id');
      expect(keys).toEqual([]);
    }
  });
});

describe('saluran hanya bisa didengar', { timeout: 45_000 }, () => {
  async function spoofFrom(sender: SupabaseClient): Promise<boolean> {
    const l = await listen(await guest());
    const tag = `palsu-${randomUUID()}`;
    // Lewat koneksi realtime yang sudah bergabung.
    const channel = showroomChannel(sender);
    await joined(channel);
    await channel.send({ type: 'broadcast', event: 'changed', payload: { spoof: tag } });
    // Lewat REST, dari klien yang belum bergabung.
    const rest = anonClient();
    await showroomChannel(rest).send({
      type: 'broadcast',
      event: 'changed',
      payload: { spoof: tag },
    });
    await sleep(3000);
    await sender.removeChannel(channel);
    sender.realtime.disconnect();
    return l.payloads.some((p) => JSON.stringify(p).includes(tag));
  }

  it('drops messages a guest tries to send', async () => {
    expect(await spoofFrom(await guest())).toBe(false);
  });

  it('drops messages a signed-in customer tries to send', async () => {
    expect(await spoofFrom(await realtimeFor('customer'))).toBe(false);
  });

  it('keeps notify_showroom out of the API', async () => {
    const { error } = await anonClient().rpc('notify_showroom');
    expect(error).not.toBeNull();
  });
});
