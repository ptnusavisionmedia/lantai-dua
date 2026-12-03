'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { cancelOrderAction } from '@/app/akun/pesanan/actions';
import { Button } from '../button';
import { Notice } from '../notice';

/**
 * Tombol batal pesanan dengan dialog konfirmasi (pola CancelReservation). Selalu terpasang: kalau
 * staf baru saja mulai menyiapkan, tombolnya hilang tetapi alasan penolakannya tetap terbaca.
 */
export function CancelOrder({ code, canCancel }: { code: string; canCancel: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const cancel = () => {
    setError(null);
    start(async () => {
      try {
        const result = await cancelOrderAction(code);
        dialog.current?.close();
        if (result.ok) router.refresh();
        else setError(result.error);
      } catch {
        dialog.current?.close();
        setError('Gagal membatalkan. Coba lagi sebentar.');
      }
    });
  };

  if (!canCancel && !error) return null;
  return (
    <div className="space-y-2">
      {canCancel && (
        <Button variant="secondary" onClick={() => dialog.current?.showModal()}>
          Batalkan pesanan
        </Button>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <dialog
        ref={dialog}
        aria-labelledby="batal-pesanan-judul"
        className="m-auto w-[min(420px,calc(100vw-32px))] rounded-lg border border-border bg-surface p-5 text-ink backdrop:bg-ink/40"
      >
        <h2 id="batal-pesanan-judul" className="font-display text-lg font-semibold">
          Batalkan pesanan ini?
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          Barangnya dilepas untuk pembeli lain. Pesanan yang dibatalkan tidak bisa dikembalikan.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => dialog.current?.close()} disabled={pending}>
            Tidak
          </Button>
          <Button onClick={cancel} disabled={pending}>
            Ya, batalkan
          </Button>
        </div>
      </dialog>
    </div>
  );
}
