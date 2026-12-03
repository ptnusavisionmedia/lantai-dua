import type { SupabaseClient } from '@supabase/supabase-js';
import { type CatalogFixture, createCatalogFixture, deleteCatalogFixture } from './catalog-fixture';
import { adminClient, anonClient, clientFor, type Persona } from './clients';

export const ORDER_PRICES = { vA: 1_000_000, vB: 250_000, vC: 500_000 } as const;
/** Stok awal setiap varian fixture. */
export const ORDER_STOCK = { vA: 5, vB: 1, vC: 4, vOff: 5 } as const;

export type OrderFixture = Omit<CatalogFixture, 'vOff'> & {
  productId: string;
  vA: string;
  vB: string;
  vC: string;
  /** Varian nonaktif. */
  vOff: string;
  prices: typeof ORDER_PRICES;
};

export type CartRow = {
  variant_id: string;
  sku: string;
  variant_name: string;
  product_slug: string;
  model_name: string;
  brand_name: string;
  category_slug: string;
  image_path: string | null;
  price_idr: number;
  stock_qty: number;
  sellable: boolean;
  qty: number;
  added_at: string;
};

type Who = Persona | 'anon';
const clientOf = (who: Who) => (who === 'anon' ? anonClient() : clientFor(who));

function fail(label: string, error: { message: string } | null): void {
  if (error) throw new Error(`${label}: ${error.message}`);
}

/**
 * Satu produk yang dijual dengan empat varian: vA (stok 5, Rp1.000.000), vB (stok 1, Rp250.000),
 * vC (stok 4, Rp500.000), dan vOff (nonaktif, stok 5).
 */
export async function createOrderFixture(
  admin: SupabaseClient,
  prefix: string,
): Promise<OrderFixture> {
  const f = await createCatalogFixture(admin, prefix);
  const product = await admin
    .from('products')
    .insert({
      category_id: f.catId,
      brand_id: f.brandId,
      model_name: 'Barang pesanan',
      slug: `${prefix}p-ord`,
      is_active: true,
    })
    .select('id')
    .single();
  fail('produk pesanan', product.error);
  const productId = product.data?.id as string;
  const variants = await admin
    .from('product_variants')
    .insert(
      [
        { sku: `${prefix}o-a`, name: 'Varian a', price_idr: 1_000_000, stock_qty: 5 },
        { sku: `${prefix}o-b`, name: 'Varian b', price_idr: 250_000, stock_qty: 1 },
        { sku: `${prefix}o-c`, name: 'Varian c', price_idr: 500_000, stock_qty: 4 },
        {
          sku: `${prefix}o-off`,
          name: 'Varian off',
          price_idr: 500_000,
          stock_qty: 5,
          is_active: false,
        },
      ].map((v, i) => ({ product_id: productId, sort_order: i, is_active: true, ...v })),
    )
    .select('id, sku');
  fail('varian pesanan', variants.error);
  const id = (suffix: string) =>
    variants.data?.find((v) => v.sku === `${prefix}o-${suffix}`)?.id as string;
  return {
    ...f,
    productId,
    vA: id('a'),
    vB: id('b'),
    vC: id('c'),
    vOff: id('off'),
    prices: ORDER_PRICES,
  };
}

/** Mengembalikan stok, harga, dan status aktif varian fixture ke keadaan awal. */
export async function resetOrderFixture(f: OrderFixture): Promise<void> {
  const admin = adminClient();
  const rows = [
    { id: f.vA, stock_qty: ORDER_STOCK.vA, price_idr: ORDER_PRICES.vA, is_active: true },
    { id: f.vB, stock_qty: ORDER_STOCK.vB, price_idr: ORDER_PRICES.vB, is_active: true },
    { id: f.vC, stock_qty: ORDER_STOCK.vC, price_idr: ORDER_PRICES.vC, is_active: true },
    { id: f.vOff, stock_qty: ORDER_STOCK.vOff, is_active: false },
  ];
  for (const { id, ...patch } of rows) {
    const { error } = await admin.from('product_variants').update(patch).eq('id', id);
    fail('reset varian', error);
  }
}

export async function deleteOrderFixture(admin: SupabaseClient, f: OrderFixture): Promise<void> {
  const ids = [f.vA, f.vB, f.vC, f.vOff];
  await admin.from('stock_movements').delete().in('variant_id', ids);
  await deleteCatalogFixture(admin, f.prefix);
}

/** Menghapus pesanan (beserta barang dan riwayat stoknya), keranjang, dan wishlist akun tes. */
export async function clearOrdersOf(userIds: string[]): Promise<void> {
  const admin = adminClient();
  const orders = await admin.from('orders').select('id').in('customer_id', userIds);
  fail('pesanan tes', orders.error);
  const ids = (orders.data ?? []).map((o) => o.id as string);
  if (ids.length > 0) {
    fail('riwayat tes', (await admin.from('stock_movements').delete().in('order_id', ids)).error);
    fail('hapus pesanan', (await admin.from('orders').delete().in('id', ids)).error);
  }
  for (const table of ['cart_items', 'wishlist_items']) {
    fail(table, (await admin.from(table).delete().in('customer_id', userIds)).error);
  }
}

export async function cartAdd(
  who: Who,
  variantId: string,
): Promise<{ qty: number | null; error: string | null }> {
  const { data, error } = await clientOf(who).rpc('cart_add', { p_variant_id: variantId });
  return { qty: (data as number | null) ?? null, error: error?.message ?? null };
}

export async function cartSet(
  who: Who,
  variantId: string,
  qty: number,
): Promise<{ error: string | null }> {
  const { error } = await clientOf(who).rpc('cart_set_qty', {
    p_variant_id: variantId,
    p_qty: qty,
  });
  return { error: error?.message ?? null };
}

/** Mengisi keranjang sampai `qty` unit varian itu, dan gagal keras kalau ditolak. */
export async function fillCart(who: Persona, variantId: string, qty: number): Promise<void> {
  for (let i = 0; i < qty; i += 1) {
    const { error } = await cartAdd(who, variantId);
    if (error) throw new Error(`isi keranjang: ${error}`);
  }
}

export async function cartOf(who: Persona): Promise<CartRow[]> {
  const { data, error } = await clientFor(who).rpc('cart_lines');
  fail('cart_lines', error);
  return data as CartRow[];
}

export async function stockOf(variantId: string): Promise<number> {
  const { data, error } = await adminClient()
    .from('product_variants')
    .select('stock_qty')
    .eq('id', variantId)
    .single();
  fail('stok', error);
  return data?.stock_qty as number;
}

export async function setStock(variantId: string, qty: number): Promise<void> {
  const { error } = await adminClient()
    .from('product_variants')
    .update({ stock_qty: qty })
    .eq('id', variantId);
  fail('ubah stok', error);
}

export type CheckoutResult = {
  code: string | null;
  error: { message: string; details: string | null } | null;
};

/** Memanggil `checkout`. Total yang dikirim bawaannya total keranjang saat ini. */
export async function checkoutAs(
  who: Persona,
  opts: {
    name?: string;
    whatsapp?: string;
    note?: string;
    expectedTotal?: number;
    profileWhatsapp?: string;
  } = {},
): Promise<CheckoutResult> {
  const expected =
    opts.expectedTotal ?? (await cartOf(who)).reduce((sum, l) => sum + l.price_idr * l.qty, 0);
  const { data, error } = await clientFor(who).rpc('checkout', {
    p_pickup_name: opts.name ?? 'Tes pengambil',
    p_pickup_whatsapp: opts.whatsapp ?? '6281200000009',
    p_note: opts.note ?? null,
    p_expected_total: expected,
    p_profile_whatsapp: opts.profileWhatsapp ?? null,
  });
  return {
    code: (data as string | null) ?? null,
    error: error ? { message: error.message, details: error.details || null } : null,
  };
}

/** Pesanan baru yang harus berhasil dibuat. */
export async function ordered(who: Persona, items: [string, number][]): Promise<string> {
  for (const [variantId, qty] of items) await fillCart(who, variantId, qty);
  const { code, error } = await checkoutAs(who);
  if (!code) throw new Error(`checkout: ${error?.message}`);
  return code;
}

export async function cancelAs(who: Persona | 'anon', code: string): Promise<string | null> {
  const { error } = await clientOf(who).rpc('cancel_order', { p_code: code });
  return error?.message ?? null;
}

export async function orderOf(code: string) {
  const { data, error } = await adminClient()
    .from('orders')
    .select(
      'id, status, customer_id, pickup_name, pickup_whatsapp, note, total_idr, cancelled_at, cancelled_by, order_items(variant_id, qty, unit_price_idr, item_name), stock_movements(variant_id, delta, reason, actor)',
    )
    .eq('code', code)
    .single();
  fail(`pesanan ${code}`, error);
  return data as NonNullable<typeof data>;
}
