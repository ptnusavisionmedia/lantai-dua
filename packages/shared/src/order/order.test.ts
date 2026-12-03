import { describe, expect, it } from 'vitest';
import { WHATSAPP_INVALID } from '../whatsapp';
import {
  type CartLine,
  canCancelOrder,
  cancelOrderErrorText,
  cartBlockers,
  cartErrorText,
  cartLineState,
  cartTotal,
  cartUnits,
  checkoutErrorText,
  fromCartLineRow,
  fromOrderRow,
  isActiveOrder,
  isOrderCode,
  ORDER_STATUS_TONE,
  type OrderStatus,
  type OrderView,
  orderStatusLabel,
  orderTimeline,
} from './index';

const SETTINGS = { maxActiveOrders: 2, maxUnitsPerOrder: 5 };
const ALL: OrderStatus[] = ['pending', 'preparing', 'ready', 'completed', 'cancelled', 'expired'];

function makeLine(overrides: Partial<CartLine> = {}): CartLine {
  return {
    variantId: 'var-1',
    sku: 'SKU-1',
    name: 'Keychron K8 Pro · Brown',
    productSlug: 'keychron-k8-pro',
    categorySlug: 'keyboard',
    imagePath: null,
    priceIdr: 1_500_000,
    stockQty: 5,
    sellable: true,
    qty: 1,
    ...overrides,
  };
}

function makeOrder(overrides: Partial<OrderView> = {}): OrderView {
  return {
    code: 'L2-K7Q4M9TX',
    status: 'pending',
    createdAt: '2026-12-03T03:00:00Z',
    preparingAt: null,
    readyAt: null,
    completedAt: null,
    cancelledAt: null,
    expiredAt: null,
    pickupName: 'Nadia',
    pickupWhatsapp: '6281234500002',
    note: null,
    totalIdr: 1_500_000,
    cancelReason: null,
    cancelledBy: null,
    pickupDeadline: null,
    items: [],
    ...overrides,
  };
}

describe('cartLineState', () => {
  it('says the stock is enough', () => {
    expect(cartLineState(makeLine({ stockQty: 2, qty: 2 }))).toEqual({
      kind: 'ok',
      tone: 'ok',
      text: 'Stok cukup',
    });
  });

  it('asks to lower the quantity', () => {
    expect(cartLineState(makeLine({ stockQty: 2, qty: 3 }))).toEqual({
      kind: 'short',
      tone: 'warn',
      text: 'Stok tinggal 2. Kurangi jumlahnya.',
    });
  });

  it('flags sold-out and unsellable lines', () => {
    expect(cartLineState(makeLine({ stockQty: 0 }))).toEqual({
      kind: 'out',
      tone: 'bad',
      text: 'Stok habis. Hapus dari keranjang.',
    });
    expect(cartLineState(makeLine({ sellable: false }))).toEqual({
      kind: 'unsellable',
      tone: 'bad',
      text: 'Tidak dijual lagi. Hapus dari keranjang.',
    });
    expect(cartLineState(makeLine({ sellable: false, stockQty: 0 })).kind).toBe('unsellable');
  });
});

describe('cartBlockers', () => {
  it('counts units and totals', () => {
    const lines = [makeLine({ qty: 2 }), makeLine({ variantId: 'var-2', priceIdr: 250_000 })];
    expect(cartUnits(lines)).toBe(3);
    expect(cartTotal(lines)).toBe(3_250_000);
  });

  it('lets a healthy cart through', () => {
    expect(cartBlockers([makeLine({ qty: 3 })], SETTINGS, 1)).toEqual([]);
    expect(
      cartBlockers([makeLine({ qty: 3 }), makeLine({ variantId: 'var-2', qty: 2 })], SETTINGS, 0),
    ).toEqual([]);
  });

  it('blocks an empty cart, bad lines, the order limit, and too many units', () => {
    expect(cartBlockers([], SETTINGS, 0)).toEqual([
      { kind: 'empty', text: 'Keranjang masih kosong.' },
    ]);
    expect(cartBlockers([makeLine({ stockQty: 0 })], SETTINGS, 0)).toEqual([
      { kind: 'line', text: 'Ada barang yang perlu diperbaiki dulu.' },
    ]);
    expect(cartBlockers([makeLine()], SETTINGS, 2)).toEqual([
      {
        kind: 'order_limit',
        text: 'Lu sudah punya 2 pesanan aktif. Selesaikan atau batalkan salah satunya dulu.',
      },
    ]);
    const six = [makeLine({ qty: 3 }), makeLine({ variantId: 'var-2', qty: 3 })];
    expect(cartBlockers(six, SETTINGS, 0)).toEqual([
      { kind: 'units', text: 'Satu pesanan paling banyak 5 unit.' },
    ]);
  });

  it('lists every reason at once', () => {
    expect(cartBlockers([makeLine({ sellable: false })], SETTINGS, 3).map((b) => b.kind)).toEqual([
      'line',
      'order_limit',
    ]);
  });
});

describe('status pesanan', () => {
  it('labels every status', () => {
    expect(ALL.map(orderStatusLabel)).toEqual([
      'Menunggu disiapkan',
      'Sedang disiapkan',
      'Siap diambil',
      'Selesai',
      'Dibatalkan',
      'Kedaluwarsa',
    ]);
    expect(ALL.map((s) => ORDER_STATUS_TONE[s])).toEqual([
      'none',
      'warn',
      'ok',
      'ok',
      'bad',
      'bad',
    ]);
  });

  it('treats waiting, preparing, and ready as active', () => {
    expect(ALL.filter((status) => isActiveOrder({ status }))).toEqual([
      'pending',
      'preparing',
      'ready',
    ]);
  });

  it('allows cancelling only while waiting', () => {
    expect(ALL.filter((status) => canCancelOrder({ status }))).toEqual(['pending']);
  });

  it('builds the timeline of a running order', () => {
    const order = makeOrder({
      status: 'ready',
      preparingAt: '2026-12-03T04:00:00Z',
      readyAt: '2026-12-03T05:00:00Z',
    });
    expect(orderTimeline(order)).toEqual([
      { label: 'Menunggu disiapkan', at: '2026-12-03T03:00:00Z', done: true },
      { label: 'Sedang disiapkan', at: '2026-12-03T04:00:00Z', done: true },
      { label: 'Siap diambil', at: '2026-12-03T05:00:00Z', done: true },
      { label: 'Selesai', at: null, done: false },
    ]);
  });

  it('ends the timeline where an order was cancelled or expired', () => {
    const cancelled = makeOrder({ status: 'cancelled', cancelledAt: '2026-12-03T03:30:00Z' });
    expect(orderTimeline(cancelled)).toEqual([
      { label: 'Menunggu disiapkan', at: '2026-12-03T03:00:00Z', done: true },
      { label: 'Dibatalkan', at: '2026-12-03T03:30:00Z', done: true },
    ]);
    const expired = makeOrder({
      status: 'expired',
      preparingAt: '2026-12-03T04:00:00Z',
      readyAt: '2026-12-03T05:00:00Z',
      expiredAt: '2026-12-05T05:00:00Z',
    });
    expect(orderTimeline(expired).map((s) => s.label)).toEqual([
      'Menunggu disiapkan',
      'Sedang disiapkan',
      'Siap diambil',
      'Kedaluwarsa',
    ]);
  });
});

it('recognises order codes', () => {
  expect(isOrderCode('L2-K7Q4M9TX')).toBe(true);
  for (const bad of ['L2D-K7Q4M9TX', 'L2-K7Q4M9T0', 'L2-K7Q4M9T', 'l2-k7q4m9tx', '']) {
    expect(isOrderCode(bad)).toBe(false);
  }
});

describe('teks galat', () => {
  const FALLBACK = 'Gagal menyimpan. Coba lagi sebentar.';

  it('explains cart errors', () => {
    const text = (code: string) => cartErrorText(code, SETTINGS);
    expect(text('not_customer')).toBe('Keranjang hanya untuk akun pelanggan.');
    expect(text('not_sellable')).toBe('Barang ini sudah tidak dijual.');
    expect(text('out_of_stock')).toBe('Stok varian ini tidak cukup.');
    expect(text('qty_limit')).toBe('Jumlah maksimal untuk varian ini sudah di keranjang.');
    expect(text('order_units_limit')).toBe('Satu pesanan paling banyak 5 unit.');
    expect(text('apa saja')).toBe(FALLBACK);
  });

  it('explains checkout errors', () => {
    const text = (code: string) => checkoutErrorText(code, SETTINGS);
    expect(text('invalid_name')).toBe('Isi nama pengambil, paling banyak 80 karakter.');
    expect(text('invalid_whatsapp')).toBe(WHATSAPP_INVALID);
    expect(text('whatsapp_required')).toBe('Isi nomor WhatsApp lu dulu.');
    expect(text('note_too_long')).toBe('Catatan paling banyak 200 karakter.');
    expect(text('order_limit')).toBe(
      'Lu sudah punya 2 pesanan aktif. Selesaikan atau batalkan salah satunya dulu.',
    );
    expect(text('cart_empty')).toBe('Keranjang masih kosong.');
    expect(text('stock_short')).toBe('Stok beberapa barang tidak cukup. Cek keranjang lagi.');
    expect(text('not_sellable')).toBe('Ada barang yang sudah tidak dijual. Cek keranjang lagi.');
    expect(text('price_changed')).toBe(
      'Harga ada yang berubah. Cek lagi totalnya sebelum memesan.',
    );
    expect(text('order_units_limit')).toBe('Satu pesanan paling banyak 5 unit.');
    expect(text('not_customer')).toBe('Keranjang hanya untuk akun pelanggan.');
    expect(text('apa saja')).toBe(FALLBACK);
  });

  it('explains cancel errors', () => {
    expect(cancelOrderErrorText('not_found')).toBe('Pesanan tidak ditemukan.');
    expect(cancelOrderErrorText('not_cancellable')).toBe(
      'Pesanan ini sudah tidak bisa dibatalkan. Statusnya baru saja berubah.',
    );
    expect(cancelOrderErrorText('apa saja')).toBe(FALLBACK);
  });
});

describe('rows', () => {
  it('maps cart lines', () => {
    expect(
      fromCartLineRow({
        added_at: '2026-12-03T03:00:00Z',
        brand_name: 'Keychron',
        category_slug: 'keyboard',
        image_path: null as unknown as string,
        model_name: 'K8 Pro',
        price_idr: 1_500_000,
        product_slug: 'keychron-k8-pro',
        qty: 1,
        sellable: true,
        sku: 'SKU-1',
        stock_qty: 5,
        variant_id: 'var-1',
        variant_name: 'Brown',
      }),
    ).toEqual(makeLine());
  });

  it('maps orders with their locked names and prices', () => {
    expect(
      fromOrderRow({
        code: 'L2-K7Q4M9TX',
        status: 'cancelled',
        created_at: '2026-12-03T03:00:00Z',
        preparing_at: null,
        ready_at: null,
        completed_at: null,
        cancelled_at: '2026-12-03T03:30:00Z',
        expired_at: null,
        pickup_name: 'Nadia',
        pickup_whatsapp: '6281234500002',
        note: null,
        total_idr: 1_500_000,
        cancel_reason: null,
        cancelled_by: 'customer',
        pickup_deadline: null,
        order_items: [
          {
            variant_id: 'var-1',
            qty: 1,
            unit_price_idr: 1_500_000,
            item_name: 'Keychron K8 Pro · Brown',
          },
        ],
      }),
    ).toEqual(
      makeOrder({
        status: 'cancelled',
        cancelledAt: '2026-12-03T03:30:00Z',
        cancelledBy: 'customer',
        items: [
          { variantId: 'var-1', name: 'Keychron K8 Pro · Brown', qty: 1, unitPriceIdr: 1_500_000 },
        ],
      }),
    );
  });
});
