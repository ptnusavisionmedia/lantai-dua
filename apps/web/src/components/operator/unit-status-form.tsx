'use client';

import { type DemoUnitStatus, UNIT_NOTE_MAX } from '@lantai-dua/shared/reservation';
import { type FormEvent, useState, useTransition } from 'react';
import { runUnitAction } from '@/app/operator/unit-actions';
import { Button } from '../button';
import { Notice } from '../notice';
import { TextField } from '../text-field';

const FAILED = 'Gagal menyimpan. Coba lagi sebentar.';
const CHOICES: { value: Exclude<DemoUnitStatus, 'retired'>; label: string }[] = [
  { value: 'available', label: 'Tersedia' },
  { value: 'in_use', label: 'Dipakai walk-in' },
  { value: 'servicing', label: 'Diservis' },
];

/** Tanggal dan jam WIB untuk kolom formulir. WIB tidak punya jam musim panas. */
function wibFields(iso: string): { date: string; time: string } {
  const local = new Date(Date.parse(iso) + 7 * 60 * 60 * 1000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

const INPUT =
  'min-h-11 rounded-md border border-border-input bg-surface px-3 text-base text-ink transition-colors duration-(--dur-fast)';

/**
 * Ubah status unit (desain 1C-3 §5.3). Diservis wajib disertai perkiraan selesai (tanggal dan jam
 * WIB). Database memeriksa semua aturan dan mengembalikan ringkasan reservasi yang terdampak.
 */
export function UnitStatusForm({
  code,
  status,
  serviceUntil,
  defaultUntilIso,
}: {
  code: string;
  status: DemoUnitStatus;
  serviceUntil: string | null;
  defaultUntilIso: string;
}) {
  const initial = wibFields(
    serviceUntil && Date.parse(serviceUntil) > Date.now() ? serviceUntil : defaultUntilIso,
  );
  const [choice, setChoice] = useState<DemoUnitStatus>(status === 'retired' ? 'available' : status);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [note, setNote] = useState('');
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; lines: string[] } | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setResult(null);
    startTransition(async () => {
      try {
        const r = await runUnitAction({
          code,
          status: choice,
          from: status,
          until: choice === 'servicing' ? `${date}T${time}:00+07:00` : undefined,
          note,
        });
        if (r.ok) {
          setResult({ ok: true, lines: r.summary });
          setNote('');
        } else {
          setResult({ ok: false, lines: [r.error] });
        }
      } catch {
        setResult({ ok: false, lines: [FAILED] });
      }
    });
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-[560px] space-y-5">
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink">Status</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          {CHOICES.map((c) => (
            <label
              key={c.value}
              className="inline-flex min-h-11 items-center gap-2 text-base text-ink"
            >
              <input
                type="radio"
                name="status"
                value={c.value}
                checked={choice === c.value}
                onChange={() => setChoice(c.value)}
                className="size-5 accent-[var(--color-primary)]"
              />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>

      {choice === 'servicing' && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-ink">Perkiraan selesai</legend>
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1.5 text-sm text-ink-muted">
              Tanggal
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={INPUT}
              />
            </label>
            <label className="grid gap-1.5 text-sm text-ink-muted">
              Jam
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={INPUT}
              />
            </label>
            <span className="pb-3 text-sm text-ink-muted">WIB</span>
          </div>
          <p className="text-[13px] text-ink-muted">
            Slot unit ini tertutup sampai jam tersebut. Reservasi yang kena dipindah ke unit lain
            kalau ada.
          </p>
        </fieldset>
      )}

      <TextField
        label="Catatan (opsional)"
        name="catatan"
        value={note}
        maxLength={UNIT_NOTE_MAX}
        onChange={(e) => setNote(e.target.value)}
        help="Hanya terbaca staf toko."
      />

      <Button type="submit" disabled={pending}>
        Simpan
      </Button>

      {result &&
        (result.ok ? (
          <div
            role="status"
            className="space-y-1 rounded-md bg-success-soft px-3 py-2.5 text-sm font-medium text-success"
          >
            {result.lines.map((l) => (
              <p key={l}>{l}</p>
            ))}
          </div>
        ) : (
          <Notice tone="error">{result.lines[0]}</Notice>
        ))}
    </form>
  );
}
