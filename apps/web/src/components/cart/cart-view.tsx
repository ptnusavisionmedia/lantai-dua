'use client';

import { formatRupiah } from '@lantai-dua/shared/catalog';
import {
  type CartLine,
  cartBlockers,
  cartTotal,
  cartUnits,
  type OrderSettings,
} from '@lantai-dua/shared/order';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { setCartQtyAction } from '@/app/(public)/keranjang/actions';
import { Button, ButtonLink } from '../button';
import { Notice } from '../notice';
import { CartLineRow } from './cart-line';

/** Isi keranjang dan ringkasannya (desain 1D-1 §5.2). */
export function CartView({
  lines,
  settings,
  activeOrders,
}: {
  lines: CartLine[];
  settings: OrderSettings;
  activeOrders: number;
}) {
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const blockers = cartBlockers(lines, settings, activeOrders);

  if (lines.length === 0) {
    return (
      <div className="space-y-4 rounded-lg border border-border bg-surface p-5">
        <p className="text-ink-muted">Keranjang masih kosong.</p>
        {activeOrders > 0 && (
          <p className="text-ink-muted">
            Lu punya {activeOrders} pesanan aktif. Kalau baru saja memesan, cek{' '}
            <Link
              href="/akun/pesanan"
              className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
            >
              Pesanan saya
            </Link>
            .
          </p>
        )}
        <ButtonLink href="/katalog">Lihat Katalog</ButtonLink>
      </div>
    );
  }

  const units = cartUnits(lines);
  const setQty = (variantId: string, qty: number) =>
    start(async () => {
      try {
        const result = await setCartQtyAction(variantId, qty);
        setError(result.ok ? null : result.error);
      } catch {
        setError('Gagal menyimpan. Coba lagi sebentar.');
      }
    });

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="space-y-3">
        {error && <Notice tone="error">{error}</Notice>}
        <ul className="rounded-lg border border-border bg-surface px-4">
          {lines.map((line) => (
            <CartLineRow
              key={line.variantId}
              line={line}
              unitsLeft={settings.maxUnitsPerOrder - units}
              busy={busy}
              onQty={setQty}
            />
          ))}
        </ul>
      </div>

      <section
        aria-labelledby="ringkasan-keranjang"
        className="space-y-4 rounded-lg border border-border bg-surface p-5"
      >
        <h2 id="ringkasan-keranjang" className="font-display text-lg font-semibold">
          Ringkasan
        </h2>
        <dl className="space-y-2">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Jumlah</dt>
            <dd className="tabular-nums">
              {units} dari {settings.maxUnitsPerOrder} unit
            </dd>
          </div>
          <div className="flex justify-between gap-4 font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatRupiah(cartTotal(lines))}</dd>
          </div>
        </dl>
        <p className="text-sm text-ink-muted">Ambil dan bayar di toko.</p>
        {blockers.length > 0 ? (
          <>
            <Button disabled className="w-full">
              Lanjut ke checkout
            </Button>
            <ul className="space-y-1 text-sm">
              {blockers.map((b) => (
                <li key={b.kind}>
                  {b.text}{' '}
                  {b.kind === 'order_limit' && (
                    <Link
                      href="/akun/pesanan"
                      className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
                    >
                      Pesanan saya
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <ButtonLink href="/checkout" className="w-full">
            Lanjut ke checkout
          </ButtonLink>
        )}
      </section>
    </div>
  );
}
