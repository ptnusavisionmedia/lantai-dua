import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { adminClient, anonClient, clientFor, runId, userIdOf } from './clients';
import {
  cartAdd,
  cartOf,
  cartSet,
  clearOrdersOf,
  createOrderFixture,
  deleteOrderFixture,
  fillCart,
  type OrderFixture,
  resetOrderFixture,
  setStock,
} from './order-fixture';

// Fase 1D-1 Task 1: keranjang, akses tabel pesanan, wishlist, dan penjaga status pesanan
// (desain 1D-1 §5.1, §6.1, §6.2).

const ORDER_CODE = /^L2-[2-9A-HJKMNP-Z]{8}$/;
const buyers = () => [userIdOf('customer'), userIdOf('customer2')];
let f: OrderFixture;

beforeAll(async () => {
  f = await createOrderFixture(adminClient(), `rls-${runId()}-ct-`);
});
afterEach(async () => {
  await clearOrdersOf(buyers());
  await resetOrderFixture(f);
});
afterAll(async () => {
  await deleteOrderFixture(adminClient(), f);
});

const qtyOf = async (variantId: string) =>
  (await cartOf('customer')).find((l) => l.variant_id === variantId)?.qty ?? 0;

async function newCode(): Promise<string> {
  const { data, error } = await adminClient().rpc('new_order_code');
  if (error) throw new Error(error.message);
  return data as string;
}

/** Pesanan Menunggu disiapkan milik customer dengan 1 vA, dibuat langsung oleh admin. */
async function orderByAdmin(): Promise<string> {
  const { data, error } = await adminClient()
    .from('orders')
    .insert({
      code: await newCode(),
      customer_id: userIdOf('customer'),
      pickup_name: 'Tes pengambil',
      pickup_whatsapp: '6281200000001',
      total_idr: f.prices.vA,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  const id = data.id as string;
  const item = await adminClient().from('order_items').insert({
    order_id: id,
    variant_id: f.vA,
    qty: 1,
    unit_price_idr: f.prices.vA,
    item_name: 'Merek tes Barang pesanan · Varian a',
  });
  if (item.error) throw new Error(item.error.message);
  return id;
}

async function move(id: string, status: string): Promise<string | null> {
  const { error } = await adminClient().from('orders').update({ status }).eq('id', id);
  return error?.message ?? null;
}

describe('keranjang', () => {
  it('adds one unit, then counts up to three', async () => {
    expect(await cartAdd('customer', f.vA)).toEqual({ qty: 1, error: null });
    expect(await cartAdd('customer', f.vA)).toEqual({ qty: 2, error: null });
    expect(await cartAdd('customer', f.vA)).toEqual({ qty: 3, error: null });
    expect((await cartAdd('customer', f.vA)).error).toBe('qty_limit');
    expect(await qtyOf(f.vA)).toBe(3);
  });

  it('never adds more than the stock', async () => {
    expect((await cartAdd('customer', f.vB)).qty).toBe(1);
    // Stok vB 1 dan sudah di keranjang: pesan batas jumlah (desain §5.1).
    expect((await cartAdd('customer', f.vB)).error).toBe('qty_limit');
    await setStock(f.vC, 0);
    expect((await cartAdd('customer', f.vC)).error).toBe('out_of_stock');
  });

  it('refuses to raise a line above the stock but always allows lowering it', async () => {
    await fillCart('customer', f.vA, 3);
    await setStock(f.vA, 1);
    expect((await cartSet('customer', f.vA, 2)).error).toBeNull();
    expect((await cartSet('customer', f.vA, 3)).error).toBe('out_of_stock');
    expect(await qtyOf(f.vA)).toBe(2);
  });

  it('caps the cart at five units in total', async () => {
    await fillCart('customer', f.vA, 3);
    await fillCart('customer', f.vC, 2);
    expect((await cartAdd('customer', f.vB)).error).toBe('order_units_limit');
    expect((await cartSet('customer', f.vC, 3)).error).toBe('order_units_limit');
    expect((await cartSet('customer', f.vA, 2)).error).toBeNull();
    expect((await cartSet('customer', f.vC, 3)).error).toBeNull();
  });

  it('keeps the five-unit cap when two tabs add at the same time', async () => {
    await fillCart('customer', f.vA, 3);
    await fillCart('customer', f.vC, 1);
    const results = await Promise.all([cartAdd('customer', f.vB), cartAdd('customer', f.vC)]);
    expect(results.map((r) => r.error).filter((e) => e === 'order_units_limit')).toHaveLength(1);
    const total = (await cartOf('customer')).reduce((n, l) => n + l.qty, 0);
    expect(total).toBe(5);
  });

  it('rejects variants that are not for sale', async () => {
    expect((await cartAdd('customer', f.vOff)).error).toBe('not_sellable');
    expect((await cartAdd('customer', '00000000-0000-4000-8000-000000000000')).error).toBe(
      'not_sellable',
    );
  });

  it('removes a line at quantity zero and rejects bad quantities', async () => {
    await fillCart('customer', f.vA, 2);
    expect((await cartSet('customer', f.vA, 4)).error).toBe('qty_limit');
    expect((await cartSet('customer', f.vA, -1)).error).toBe('qty_limit');
    expect((await cartSet('customer', f.vA, 0)).error).toBeNull();
    expect(await cartOf('customer')).toEqual([]);
  });

  it('does not bring back a line removed in another tab', async () => {
    await fillCart('customer', f.vA, 1);
    await cartSet('customer', f.vA, 0);
    expect((await cartSet('customer', f.vA, 2)).error).toBeNull();
    expect(await cartOf('customer')).toEqual([]);
  });

  it('lists lines the catalog no longer shows', async () => {
    await fillCart('customer', f.vA, 1);
    expect((await cartOf('customer'))[0]).toMatchObject({
      variant_id: f.vA,
      variant_name: 'Varian a',
      model_name: 'Barang pesanan',
      brand_name: 'Merek tes',
      price_idr: f.prices.vA,
      stock_qty: 5,
      sellable: true,
      qty: 1,
    });
    await adminClient().from('product_variants').update({ is_active: false }).eq('id', f.vA);
    expect((await cartOf('customer'))[0]).toMatchObject({
      price_idr: f.prices.vA,
      stock_qty: 5,
      sellable: false,
    });
  });

  it('is only for customers', async () => {
    expect((await cartAdd('operator', f.vA)).error).toBe('not_customer');
    expect((await cartSet('owner', f.vA, 1)).error).toBe('not_customer');
    expect((await cartAdd('anon', f.vA)).error).not.toBeNull();
    expect((await clientFor('operator').rpc('cart_lines')).error?.message).toBe('not_customer');
  });
});

describe('akses tabel', () => {
  it('keeps carts, orders, and stock history private', async () => {
    await fillCart('customer', f.vA, 1);
    const id = await orderByAdmin();
    const own = await clientFor('customer').from('cart_items').select('qty');
    expect(own.data).toHaveLength(1);
    expect((await clientFor('customer2').from('cart_items').select('qty')).data).toEqual([]);

    const ownOrder = await clientFor('customer').from('orders').select('id').eq('id', id);
    expect(ownOrder.data).toHaveLength(1);
    for (const table of ['orders', 'order_items'] as const) {
      const col = table === 'orders' ? 'id' : 'order_id';
      const other = await clientFor('customer2').from(table).select(col).eq(col, id);
      expect(other.data).toEqual([]);
      const staff = await clientFor('operator').from(table).select(col).eq(col, id);
      expect(staff.data).toHaveLength(1);
    }

    const history = await adminClient()
      .from('stock_movements')
      .insert({ variant_id: f.vA, delta: 1, reason: 'restock' });
    expect(history.error).toBeNull();
    const seen = (who: 'customer' | 'operator') =>
      clientFor(who).from('stock_movements').select('id').eq('variant_id', f.vA);
    expect((await seen('customer')).data ?? []).toEqual([]);
    expect((await seen('operator')).data).toHaveLength(1);

    for (const table of ['cart_items', 'orders', 'order_items', 'stock_movements']) {
      const { data, error } = await anonClient().from(table).select('*').limit(1);
      expect(error !== null || data?.length === 0).toBe(true);
    }
  });

  it('lets nobody write order tables directly', async () => {
    const me = userIdOf('customer');
    const id = await orderByAdmin();
    const c = clientFor('customer');
    const order = {
      code: await newCode(),
      customer_id: me,
      pickup_name: 'x',
      pickup_whatsapp: '6281200000001',
      total_idr: 1,
    };
    const attempts = [
      c.from('cart_items').insert({ customer_id: me, variant_id: f.vA, qty: 3 }),
      c.from('orders').insert(order),
      c.from('order_items').insert({
        order_id: id,
        variant_id: f.vB,
        qty: 1,
        unit_price_idr: 1,
        item_name: 'x',
      }),
      c.from('stock_movements').insert({ variant_id: f.vA, delta: 1, reason: 'restock' }),
      clientFor('operator').from('orders').insert(order),
      clientFor('owner').from('stock_movements').insert({
        variant_id: f.vA,
        delta: 1,
        reason: 'restock',
      }),
    ];
    for (const result of await Promise.all(attempts)) expect(result.error).not.toBeNull();

    // Update dan delete langsung tidak mengubah apa pun.
    await c.from('orders').update({ status: 'cancelled' }).eq('id', id);
    await c.from('orders').delete().eq('id', id);
    await clientFor('operator').from('orders').update({ status: 'preparing' }).eq('id', id);
    const { data } = await adminClient().from('orders').select('status').eq('id', id).single();
    expect(data?.status).toBe('pending');
  });

  it('lets a customer keep a private wishlist', async () => {
    const me = userIdOf('customer');
    const add = (who: 'customer' | 'operator', customerId: string, productId: string) =>
      clientFor(who)
        .from('wishlist_items')
        .insert({ customer_id: customerId, product_id: productId });
    expect((await add('customer', me, f.productId)).error).toBeNull();
    expect((await add('customer', me, f.pOff)).error).not.toBeNull();
    expect((await add('customer', userIdOf('customer2'), f.productId)).error).not.toBeNull();
    expect((await add('operator', userIdOf('operator'), f.productId)).error).not.toBeNull();

    const list = (who: 'customer' | 'customer2') =>
      clientFor(who).from('wishlist_items').select('product_id');
    expect((await list('customer')).data).toEqual([{ product_id: f.productId }]);
    expect((await list('customer2')).data).toEqual([]);

    await clientFor('customer2').from('wishlist_items').delete().eq('product_id', f.productId);
    expect((await list('customer')).data).toHaveLength(1);
    await clientFor('customer').from('wishlist_items').delete().eq('product_id', f.productId);
    expect((await list('customer')).data).toEqual([]);
  });
});

describe('penjaga status pesanan', () => {
  it('allows the C7 path and stamps each step', async () => {
    const id = await orderByAdmin();
    for (const status of ['preparing', 'ready', 'completed']) {
      expect(await move(id, status)).toBeNull();
    }
    const { data } = await adminClient()
      .from('orders')
      .select('preparing_at, ready_at, completed_at, cancelled_at, expired_at')
      .eq('id', id)
      .single();
    expect(data?.preparing_at).not.toBeNull();
    expect(data?.ready_at).not.toBeNull();
    expect(data?.completed_at).not.toBeNull();
    expect(data?.cancelled_at).toBeNull();
    expect(data?.expired_at).toBeNull();
  });

  it('allows cancelling any active order and expiring a ready one', async () => {
    const waiting = await orderByAdmin();
    expect(await move(waiting, 'cancelled')).toBeNull();
    const preparing = await orderByAdmin();
    await move(preparing, 'preparing');
    expect(await move(preparing, 'cancelled')).toBeNull();
    const ready = await orderByAdmin();
    await move(ready, 'preparing');
    await move(ready, 'ready');
    expect(await move(ready, 'expired')).toBeNull();
  });

  it('rejects skipped, backward, and final-state moves', async () => {
    const id = await orderByAdmin();
    expect(await move(id, 'ready')).toBe('invalid_transition');
    expect(await move(id, 'completed')).toBe('invalid_transition');
    expect(await move(id, 'expired')).toBe('invalid_transition');
    await move(id, 'preparing');
    expect(await move(id, 'pending')).toBe('invalid_transition');
    await move(id, 'ready');
    expect(await move(id, 'preparing')).toBe('invalid_transition');
    await move(id, 'completed');
    expect(await move(id, 'cancelled')).toBe('invalid_transition');

    const cancelled = await orderByAdmin();
    await move(cancelled, 'cancelled');
    expect(await move(cancelled, 'pending')).toBe('invalid_transition');
  });

  it('locks the code, total, owner, and items', async () => {
    const id = await orderByAdmin();
    const patch = async (values: Record<string, unknown>) =>
      (await adminClient().from('orders').update(values).eq('id', id)).error?.message ?? null;
    expect(await patch({ total_idr: 1 })).toBe('order_locked');
    expect(await patch({ code: await newCode() })).toBe('order_locked');
    expect(await patch({ customer_id: userIdOf('customer2') })).toBe('order_locked');
    expect(await patch({ note: 'catatan boleh berubah' })).toBeNull();
    const item = await adminClient()
      .from('order_items')
      .update({ unit_price_idr: 1 })
      .eq('order_id', id);
    expect(item.error?.message).toBe('order_locked');
  });

  it('keeps the order without its owner when the account is deleted (A5)', async () => {
    const admin = adminClient();
    const created = await admin.auth.admin.createUser({
      email: `rls-hapus-${runId()}@lantaidua.test`,
      password: crypto.randomUUID(),
      email_confirm: true,
    });
    const userId = created.data.user?.id as string;
    const inserted = await admin
      .from('orders')
      .insert({
        code: await newCode(),
        customer_id: userId,
        pickup_name: 'Tes hapus',
        pickup_whatsapp: '6281200000009',
        total_idr: 1000,
      })
      .select('id')
      .single();
    const id = inserted.data?.id as string;
    try {
      expect((await admin.auth.admin.deleteUser(userId)).error).toBeNull();
      const { data } = await admin.from('orders').select('customer_id').eq('id', id).single();
      expect(data).toEqual({ customer_id: null });
    } finally {
      await admin.from('orders').delete().eq('id', id);
    }
  });
});

it('generates order codes in the L2- format', async () => {
  const codes = await Promise.all(Array.from({ length: 20 }, newCode));
  for (const code of codes) expect(code).toMatch(ORDER_CODE);
  expect(new Set(codes).size).toBe(20);
  expect((await clientFor('customer').rpc('new_order_code')).error).not.toBeNull();
});
