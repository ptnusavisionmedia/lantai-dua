'use client';

import { useEffect } from 'react';
import { Button } from './button';

/** Isi `error.tsx` untuk satu halaman: judul, pesan, dan tombol coba lagi (desain 1D-1 §5.7). */
export function SegmentError({
  title,
  text,
  error,
  retry,
}: {
  title: string;
  text: string;
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="mx-auto max-w-[1200px] space-y-4 px-4 pt-10 pb-20 md:px-8 md:pt-14">
      <h1 className="font-display text-[40px] leading-[1.1] font-bold tracking-[-0.015em]">
        {title}
      </h1>
      <p className="text-ink-muted">{text}</p>
      <Button variant="secondary" onClick={() => retry()}>
        Coba lagi
      </Button>
    </section>
  );
}
