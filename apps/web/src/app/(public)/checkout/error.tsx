'use client';

import { SegmentError } from '@/components/segment-error';

export default function CheckoutError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <SegmentError title="Checkout" text="Checkout gagal dimuat." error={error} retry={retry} />
  );
}
