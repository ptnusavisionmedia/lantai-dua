'use client';

import { SegmentError } from '@/components/segment-error';

/** Halaman akun yang gagal dimuat: Ringkasan, Reservasi, dan Wishlist (desain 1D-1 §5.7). */
export default function AkunError({ error, retry }: { error: unknown; retry: () => void }) {
  return <SegmentError title="Akun" text="Data akun gagal dimuat." error={error} retry={retry} />;
}
