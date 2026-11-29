import {
  type BoardUnit,
  formatShortDay,
  lostWhatsappText,
  type OperatorReservation,
  slotTime,
  type UnitState,
} from '@lantai-dua/shared/reservation';
import { formatWhatsapp, whatsappLink } from '@lantai-dua/shared/whatsapp';
import Link from 'next/link';
import { RetryLost } from './retry-lost';
import { UnitLine } from './unit-board';

const LINK = 'inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline';

/** Satu reservasi yang belum dapat unit, dengan WhatsApp siap kirim untuk sesi yang belum mulai. */
function LostReservation({
  r,
  now,
  siteUrl,
}: {
  r: OperatorReservation;
  now: Date;
  siteUrl: string;
}) {
  const started = Date.parse(r.startsAt) <= now.getTime();
  const lost = r.items.filter((i) => i.lost !== null);
  const first = lost[0];
  const message =
    !started && first
      ? lostWhatsappText({
          customerName: r.customerName,
          itemName: first.name,
          code: r.code,
          startsAt: r.startsAt,
          url: `${siteUrl}/akun/reservasi/${r.code}`,
        })
      : null;
  const wa = r.whatsapp
    ? `${whatsappLink(r.whatsapp)}${message ? `?text=${encodeURIComponent(message)}` : ''}`
    : null;

  return (
    <li className="space-y-2 border-t border-border py-3 first:border-t-0">
      <p className="flex flex-wrap items-center gap-x-2">
        <span className="font-mono text-[15px] font-semibold text-ink">
          {formatShortDay(r.startsAt)} · {slotTime(r.startsAt)}
        </span>
        {started && (
          <span className="rounded-sm bg-warning-soft px-2 text-[13px] leading-6 font-medium text-warning">
            Sedang berjalan
          </span>
        )}
        <span className="font-mono text-sm text-ink-muted">{r.code}</span>
      </p>
      <p className="flex flex-wrap items-center gap-x-2 text-ink">
        <span className="font-semibold">{r.customerName}</span>
        <span aria-hidden="true" className="text-ink-muted">
          ·
        </span>
        {r.whatsapp && wa ? (
          <a href={wa} target="_blank" rel="noreferrer" className={LINK}>
            {formatWhatsapp(r.whatsapp)}
          </a>
        ) : (
          <span className="text-ink-muted">Belum ada nomor WhatsApp</span>
        )}
      </p>
      <ul className="grid gap-0.5 text-[15px] text-ink">
        {lost.map((i) => (
          <li key={i.name} className="[overflow-wrap:anywhere]">
            {i.name} · belum dapat unit ({i.lost?.unitCode} diservis)
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <RetryLost code={r.code} />
        <Link href={`/operator/reservasi/${r.code}`} className={LINK}>
          Detail <span className="sr-only">reservasi {r.code}</span>
        </Link>
      </div>
    </li>
  );
}

/** Perlu perhatian di Hari ini (desain 1C-3 §5.6). Hanya tampil kalau ada isinya. */
export function AttentionList({
  lost,
  serviceCheck,
  nowIso,
  siteUrl,
}: {
  lost: OperatorReservation[];
  serviceCheck: { unit: BoardUnit; state: UnitState }[];
  nowIso: string;
  siteUrl: string;
}) {
  if (lost.length === 0 && serviceCheck.length === 0) return null;
  const now = new Date(nowIso);
  return (
    <section aria-labelledby="perhatian" className="space-y-4">
      <h2 id="perhatian" className="font-display text-lg font-semibold text-warning">
        <span aria-hidden="true">⚠ </span>Perlu perhatian
      </h2>
      {lost.length > 0 && (
        <section
          aria-labelledby="perhatian-unit"
          className="rounded-lg border border-border bg-surface px-4 py-2"
        >
          <h3 id="perhatian-unit" className="py-2 font-semibold text-ink">
            Reservasi belum dapat unit ({lost.length})
          </h3>
          <ul>
            {lost.map((r) => (
              <LostReservation key={r.id} r={r} now={now} siteUrl={siteUrl} />
            ))}
          </ul>
        </section>
      )}
      {serviceCheck.length > 0 && (
        <section
          aria-labelledby="perhatian-servis"
          className="rounded-lg border border-border bg-surface px-4 py-2"
        >
          <h3 id="perhatian-servis" className="py-2 font-semibold text-ink">
            Servis perlu dicek ({serviceCheck.length})
          </h3>
          <ul>
            {serviceCheck.map(({ unit, state }) => (
              <UnitLine key={unit.code} unit={unit} state={state} now={now} />
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
