'use client';

import { SegmentError } from '@/components/segment-error';

export default function PesananError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <SegmentError title="Pesanan saya" text="Pesanan gagal dimuat." error={error} retry={retry} />
  );
}
