'use client';

import { formatRupiah } from '@lantai-dua/shared/catalog';
import { type CartLine, cartLineState, MAX_QTY_PER_VARIANT } from '@lantai-dua/shared/order';
import Link from 'next/link';
import { ProductImage } from '../catalog/product-image';
import { StatusLine } from '../catalog/status-line';

const STEP =
  'inline-flex size-11 items-center justify-center rounded-md border border-border-input bg-surface text-lg font-semibold text-ink hover:bg-surface-sunken disabled:cursor-not-allowed disabled:opacity-45';

/** Satu varian di keranjang: harga, pengatur jumlah, subtotal, Hapus, dan status (desain §5.2). */
export function CartLineRow({
  line,
  unitsLeft,
  busy,
  onQty,
}: {
  line: CartLine;
  /** Sisa unit sampai batas satu pesanan. */
  unitsLeft: number;
  busy: boolean;
  onQty: (variantId: string, qty: number) => void;
}) {
  const state = cartLineState(line);
  const canRaise =
    line.sellable && unitsLeft > 0 && line.qty < Math.min(MAX_QTY_PER_VARIANT, line.stockQty);
  return (
    <li className="grid grid-cols-[88px_minmax(0,1fr)] gap-4 border-t border-border py-5 first:border-t-0 sm:grid-cols-[120px_minmax(0,1fr)]">
      <div className="self-start overflow-hidden rounded-md border border-border">
        <ProductImage path={line.imagePath} category={line.categorySlug} alt={line.name} compact />
      </div>
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-x-4">
          <Link
            href={`/produk/${line.productSlug}?varian=${encodeURIComponent(line.sku)}`}
            className="inline-flex min-h-11 items-center font-semibold text-ink underline-offset-4 [overflow-wrap:anywhere] hover:underline"
          >
            {line.name}
          </Link>
          <p className="pt-2.5 font-semibold tabular-nums">
            {formatRupiah(line.priceIdr * line.qty)}
          </p>
        </div>
        <p className="text-sm text-ink-muted tabular-nums">
          {formatRupiah(line.priceIdr)} per unit
        </p>
        <StatusLine tone={state.tone} text={state.text} />
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              className={STEP}
              aria-label={`Kurangi jumlah ${line.name}`}
              disabled={busy || line.qty <= 1}
              onClick={() => onQty(line.variantId, line.qty - 1)}
            >
              −
            </button>
            <output
              aria-label={`Jumlah ${line.name}`}
              className="min-w-8 text-center font-semibold tabular-nums"
            >
              {line.qty}
            </output>
            <button
              type="button"
              className={STEP}
              aria-label={`Tambah jumlah ${line.name}`}
              disabled={busy || !canRaise}
              onClick={() => onQty(line.variantId, line.qty + 1)}
            >
              +
            </button>
          </div>
          <button
            type="button"
            aria-label={`Hapus ${line.name}`}
            disabled={busy}
            onClick={() => onQty(line.variantId, 0)}
            className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-primary underline-offset-4 hover:underline disabled:opacity-45"
          >
            Hapus
          </button>
        </div>
      </div>
    </li>
  );
}
