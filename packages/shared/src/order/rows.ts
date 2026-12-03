import type { Database } from '../database.types';
import type { CartLine, OrderRowWithItems, OrderView } from './types';

type CartLineRow = Database['public']['Functions']['cart_lines']['Returns'][number];

/** Satu baris `cart_lines()`. Kolom hasil fungsi selalu bertipe tidak-null di tipe Supabase. */
export function fromCartLineRow(row: CartLineRow): CartLine {
  return {
    variantId: row.variant_id,
    sku: row.sku,
    name: `${row.brand_name} ${row.model_name} · ${row.variant_name}`,
    productSlug: row.product_slug,
    categorySlug: row.category_slug,
    imagePath: (row.image_path as string | null) ?? null,
    priceIdr: row.price_idr,
    stockQty: row.stock_qty,
    sellable: row.sellable,
    qty: row.qty,
  };
}

export function fromOrderRow(row: OrderRowWithItems): OrderView {
  return {
    code: row.code,
    status: row.status,
    createdAt: row.created_at,
    preparingAt: row.preparing_at,
    readyAt: row.ready_at,
    completedAt: row.completed_at,
    cancelledAt: row.cancelled_at,
    expiredAt: row.expired_at,
    pickupName: row.pickup_name,
    pickupWhatsapp: row.pickup_whatsapp,
    note: row.note,
    totalIdr: row.total_idr,
    cancelReason: row.cancel_reason,
    cancelledBy: row.cancelled_by,
    pickupDeadline: row.pickup_deadline,
    items: row.order_items.map((i) => ({
      variantId: i.variant_id,
      name: i.item_name,
      qty: i.qty,
      unitPriceIdr: i.unit_price_idr,
    })),
  };
}
