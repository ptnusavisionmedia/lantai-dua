import type { Tone } from '@lantai-dua/shared/catalog';
import {
  type BoardUnit,
  type LendWindow,
  type OperatorReservation,
  seatsBooked,
  type UnitState,
  unitState,
  unitStateText,
} from '@lantai-dua/shared/reservation';
import Link from 'next/link';
import { StatusLine } from '../catalog/status-line';
import { type QuickAction, UnitQuickAction } from './unit-quick-action';

const LINK = 'inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline';

export const UNIT_TONE: Record<UnitState['kind'], Tone> = {
  lendable: 'ok',
  available: 'ok',
  booked: 'none',
  walk_in: 'demo',
  in_session: 'demo',
  session_overdue: 'warn',
  servicing: 'warn',
  servicing_lapsed: 'bad',
  servicing_open: 'bad',
};

/** Tombol cepat yang berlaku untuk keadaan itu (desain 1C-3 §5.2). */
export function quickActionFor(state: UnitState): QuickAction | null {
  switch (state.kind) {
    case 'lendable':
      return { to: 'in_use', from: 'available', label: 'Pinjamkan', variant: 'demo' };
    case 'walk_in':
      return { to: 'available', from: 'in_use', label: 'Selesai dipakai', variant: 'secondary' };
    case 'servicing_lapsed':
    case 'servicing_open':
      return { to: 'available', from: 'servicing', label: 'Tandai tersedia', variant: 'secondary' };
    default:
      return null;
  }
}

export const needsServiceCheck = (s: UnitState) =>
  s.kind === 'servicing_lapsed' || s.kind === 'servicing_open';

/** Satu unit: kode, nama, keadaan, tombol cepat, dan tautan Perpanjang kalau servisnya perlu dicek. */
export function UnitLine({ unit, state, now }: { unit: BoardUnit; state: UnitState; now: Date }) {
  return (
    <li className="grid gap-2 border-t border-border py-3 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0 space-y-1">
        <p className="flex flex-wrap items-center gap-x-2">
          <Link
            href={`/operator/unit/${unit.code}`}
            className={`${LINK} font-mono text-[15px] font-semibold`}
          >
            {unit.code}
          </Link>
          <span className="[overflow-wrap:anywhere] text-ink">{unit.name}</span>
        </p>
        <StatusLine tone={UNIT_TONE[state.kind]} text={unitStateText(state, now)} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <UnitQuickAction code={unit.code} action={quickActionFor(state)} />
        {needsServiceCheck(state) && (
          <Link href={`/operator/unit/${unit.code}`} className={`${LINK} text-sm`}>
            Perpanjang
          </Link>
        )}
      </div>
    </li>
  );
}

/** Papan status unit demo di Hari ini, per area (desain 1C-3 §5.2). */
export function UnitBoard({
  units,
  today,
  window,
  nowIso,
}: {
  units: BoardUnit[];
  today: OperatorReservation[];
  window: LendWindow | null;
  nowIso: string;
}) {
  const now = new Date(nowIso);
  const areas = [...new Map(units.map((u) => [u.areaId, u])).values()];

  return (
    <section id="unit" aria-labelledby="unit-judul" className="scroll-mt-4 space-y-4">
      <h2 id="unit-judul" className="font-display text-lg font-semibold">
        Unit demo
      </h2>
      {units.length === 0 ? (
        <p className="rounded-lg border border-border bg-surface p-5 text-ink-muted">
          Belum ada unit demo.
        </p>
      ) : (
        areas.map((area) => {
          const seats = seatsBooked(area.areaId, today, window);
          return (
            <section
              key={area.areaId}
              aria-labelledby={`area-${area.areaId}`}
              className="rounded-lg border border-border bg-surface px-4 py-2"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
                <h3 id={`area-${area.areaId}`} className="font-semibold text-ink">
                  {area.areaName}
                </h3>
                {area.areaReservable && window && (
                  <p className="text-sm text-ink-muted">
                    Meja dipesan: sekarang {seats.now} dari {area.areaCapacity}
                    {window.next && ` · berikutnya ${seats.next} dari ${area.areaCapacity}`}
                  </p>
                )}
              </div>
              <ul>
                {units
                  .filter((u) => u.areaId === area.areaId)
                  .map((u) => (
                    <UnitLine
                      key={u.code}
                      unit={u}
                      state={unitState(u, today, window, now)}
                      now={now}
                    />
                  ))}
              </ul>
            </section>
          );
        })
      )}
    </section>
  );
}
