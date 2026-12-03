'use client';

import { SegmentError } from '@/components/segment-error';

export default function KeranjangError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <SegmentError title="Keranjang" text="Keranjang gagal dimuat." error={error} retry={retry} />
  );
}
