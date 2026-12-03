'use client';

import { CART_ONLY_CUSTOMER } from '@lantai-dua/shared/order';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { addToCartAction } from '@/app/(public)/keranjang/actions';
import type { Shopper } from '@/lib/order-data';
import { Button, ButtonLink } from '../button';

/**
 * Tombol Tambah ke keranjang sesuai pengunjung (desain 1D-1 §5.1). Pelanggan menambah tanpa pindah
 * halaman. Tamu masuk dulu, dan barangnya terbawa lewat URL. Staf hanya melihat catatannya
 * (`AddToCartNote`).
 */
export function AddToCart({
  sku,
  stockQty,
  viewer,
}: {
  sku: string;
  stockQty: number;
  viewer: Shopper;
}) {
  const [busy, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  if (viewer === 'staff') return null;
  if (stockQty <= 0) return <Button disabled>Tambah ke keranjang</Button>;
  if (viewer === 'guest') {
    const next = `/keranjang?tambah=${encodeURIComponent(sku)}`;
    return (
      <ButtonLink href={`/masuk?next=${encodeURIComponent(next)}`}>Tambah ke keranjang</ButtonLink>
    );
  }

  const add = () =>
    start(async () => {
      try {
        const added = await addToCartAction(sku);
        setResult(
          added.ok ? { ok: true, text: 'Masuk keranjang' } : { ok: false, text: added.error },
        );
      } catch {
        setResult({ ok: false, text: 'Gagal menyimpan. Coba lagi sebentar.' });
      }
    });

  return (
    <div className="flex flex-col items-start gap-1">
      <Button onClick={add} disabled={busy}>
        {busy ? 'Menambahkan…' : 'Tambah ke keranjang'}
      </Button>
      <p aria-live="polite" className="text-sm">
        {result && (
          <>
            <span className={result.ok ? 'font-medium text-success' : 'font-medium text-danger'}>
              {result.text}
            </span>{' '}
            <Link
              href="/keranjang"
              className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
            >
              Lihat keranjang
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

/** Catatan untuk staf, yang tidak punya keranjang. */
export function AddToCartNote({ viewer }: { viewer: Shopper }) {
  if (viewer !== 'staff') return null;
  return <p className="mt-3 text-sm text-ink-muted">{CART_ONLY_CUSTOMER}</p>;
}
