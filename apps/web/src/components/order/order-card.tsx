import { formatRupiah } from '@lantai-dua/shared/catalog';
import { ORDER_STATUS_TONE, type OrderView, orderStatusLabel } from '@lantai-dua/shared/order';
import { formatDay } from '@lantai-dua/shared/reservation';
import Link from 'next/link';
import { StatusLine } from '../catalog/status-line';

function summary(order: OrderView): string {
  const [first, ...rest] = order.items;
  if (!first) return 'Barang pesanan';
  return rest.length > 0 ? `${first.name} + ${rest.length} lainnya` : first.name;
}

/** Ringkasan satu pesanan dengan tautan ke detailnya. */
export function OrderCard({ order }: { order: OrderView }) {
  return (
    <article className="space-y-1.5 rounded-lg border border-border bg-surface p-4">
      <StatusLine tone={ORDER_STATUS_TONE[order.status]} text={orderStatusLabel(order.status)} />
      <p className="font-medium [overflow-wrap:anywhere] text-ink">{summary(order)}</p>
      <p className="text-sm text-ink-muted tabular-nums">
        {formatDay(order.createdAt)} · {formatRupiah(order.totalIdr)}
      </p>
      <Link
        href={`/akun/pesanan/${order.code}`}
        className="inline-flex min-h-11 items-center font-mono text-sm text-primary underline-offset-4 hover:underline"
      >
        <span className="sr-only">Detail pesanan </span>
        {order.code}
      </Link>
    </article>
  );
}
