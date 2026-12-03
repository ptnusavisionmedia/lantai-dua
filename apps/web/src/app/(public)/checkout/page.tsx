import { formatRupiah } from '@lantai-dua/shared/catalog';
import { CART_ONLY_CUSTOMER, cartBlockers, cartTotal } from '@lantai-dua/shared/order';
import { todayHoursText, wibDate } from '@lantai-dua/shared/reservation';
import { formatWhatsapp } from '@lantai-dua/shared/whatsapp';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CheckoutForm } from '@/components/cart/checkout-form';
import { getCurrentViewer } from '@/lib/auth';
import { countMyActiveOrders, getCart, getOrderSettings, getShopper } from '@/lib/order-data';
import { getMyWhatsapp } from '@/lib/reservation-data';
import { getStoreVisit } from '@/lib/showroom-data';

export const metadata: Metadata = { title: 'Checkout' };

/**
 * Checkout ambil dan bayar di toko (desain 1D-1 §5.3). Keranjang yang kosong atau bermasalah kembali
 * ke /keranjang, yang menjelaskan alasannya.
 */
export default async function CheckoutPage() {
  const shopper = await getShopper();
  if (shopper === 'guest') redirect(`/masuk?next=${encodeURIComponent('/checkout')}`);
  return (
    <section className="mx-auto max-w-[1200px] space-y-6 px-4 pt-10 pb-20 md:px-8 md:pt-14">
      <h1 className="font-display text-[40px] leading-[1.1] font-bold tracking-[-0.015em]">
        Checkout
      </h1>
      {shopper === 'staff' ? (
        <p className="text-ink-muted">{CART_ONLY_CUSTOMER}</p>
      ) : (
        <CustomerCheckout />
      )}
    </section>
  );
}

async function CustomerCheckout() {
  const [lines, settings, activeOrders, whatsapp, visit, { fullName }] = await Promise.all([
    getCart(),
    getOrderSettings(),
    countMyActiveOrders(),
    getMyWhatsapp(),
    getStoreVisit(),
    getCurrentViewer(),
  ]);
  if (cartBlockers(lines, settings, activeOrders).length > 0) redirect('/keranjang');
  const total = cartTotal(lines);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <section
        aria-labelledby="ringkasan-checkout"
        className="space-y-4 rounded-lg border border-border bg-surface p-5 lg:order-last"
      >
        <h2 id="ringkasan-checkout" className="font-display text-lg font-semibold">
          Ringkasan
        </h2>
        <ul className="space-y-3">
          {lines.map((l) => (
            <li key={l.variantId} className="flex items-start justify-between gap-4">
              <span className="min-w-0">
                <span className="block [overflow-wrap:anywhere] text-ink">{l.name}</span>
                <span className="text-sm text-ink-muted tabular-nums">
                  {l.qty} × {formatRupiah(l.priceIdr)}
                </span>
              </span>
              <span className="tabular-nums">{formatRupiah(l.qty * l.priceIdr)}</span>
            </li>
          ))}
        </ul>
        <p className="flex justify-between gap-4 border-t border-border pt-3 font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{formatRupiah(total)}</span>
        </p>
        <div className="space-y-1 text-sm text-ink-muted">
          <p>Ambil dan bayar di toko. Tunai, QRIS, atau debit.</p>
          <p>{visit.address}</p>
          <p>{todayHoursText(visit.week, wibDate(new Date()))}</p>
        </div>
        <Link
          href="/keranjang"
          className="inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline"
        >
          Ubah keranjang
        </Link>
      </section>
      <CheckoutForm
        defaultName={fullName ?? ''}
        profileWhatsapp={whatsapp ? formatWhatsapp(whatsapp) : null}
        total={total}
      />
    </div>
  );
}
