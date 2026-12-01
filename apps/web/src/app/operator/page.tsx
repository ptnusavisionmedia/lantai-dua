import {
  formatDay,
  groupByHour,
  lendWindow,
  nextBoardChangeAt,
  openingOn,
  slotTime,
  statusCounts,
  unitState,
  wibDate,
} from '@lantai-dua/shared/reservation';
import type { Metadata } from 'next';
import { DashboardTitle } from '@/components/dashboard-shell';
import { AttentionList } from '@/components/operator/attention-list';
import { CodeScanner } from '@/components/operator/code-scanner';
import { CodeSearch } from '@/components/operator/code-search';
import { LiveRefresh } from '@/components/operator/live-refresh';
import { ReservationRow } from '@/components/operator/reservation-row';
import { needsServiceCheck, UnitBoard } from '@/components/operator/unit-board';
import { publicEnv } from '@/lib/env';
import {
  getOpeningToday,
  getOpeningWeek,
  listBoardUnits,
  listLostReservations,
  listTodayForOperator,
  listUnrecorded,
} from '@/lib/operator-data';
import { getStoreInfo } from '@/lib/reservation-data';

export const metadata: Metadata = { title: 'Hari ini' };

/**
 * Hari ini untuk operator: Perlu perhatian dan papan unit (desain 1C-3 §5.2, §5.6), koreksi,
 * ringkasan, dan linimasa per jam (desain 1C-2 §5.1).
 */
export default async function OperatorPage() {
  const now = new Date();
  const nowIso = now.toISOString();
  const today = wibDate(now);
  const [info, hours, list, unrecorded, units, lost, week] = await Promise.all([
    getStoreInfo(),
    getOpeningToday(today),
    listTodayForOperator(today),
    listUnrecorded(today),
    listBoardUnits(),
    listLostReservations(),
    getOpeningWeek(today),
  ]);
  const window = lendWindow(openingOn(week, today), info.sessionMinutes, now);
  const serviceCheck = units
    .map((unit) => ({ unit, state: unitState(unit, list, window, now) }))
    .filter(({ state }) => needsServiceCheck(state));
  const counts = statusCounts(list);
  const groups = groupByHour(list);
  const currentHour = `${slotTime(nowIso).slice(0, 2)}.00`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <DashboardTitle>Hari ini</DashboardTitle>
          <p className="text-ink-muted">
            {formatDay(nowIso)} ·{' '}
            {hours ? `buka ${hours.opens}–${hours.closes}` : 'Toko tutup hari ini'}
          </p>
          <a
            href="#unit"
            className="inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline"
          >
            Papan unit
          </a>
        </div>
        <LiveRefresh
          today={today}
          renderedAt={nowIso}
          nextChangeAt={
            nextBoardChangeAt(
              units,
              list,
              openingOn(week, today),
              info.sessionMinutes,
              now,
            )?.toISOString() ?? null
          }
        />
      </div>

      <CodeSearch>
        <CodeScanner />
      </CodeSearch>

      <AttentionList
        lost={lost}
        serviceCheck={serviceCheck}
        nowIso={nowIso}
        siteUrl={publicEnv().siteUrl}
      />

      {unrecorded.length > 0 && (
        <section aria-labelledby="koreksi" className="space-y-3">
          <div>
            <h2 id="koreksi" className="font-display text-lg font-semibold text-warning">
              Perlu dikoreksi ({unrecorded.length})
            </h2>
            <p className="text-sm text-ink-muted">
              Reservasi yang belum dicatat. Pilih Datang atau Tidak datang.
            </p>
          </div>
          <div className="grid gap-3">
            {unrecorded.map((r) => (
              <ReservationRow
                key={r.id}
                r={r}
                settings={info}
                nowIso={nowIso}
                variant="correction"
              />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="linimasa" className="space-y-4">
        <div>
          <h2 id="linimasa" className="font-display text-lg font-semibold">
            Linimasa
          </h2>
          <p className="text-sm text-ink-muted">
            {list.length} reservasi · {counts.checked_in} check-in · {counts.completed} selesai ·{' '}
            {counts.no_show} tidak datang
          </p>
        </div>
        {groups.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-5 text-ink-muted">
            Belum ada reservasi hari ini.
          </p>
        ) : (
          groups.map((g) => (
            <section key={g.hour} aria-labelledby={`jam-${g.hour}`} className="space-y-3">
              <h3
                id={`jam-${g.hour}`}
                className="flex items-center gap-2 font-mono text-base font-semibold"
              >
                {g.hour}
                {g.hour === currentHour && (
                  <span className="rounded-sm bg-accent-soft px-2 font-sans text-[13px] leading-6 font-medium text-accent-ink">
                    Sekarang
                  </span>
                )}
              </h3>
              <div className="grid gap-3">
                {g.items.map((r) => (
                  <ReservationRow
                    key={r.id}
                    r={r}
                    settings={info}
                    nowIso={nowIso}
                    variant="timeline"
                  />
                ))}
              </div>
            </section>
          ))
        )}
      </section>

      <UnitBoard units={units} today={list} window={window} nowIso={nowIso} />
    </div>
  );
}
