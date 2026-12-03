import { CART_ONLY_CUSTOMER, cartBlockers, checkoutErrorText } from '@lantai-dua/shared/order';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AddFromUrl } from '@/components/cart/add-from-url';
import { CartView } from '@/components/cart/cart-view';
import { Notice } from '@/components/notice';
import { countMyActiveOrders, getCart, getOrderSettings, getShopper } from '@/lib/order-data';

export const metadata: Metadata = { title: 'Keranjang' };

/**
 * Alasan checkout ditolak yang dibawa dari /checkout: hanya kode ini, bukan teks bebas. Keranjang
 * kosong dan batas pesanan aktif dijelaskan CartView, lengkap dengan tautan ke Pesanan saya.
 */
const CHECKOUT_REASONS = ['stock_short', 'not_sellable', 'order_units_limit'];

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * Keranjang pelanggan (desain 1D-1 §5.2). Tamu masuk dulu, dan `?tambah=` ikut terbawa. Peran
 * diperiksa di sini, bukan di proxy, supaya staf mendapat penjelasan (rencana P7).
 */
export default async function KeranjangPage({ searchParams }: Props) {
  const { tambah, pesan } = await searchParams;
  const sku = typeof tambah === 'string' && tambah !== '' ? tambah : null;
  const shopper = await getShopper();
  if (shopper === 'guest') {
    const next = sku ? `/keranjang?tambah=${encodeURIComponent(sku)}` : '/keranjang';
    redirect(`/masuk?next=${encodeURIComponent(next)}`);
  }

  return (
    <section className="mx-auto max-w-[1200px] space-y-6 px-4 pt-10 pb-20 md:px-8 md:pt-14">
      <h1 className="font-display text-[40px] leading-[1.1] font-bold tracking-[-0.015em]">
        Keranjang
      </h1>
      {shopper === 'staff' ? (
        <p className="text-ink-muted">{CART_ONLY_CUSTOMER}</p>
      ) : (
        <CustomerCart
          sku={sku}
          reason={typeof pesan === 'string' && CHECKOUT_REASONS.includes(pesan) ? pesan : null}
        />
      )}
    </section>
  );
}

async function CustomerCart({ sku, reason }: { sku: string | null; reason: string | null }) {
  const [lines, settings, activeOrders] = await Promise.all([
    getCart(),
    getOrderSettings(),
    countMyActiveOrders(),
  ]);
  // Penolakan dari checkout hanya berlaku selama barangnya memang masih bermasalah.
  const stillBlocked = cartBlockers(lines, settings, activeOrders).some(
    (b) => b.kind === 'line' || b.kind === 'units',
  );
  return (
    <>
      {reason && stillBlocked && (
        <Notice tone="error">{checkoutErrorText(reason, settings)}</Notice>
      )}
      <AddFromUrl sku={sku} />
      <CartView lines={lines} settings={settings} activeOrders={activeOrders} />
    </>
  );
}
