import { formatRupiah } from '@lantai-dua/shared/catalog';
import {
  canCancelOrder,
  isActiveOrder,
  ORDER_STATUS_TONE,
  orderStatusLabel,
} from '@lantai-dua/shared/order';
import { hoursSummary } from '@lantai-dua/shared/reservation';
import { formatWhatsapp, whatsappLink } from '@lantai-dua/shared/whatsapp';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusLine } from '@/components/catalog/status-line';
import { CodeQr } from '@/components/code-qr';
import { Notice } from '@/components/notice';
import { CancelOrder } from '@/components/order/cancel-order';
import { OrderTimeline } from '@/components/order/order-timeline';
import { RefreshOnVisible } from '@/components/order/refresh-on-visible';
import { getMyOrder } from '@/lib/order-data';
import { getStoreVisit } from '@/lib/showroom-data';

type Props = {
  params: Promise<{ kode: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const LINK = 'inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const order = await getMyOrder((await params).kode);
  return { title: order ? `Pesanan ${order.code}` : 'Halaman tidak ditemukan' };
}

/** Detail pesanan: kode, QR, linimasa, barang, pengambil, dan batal (desain 1D-1 §5.4). */
export default async function PesananDetailPage({ params, searchParams }: Props) {
  const order = await getMyOrder((await params).kode);
  if (!order) notFound();
  const visit = await getStoreVisit();
  // QR hanya berguna selama pesanan masih bisa diambil.
  const active = isActiveOrder(order);
  const isNew = (await searchParams).baru === '1' && order.status === 'pending';

  return (
    <article className="space-y-8">
      <RefreshOnVisible />
      <div>
        <Link href="/akun/pesanan" className={`${LINK} text-sm`}>
          ← Pesanan saya
        </Link>
        <h1 className="font-display mt-2 text-2xl font-bold">Detail pesanan</h1>
      </div>

      {isNew && <Notice tone="success">Pesanan dibuat.</Notice>}

      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0 space-y-5">
          <div className="space-y-2">
            <p className="font-mono text-2xl font-semibold tracking-wider text-ink">{order.code}</p>
            <StatusLine
              tone={ORDER_STATUS_TONE[order.status]}
              text={orderStatusLabel(order.status)}
            />
          </div>
          {order.status === 'cancelled' && order.cancelReason && (
            <p className="rounded-md border border-border bg-surface-sunken px-3 py-2 [overflow-wrap:anywhere] text-ink">
              Alasan dari toko: {order.cancelReason}
            </p>
          )}
          {active && (
            <p className="text-ink">Bayar di toko saat mengambil. Tunai, QRIS, atau debit.</p>
          )}
          <section aria-labelledby="linimasa" className="space-y-3">
            <h2 id="linimasa" className="font-display text-base font-semibold">
              Status
            </h2>
            <OrderTimeline order={order} />
          </section>
        </div>
        {active && (
          <div className="justify-self-start">
            <CodeQr code={order.code} />
          </div>
        )}
      </div>

      <section aria-labelledby="barang" className="space-y-3 border-t border-border pt-6">
        <h2 id="barang" className="font-display text-base font-semibold">
          Barang
        </h2>
        <ul className="space-y-3">
          {order.items.map((i) => (
            <li key={i.variantId} className="flex items-start justify-between gap-4">
              <span className="min-w-0">
                <span className="block [overflow-wrap:anywhere] text-ink">{i.name}</span>
                <span className="text-sm text-ink-muted tabular-nums">
                  {i.qty} × {formatRupiah(i.unitPriceIdr)}
                </span>
              </span>
              <span className="tabular-nums">{formatRupiah(i.qty * i.unitPriceIdr)}</span>
            </li>
          ))}
        </ul>
        <p className="flex justify-between gap-4 border-t border-border pt-3 font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{formatRupiah(order.totalIdr)}</span>
        </p>
      </section>

      <section aria-labelledby="pengambilan" className="space-y-3 border-t border-border pt-6">
        <h2 id="pengambilan" className="font-display text-base font-semibold">
          Pengambilan
        </h2>
        <dl className="grid gap-3 text-sm">
          <div>
            <dt className="text-ink-muted">Pengambil</dt>
            <dd className="mt-0.5 text-base [overflow-wrap:anywhere] text-ink">
              {order.pickupName}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">WhatsApp pengambil</dt>
            <dd className="mt-0.5 text-base text-ink tabular-nums">
              {formatWhatsapp(order.pickupWhatsapp)}
            </dd>
          </div>
          {order.note && (
            <div>
              <dt className="text-ink-muted">Catatan</dt>
              <dd className="mt-0.5 text-base [overflow-wrap:anywhere] text-ink">{order.note}</dd>
            </div>
          )}
          <div>
            <dt className="text-ink-muted">Toko</dt>
            <dd className="mt-0.5 text-base text-ink">
              {visit.address}
              <span className="block text-sm text-ink-muted">{hoursSummary(visit.week)} WIB</span>
            </dd>
          </div>
        </dl>
        <div className="flex flex-wrap gap-x-6 text-sm">
          {visit.mapsUrl && (
            <a href={visit.mapsUrl} target="_blank" rel="noopener noreferrer" className={LINK}>
              Buka peta
            </a>
          )}
          {visit.whatsapp && (
            <a
              href={whatsappLink(visit.whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className={LINK}
            >
              Chat toko di WhatsApp
            </a>
          )}
        </div>
      </section>

      <CancelOrder code={order.code} canCancel={canCancelOrder(order)} />
    </article>
  );
}
