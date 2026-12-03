'use client';

import { useState, useTransition } from 'react';
import { removeWishlistAction, saveWishlistAction } from '@/app/akun/wishlist/actions';
import type { Shopper } from '@/lib/order-data';
import { Button, ButtonLink } from '../button';

const FAILED = 'Gagal menyimpan. Coba lagi sebentar.';

/** Simpan atau lepas produk dari wishlist (desain 1D-1 §5.5). Tamu masuk dulu, staf tidak melihatnya. */
export function WishlistToggle({
  productId,
  slug,
  viewer,
  saved,
}: {
  productId: string;
  slug: string;
  viewer: Shopper;
  saved: boolean;
}) {
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (viewer === 'staff') return null;
  if (viewer === 'guest') {
    return (
      <ButtonLink
        variant="text"
        href={`/masuk?next=${encodeURIComponent(`/produk/${slug}`)}`}
        className="mt-2"
      >
        Simpan ke wishlist
      </ButtonLink>
    );
  }

  const toggle = () =>
    start(async () => {
      try {
        const result = await (saved ? removeWishlistAction : saveWishlistAction)(productId);
        setError(result.ok ? null : result.error);
      } catch {
        setError(FAILED);
      }
    });

  return (
    <div className="mt-2">
      <Button variant="text" aria-pressed={saved} disabled={busy} onClick={toggle}>
        {saved ? 'Tersimpan di wishlist' : 'Simpan ke wishlist'}
      </Button>
      <p aria-live="polite" className="text-sm font-medium text-danger">
        {error}
      </p>
    </div>
  );
}

/** Tombol Hapus di halaman Wishlist. */
export function RemoveFromWishlist({ productId, name }: { productId: string; name: string }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const remove = () =>
    start(async () => {
      try {
        const result = await removeWishlistAction(productId);
        setError(result.ok ? null : result.error);
      } catch {
        setError(FAILED);
      }
    });
  return (
    <div>
      <Button
        variant="text"
        aria-label={`Hapus ${name} dari wishlist`}
        disabled={busy}
        onClick={remove}
      >
        Hapus
      </Button>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
