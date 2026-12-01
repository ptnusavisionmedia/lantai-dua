'use client';

import { useEffect } from 'react';
import { Button } from '@/components/button';

/** Data showroom gagal dimuat di server (desain 1C-4 §5.12, rencana P8). */
export default function ShowroomError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="mx-auto max-w-[1200px] space-y-4 px-4 pt-10 pb-20 md:px-8 md:pt-14">
      <h1 className="font-display text-[40px] leading-[1.1] font-bold tracking-[-0.015em]">
        Showroom
      </h1>
      <p className="text-ink-muted">Data showroom gagal dimuat.</p>
      <Button variant="secondary" onClick={() => retry()}>
        Coba lagi
      </Button>
    </section>
  );
}
