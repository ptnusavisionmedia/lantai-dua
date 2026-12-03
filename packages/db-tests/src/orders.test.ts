import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { adminClient, runId, userIdOf } from './clients';
import {
  cancelAs,
  cartOf,
  checkoutAs,
  clearOrdersOf,
  createOrderFixture,
  deleteOrderFixture,
  fillCart,
  type OrderFixture,
  ordered,
  orderOf,
  resetOrderFixture,
  setStock,
  stockOf,
} from './order-fixture';

// Fase 1D-1 Task 2: checkout ambil di toko dan batal pesanan (desain 1D-1 §5.3, §6.2).

const ORDER_CODE = /^L2-[2-9A-HJKMNP-Z]{8}$/;
const WHATSAPP = '6281200000001'; // nomor profil `customer` dari global-setup
const buyers = () => [userIdOf('customer'), userIdOf('customer2')];
let f: OrderFixture;

beforeAll(async () => {
  f = await createOrderFixture(adminClient(), `rls-${runId()}-od-`);
});
afterEach(async () => {
  await clearOrdersOf(buyers());
  await resetOrderFixture(f);
});
afterAll(async () => {
  await deleteOrderFixture(adminClient(), f);
});

async function ordersOf(who: 'customer' | 'customer2') {
  const { data, error } = await adminClient()
    .from('orders')
    .select('code, status')
    .eq('customer_id', userIdOf(who));
  if (error) throw new Error(error.message);
  return data as { code: string; status: string }[];
}

async function setProfileWhatsapp(whatsapp: string | null) {
  const { error } = await adminClient()
    .from('profiles')
    .update({ whatsapp })
    .eq('id', userIdOf('customer'));
  if (error) throw new Error(error.message);
}

async function profileWhatsapp(): Promise<string | null> {
  const { data } = await adminClient()
    .from('profiles')
    .select('whatsapp')
    .eq('id', userIdOf('customer'))
    .single();
  return data?.whatsapp as string | null;
}

async function patchVariant(id: string, patch: Record<string, unknown>) {
  const { error } = await adminClient().from('product_variants').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

describe('checkout', () => {
  it('locks stock and prices and empties the cart', async () => {
    await fillCart('customer', f.vA, 2);
    await fillCart('customer', f.vB, 1);
    const { code, error } = await checkoutAs('customer', {
      name: '  Nadia  ',
      whatsapp: '6281299990000',
      note: '  datang sore  ',
    });
    expect(error).toBeNull();
    expect(code).toMatch(ORDER_CODE);
    expect(await stockOf(f.vA)).toBe(3);
    expect(await stockOf(f.vB)).toBe(0);
    expect(await cartOf('customer')).toEqual([]);

    const order = await orderOf(code as string);
    expect(order).toMatchObject({
      status: 'pending',
      customer_id: userIdOf('customer'),
      pickup_name: 'Nadia',
      pickup_whatsapp: '6281299990000',
      note: 'datang sore',
      total_idr: 2_250_000,
    });
    expect(order.order_items).toHaveLength(2);
    expect(order.order_items).toEqual(
      expect.arrayContaining([
        {
          variant_id: f.vA,
          qty: 2,
          unit_price_idr: 1_000_000,
          item_name: 'Merek tes Barang pesanan · Varian a',
        },
        {
          variant_id: f.vB,
          qty: 1,
          unit_price_idr: 250_000,
          item_name: 'Merek tes Barang pesanan · Varian b',
        },
      ]),
    );
    const actor = userIdOf('customer');
    expect(order.stock_movements).toHaveLength(2);
    expect(order.stock_movements).toEqual(
      expect.arrayContaining([
        { variant_id: f.vA, delta: -2, reason: 'order', actor },
        { variant_id: f.vB, delta: -1, reason: 'order', actor },
      ]),
    );
  });

  it('keeps the order price after the catalog price changes', async () => {
    const code = await ordered('customer', [[f.vA, 1]]);
    await patchVariant(f.vA, { price_idr: 1_500_000 });
    const order = await orderOf(code);
    expect(order.total_idr).toBe(1_000_000);
    expect(order.order_items[0]?.unit_price_idr).toBe(1_000_000);
  });

  it('gives the last unit to exactly one of two customers (Review Focus 1)', async () => {
    await fillCart('customer', f.vB, 1);
    await fillCart('customer2', f.vB, 1);
    const results = await Promise.all([checkoutAs('customer'), checkoutAs('customer2')]);
    expect(results.filter((r) => r.code !== null)).toHaveLength(1);
    const lost = results.find((r) => r.code === null);
    expect(lost?.error).toEqual({ message: 'stock_short', details: f.vB });
    expect(await stockOf(f.vB)).toBe(0);
    // Keranjang yang kalah tidak ikut kosong.
    const loser = results[0]?.code === null ? 'customer' : 'customer2';
    expect(await cartOf(loser)).toHaveLength(1);
  });

  it('survives crossing carts without a deadlock', async () => {
    await fillCart('customer', f.vA, 1);
    await fillCart('customer', f.vC, 1);
    await fillCart('customer2', f.vC, 1);
    await fillCart('customer2', f.vA, 1);
    const results = await Promise.all([checkoutAs('customer'), checkoutAs('customer2')]);
    expect(results.map((r) => r.error)).toEqual([null, null]);
    expect(await stockOf(f.vA)).toBe(3);
    expect(await stockOf(f.vC)).toBe(2);
  });

  it('holds the active-order limit across two tabs (Review Focus 1)', async () => {
    await ordered('customer', [[f.vA, 1]]);
    await fillCart('customer', f.vC, 1);
    const results = await Promise.all([
      checkoutAs('customer', { expectedTotal: f.prices.vC }),
      checkoutAs('customer', { expectedTotal: f.prices.vC }),
    ]);
    expect(results.filter((r) => r.code !== null)).toHaveLength(1);
    const lost = results.find((r) => r.code === null);
    expect(['order_limit', 'cart_empty']).toContain(lost?.error?.message);
    expect(await ordersOf('customer')).toHaveLength(2);
    expect(await stockOf(f.vC)).toBe(3);
  });

  it('refuses a third active order but ignores cancelled ones', async () => {
    const first = await ordered('customer', [[f.vA, 1]]);
    await ordered('customer', [[f.vA, 1]]);
    await fillCart('customer', f.vC, 1);
    expect((await checkoutAs('customer')).error?.message).toBe('order_limit');
    expect(await stockOf(f.vC)).toBe(4);
    expect(await cancelAs('customer', first)).toBeNull();
    expect((await checkoutAs('customer')).code).toMatch(ORDER_CODE);
  });

  describe('keranjang yang sudah basi (Review Focus 3)', () => {
    async function refusedAsAWhole(message: string, details: string | null, expectedTotal: number) {
      const before = [await stockOf(f.vA), await stockOf(f.vC)];
      const { code, error } = await checkoutAs('customer', { expectedTotal });
      expect(code).toBeNull();
      expect(error).toEqual({ message, details });
      expect(await ordersOf('customer')).toEqual([]);
      expect([await stockOf(f.vA), await stockOf(f.vC)]).toEqual(before);
      expect(await cartOf('customer')).toHaveLength(2);
    }
    const seen = () => f.prices.vA + f.prices.vC;
    const fill = async () => {
      await fillCart('customer', f.vA, 1);
      await fillCart('customer', f.vC, 1);
    };

    it('refuses when a price changed', async () => {
      await fill();
      await patchVariant(f.vA, { price_idr: 1_100_000 });
      await refusedAsAWhole('price_changed', null, seen());
    });

    it('refuses when a variant is no longer sold', async () => {
      await fill();
      await patchVariant(f.vC, { is_active: false });
      await refusedAsAWhole('not_sellable', f.vC, seen());
    });

    it('refuses when the stock was taken', async () => {
      await fill();
      await setStock(f.vC, 0);
      await refusedAsAWhole('stock_short', f.vC, seen());
    });

    it('refuses when the owner lowered the unit limit', async () => {
      await fill();
      const settings = (max: number) =>
        adminClient().from('store_settings').update({ max_units_per_order: max }).eq('id', true);
      await settings(1);
      try {
        await refusedAsAWhole('order_units_limit', null, seen());
      } finally {
        await settings(5);
      }
    });
  });

  it('validates the pickup details', async () => {
    expect((await checkoutAs('customer')).error?.message).toBe('cart_empty');
    await fillCart('customer', f.vA, 1);
    const message = async (opts: Parameters<typeof checkoutAs>[1]) =>
      (await checkoutAs('customer', opts)).error?.message;
    expect(await message({ name: '   ' })).toBe('invalid_name');
    expect(await message({ name: 'x'.repeat(81) })).toBe('invalid_name');
    expect(await message({ whatsapp: '0812' })).toBe('invalid_whatsapp');
    expect(await message({ note: 'x'.repeat(201) })).toBe('note_too_long');
    expect(await ordersOf('customer')).toEqual([]);
    expect(
      (await checkoutAs('customer', { name: 'x'.repeat(80), note: 'x'.repeat(200) })).code,
    ).toMatch(ORDER_CODE);
  });

  it('asks for the profile WhatsApp once (A4)', async () => {
    await setProfileWhatsapp(null);
    try {
      await fillCart('customer', f.vA, 1);
      expect((await checkoutAs('customer')).error?.message).toBe('whatsapp_required');
      expect((await checkoutAs('customer', { profileWhatsapp: '0812' })).error?.message).toBe(
        'invalid_whatsapp',
      );
      expect(await profileWhatsapp()).toBeNull();
      const result = await checkoutAs('customer', {
        whatsapp: '6281277776666',
        profileWhatsapp: '6281299998888',
      });
      expect(result.code).toMatch(ORDER_CODE);
      // Nomor pengambil (bisa orang lain) tidak pernah ditulis ke profil.
      expect(await profileWhatsapp()).toBe('6281299998888');
    } finally {
      await setProfileWhatsapp(WHATSAPP);
    }
  });

  it('never overwrites a WhatsApp number the profile already has', async () => {
    await fillCart('customer', f.vA, 1);
    const { code } = await checkoutAs('customer', { profileWhatsapp: '6281299998888' });
    expect(code).toMatch(ORDER_CODE);
    expect(await profileWhatsapp()).toBe(WHATSAPP);
  });

  it('is only for customers', async () => {
    expect((await checkoutAs('operator', { expectedTotal: 0 })).error?.message).toBe(
      'not_customer',
    );
  });
});

describe('batal', () => {
  it('cancels a waiting order and returns the stock', async () => {
    const code = await ordered('customer', [
      [f.vA, 2],
      [f.vB, 1],
    ]);
    expect(await cancelAs('customer', code)).toBeNull();
    const order = await orderOf(code);
    expect(order).toMatchObject({ status: 'cancelled', cancelled_by: 'customer' });
    expect(order.cancelled_at).not.toBeNull();
    expect(await stockOf(f.vA)).toBe(5);
    expect(await stockOf(f.vB)).toBe(1);
    const returned = order.stock_movements.filter((m) => m.reason === 'order_cancelled');
    expect(returned.map((m) => m.delta).sort()).toEqual([1, 2]);
  });

  it('refuses orders already being prepared, owned by someone else, or unknown', async () => {
    const code = await ordered('customer', [[f.vA, 1]]);
    expect(await cancelAs('customer2', code)).toBe('not_found');
    expect(await cancelAs('customer', 'L2-ZZZZZZZZ')).toBe('not_found');
    expect(await cancelAs('operator', code)).toBe('not_customer');
    expect(await cancelAs('anon', code)).not.toBeNull();
    await adminClient().from('orders').update({ status: 'preparing' }).eq('code', code);
    expect(await cancelAs('customer', code)).toBe('not_cancellable');
    expect(await stockOf(f.vA)).toBe(4);
  });

  it('returns the stock once when cancelled from two tabs', async () => {
    const code = await ordered('customer', [[f.vA, 2]]);
    const results = await Promise.all([cancelAs('customer', code), cancelAs('customer', code)]);
    expect(results.filter((r) => r === null)).toHaveLength(1);
    expect(results).toContain('not_cancellable');
    expect(await stockOf(f.vA)).toBe(5);
  });

  it('lets exactly one of cancel and start-preparing win (Review Focus 2)', async () => {
    for (let round = 0; round < 5; round += 1) {
      const code = await ordered('customer', [[f.vA, 1]]);
      const [cancel, staff] = await Promise.all([
        cancelAs('customer', code),
        adminClient().from('orders').update({ status: 'preparing' }).eq('code', code),
      ]);
      const { status } = await orderOf(code);
      if (status === 'cancelled') {
        expect(cancel).toBeNull();
        expect(staff.error?.message).toBe('invalid_transition');
        expect(await stockOf(f.vA)).toBe(5);
      } else {
        expect(status).toBe('preparing');
        expect(cancel).toBe('not_cancellable');
        expect(staff.error).toBeNull();
        expect(await stockOf(f.vA)).toBe(4);
      }
      await clearOrdersOf(buyers());
      await resetOrderFixture(f);
    }
  });
});

// Temuan review akhir: log aktivitas mencakup status pesanan (PRD PM6), dan pelakunya tidak bisa
// direkonstruksi belakangan. Data pengambil tidak ikut disalin ke log.
it('records who changed an order status, without the pickup details', async () => {
  const code = await ordered('customer', [[f.vA, 1]]);
  expect(await cancelAs('customer', code)).toBeNull();
  const { id } = await orderOf(code);
  const { data, error } = await adminClient()
    .from('audit_logs')
    .select('actor_id, action, before, after')
    .eq('table_name', 'orders')
    .eq('row_id', id)
    .order('created_at');
  expect(error).toBeNull();
  expect(data?.map((l) => [l.action, l.after?.status])).toEqual([
    ['insert', 'pending'],
    ['update', 'cancelled'],
  ]);
  expect(data?.[1]?.actor_id).toBe(userIdOf('customer'));
  expect(data?.[1]?.after).toEqual({
    id,
    code,
    status: 'cancelled',
    total_idr: f.prices.vA,
    cancelled_by: 'customer',
  });
  expect(JSON.stringify(data)).not.toContain('Tes pengambil');
});
