'use client';

import { type LostInfo, lostNoticeText } from '@lantai-dua/shared/reservation';
import { useRouter } from 'next/navigation';
import { type ReactNode, useId, useRef, useState, useTransition } from 'react';
import { keepWithoutLostAction, rescheduleReservationAction } from '@/app/akun/reservasi/actions';
import { Button } from '../button';
import { Notice } from '../notice';

const FAILED = 'Gagal menyimpan. Coba lagi sebentar.';

/** Tombol dengan dialog konfirmasi, sama seperti tombol batal 1C-1. */
function ConfirmAction({
  label,
  title,
  body,
  confirm,
  busy,
  onConfirm,
}: {
  label: string;
  title: string;
  body: string;
  confirm: string;
  busy: boolean;
  onConfirm: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  return (
    <>
      <Button variant="secondary" onClick={() => dialog.current?.showModal()}>
        {label}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={id}
        className="m-auto w-[min(420px,calc(100vw-32px))] rounded-lg border border-border bg-surface p-5 text-ink backdrop:bg-ink/40"
      >
        <h2 id={id} className="font-display text-lg font-semibold">
          {title}
        </h2>
        <p className="mt-2 text-sm text-ink-muted">{body}</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => dialog.current?.close()} disabled={busy}>
            Tidak
          </Button>
          <Button
            onClick={async () => {
              await onConfirm();
              dialog.current?.close();
            }}
            disabled={busy}
          >
            {confirm}
          </Button>
        </div>
      </dialog>
    </>
  );
}

/**
 * Pemberitahuan unit yang diservis di halaman reservasi pelanggan (R6, desain 1C-3 §5.7).
 * Selalu dipasang di halaman (kosong kalau tidak ada yang hilang), supaya pesan galat tetap
 * terbaca setelah data dimuat ulang, misalnya saat unitnya ternyata sudah kembali.
 */
export function LostUnitNotice({
  code,
  lost,
  started,
  canKeep,
  nowIso,
  cancel,
}: {
  code: string;
  lost: { name: string; lost: LostInfo }[];
  started: boolean;
  canKeep: boolean;
  nowIso: string;
  /** Tombol Batalkan reservasi yang sudah ada (1C-1). */
  cancel: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const now = new Date(nowIso);

  const run = (action: () => Promise<{ ok: boolean; error?: string; href?: string }>) =>
    new Promise<void>((resolve) => {
      setError(null);
      startTransition(async () => {
        try {
          const r = await action();
          if (r.ok && r.href) router.push(r.href);
          else {
            if (!r.ok) setError(r.error ?? FAILED);
            router.refresh();
          }
        } catch {
          setError(FAILED);
        }
        resolve();
      });
    });

  if (lost.length === 0) return error ? <Notice tone="error">{error}</Notice> : null;

  return (
    <section
      aria-labelledby="unit-diservis"
      className="space-y-3 rounded-lg border border-warning/40 bg-warning-soft p-4 text-ink"
    >
      <h2 id="unit-diservis" className="sr-only">
        Unit demo diservis
      </h2>
      {lost.map((i) => (
        <p key={i.name} className="flex gap-2 font-medium">
          <span aria-hidden="true" className="text-warning">
            ⚠
          </span>
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {lostNoticeText(i.name, i.lost, now)}
          </span>
        </p>
      ))}
      {started ? (
        <p className="text-sm">Staf toko akan membantu di lokasi.</p>
      ) : (
        <div className="flex flex-wrap items-start gap-2">
          <ConfirmAction
            label="Ganti jadwal"
            title="Ganti jadwal reservasi ini?"
            body="Reservasi ini dibatalkan, lalu formulir reservasi baru terbuka dengan unit demo yang sama."
            confirm="Ya, ganti jadwal"
            busy={pending}
            onConfirm={() => run(() => rescheduleReservationAction(code))}
          />
          {canKeep && (
            <ConfirmAction
              label="Tetap datang tanpa unit ini"
              title="Tetap datang tanpa unit ini?"
              body="Unit yang diservis dilepas dari reservasi. Unit lain tetap disiapkan."
              confirm="Ya, tetap datang"
              busy={pending}
              onConfirm={() => run(() => keepWithoutLostAction(code))}
            />
          )}
          {cancel}
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </section>
  );
}
