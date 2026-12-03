import type { Tone } from '../catalog/types';

export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled' | 'expired';

/** Satu varian di keranjang, dengan harga, stok, dan status jual terbaru. */
export type CartLine = {
  variantId: string;
  sku: string;
  /** "Merek Model · Varian". */
  name: string;
  productSlug: string;
  categorySlug: string;
  imagePath: string | null;
  priceIdr: number;
  stockQty: number;
  sellable: boolean;
  qty: number;
};

export type CartLineState = {
  kind: 'ok' | 'short' | 'out' | 'unsellable';
  text: string;
  tone: Tone;
};

/** Batas pesanan dari pengaturan toko. */
export type OrderSettings = { maxActiveOrders: number; maxUnitsPerOrder: number };

/** Alasan checkout ditahan (desain 1D-1 §5.2). */
export type CartBlocker = { kind: 'empty' | 'line' | 'order_limit' | 'units'; text: string };

export type OrderItemView = {
  variantId: string;
  /** Nama saat dipesan. */
  name: string;
  qty: number;
  unitPriceIdr: number;
};

export type OrderView = {
  code: string;
  status: OrderStatus;
  createdAt: string;
  preparingAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  expiredAt: string | null;
  pickupName: string;
  pickupWhatsapp: string;
  note: string | null;
  totalIdr: number;
  cancelReason: string | null;
  cancelledBy: 'customer' | 'staff' | null;
  pickupDeadline: string | null;
  items: OrderItemView[];
};

export type OrderTimelineStep = { label: string; at: string | null; done: boolean };

/** Bentuk select `orders` beserta barangnya. */
export type OrderRowWithItems = {
  code: string;
  status: OrderStatus;
  created_at: string;
  preparing_at: string | null;
  ready_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  expired_at: string | null;
  pickup_name: string;
  pickup_whatsapp: string;
  note: string | null;
  total_idr: number;
  cancel_reason: string | null;
  cancelled_by: 'customer' | 'staff' | null;
  pickup_deadline: string | null;
  order_items: {
    variant_id: string;
    qty: number;
    unit_price_idr: number;
    item_name: string;
  }[];
};
