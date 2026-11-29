'use client';

import { useState, useTransition } from 'react';
import { retryLostUnits } from '@/app/operator/unit-actions';
import { Button } from '../button';
import { Notice } from '../notice';

const FAILED = 'Gagal menyimpan. Coba lagi sebentar.';

/** Mencari unit lagi untuk item yang belum dapat unit (desain 1C-3 §5.4). */
export function RetryLost({ code }: { code: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);

  const click = () => {
    setMessage(null);
    startTransition(async () => {
      try {
        const r = await retryLostUnits(code);
        if (!r.ok) setMessage({ tone: 'error', text: r.error });
        else if (r.found === 0) setMessage({ tone: 'info', text: 'Belum ada unit yang kosong.' });
        else setMessage({ tone: 'info', text: `${r.found} item dapat unit lagi.` });
      } catch {
        setMessage({ tone: 'error', text: FAILED });
      }
    });
  };

  return (
    <div className="space-y-2">
      <Button variant="secondary" onClick={click} disabled={pending}>
        Cari unit lagi
      </Button>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </div>
  );
}
