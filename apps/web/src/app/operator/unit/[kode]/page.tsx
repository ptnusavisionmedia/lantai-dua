import {
  type DemoUnitStatus,
  defaultServiceUntil,
  formatMoment,
  formatSession,
  formatShortMoment,
  lendWindow,
  openingOn,
  reservationStatusLabel,
  unitState,
  unitStateText,
  wibDate,
} from '@lantai-dua/shared/reservation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusLine } from '@/components/catalog/status-line';
import { UNIT_TONE } from '@/components/operator/unit-board';
import { UnitStatusForm } from '@/components/operator/unit-status-form';
import {
  getBoardUnit,
  getOpeningWeek,
  getUnitHistory,
  listTodayForOperator,
  listUnitReservations,
} from '@/lib/operator-data';
import { getStoreInfo } from '@/lib/reservation-data';

type Props = { params: Promise<{ kode: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const unit = await getBoardUnit((await params).kode);
  return { title: unit ? `Unit ${unit.code}` : 'Unit demo tidak ditemukan' };
}

const LINK = 'inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline';
const STATUS_TEXT: Record<DemoUnitStatus, string> = {
  available: 'Tersedia',
  in_use: 'Dipakai walk-in',
  servicing: 'Diservis',
  retired: 'Pensiun',
};

/** Halaman unit untuk operator (desain 1C-3 §5.3): ubah status, reservasi unit, dan riwayat. */
export default async function OperatorUnitPage({ params }: Props) {
  const unit = await getBoardUnit((await params).kode);
  if (!unit) notFound();
  const now = new Date();
  const today = wibDate(now);
  const [info, week, todayList, reservations, history] = await Promise.all([
    getStoreInfo(),
    getOpeningWeek(today),
    listTodayForOperator(today),
    listUnitReservations(unit.id),
    getUnitHistory(unit.code),
  ]);
  const state = unitState(
    unit,
    todayList,
    lendWindow(openingOn(week, today), info.sessionMinutes, now),
    now,
  );

  return (
    <article className="space-y-8">
      <div>
        <Link href="/operator" className={`${LINK} text-sm`}>
          ← Hari ini
        </Link>
        <h1 className="font-display mt-2 font-mono text-2xl font-bold">{unit.code}</h1>
        <p className="mt-1 [overflow-wrap:anywhere] text-ink">
          {unit.name} · {unit.areaName}
        </p>
        <div className="mt-2">
          {unit.status === 'retired' ? (
            <StatusLine tone="none" text="Pensiun" />
          ) : (
            <StatusLine tone={UNIT_TONE[state.kind]} text={unitStateText(state, now)} />
          )}
        </div>
      </div>

      {unit.status === 'retired' ? (
        <p className="text-ink-muted">Unit ini sudah pensiun.</p>
      ) : (
        <section aria-labelledby="ubah-status" className="space-y-4">
          <h2 id="ubah-status" className="font-display text-lg font-semibold">
            Ubah status
          </h2>
          <UnitStatusForm
            code={unit.code}
            status={unit.status}
            serviceUntil={unit.serviceUntil}
            defaultUntilIso={defaultServiceUntil(week, now).toISOString()}
          />
        </section>
      )}

      <section aria-labelledby="reservasi-unit" className="space-y-3">
        <h2 id="reservasi-unit" className="font-display text-lg font-semibold">
          Reservasi unit ini
        </h2>
        {reservations.length === 0 ? (
          <p className="text-ink-muted">Belum ada reservasi aktif untuk unit ini.</p>
        ) : (
          <ul className="grid gap-2">
            {reservations.map((r) => {
              const label = reservationStatusLabel(r.status, r.endsAt, now);
              const lostHere = r.items.some((i) => i.lost?.unitCode === unit.code);
              return (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border bg-surface px-3 py-2"
                >
                  <span className="text-ink">{formatSession(r.startsAt, r.endsAt)}</span>
                  <Link
                    href={`/operator/reservasi/${r.code}`}
                    className={`${LINK} font-mono text-sm`}
                  >
                    {r.code}
                  </Link>
                  <StatusLine tone={label.tone} text={label.text} />
                  {lostHere && (
                    <span className="text-sm font-medium text-warning">belum dapat unit</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="riwayat" className="space-y-3">
        <h2 id="riwayat" className="font-display text-lg font-semibold">
          Riwayat
        </h2>
        {history.length === 0 ? (
          <p className="text-ink-muted">Belum ada riwayat.</p>
        ) : (
          <ul className="grid gap-2 text-sm">
            {history.map((e) => (
              <li
                key={`${e.createdAt}-${e.newStatus}`}
                className="rounded-md border border-border bg-surface px-3 py-2 [overflow-wrap:anywhere]"
              >
                <p className="text-ink-muted">{formatMoment(e.createdAt)}</p>
                <p className="text-ink">
                  {e.oldStatus === e.newStatus
                    ? STATUS_TEXT[e.newStatus]
                    : `${STATUS_TEXT[e.oldStatus]} → ${STATUS_TEXT[e.newStatus]}`}
                  {e.newStatus === 'servicing' &&
                    e.serviceUntil &&
                    ` sampai ${formatShortMoment(e.serviceUntil, now)}`}
                  {e.newStatus === 'servicing' && !e.serviceUntil && ' tanpa perkiraan'}
                  {' · '}
                  {e.actorName ?? 'Sistem'}
                </p>
                {e.note && <p className="text-ink">“{e.note}”</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
