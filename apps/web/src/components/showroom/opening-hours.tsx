import { hoursTable, type OpeningWeek, upcomingClosures } from '@lantai-dua/shared/reservation';

/** Libur khusus yang tampil: 30 hari ke depan (desain 1C-4 §5.8). */
const CLOSURE_DAYS = 30;

/** Jam buka seminggu (WIB), dengan baris hari ini ditebalkan, lalu libur khusus. */
export function OpeningHours({ week, today }: { week: OpeningWeek; today: string }) {
  const closures = upcomingClosures(week, today, CLOSURE_DAYS);
  return (
    <section aria-labelledby="jam-buka" className="space-y-4">
      <h2 id="jam-buka" className="font-display text-2xl font-bold tracking-[-0.01em]">
        Jam buka (WIB)
      </h2>
      <table className="w-full max-w-[420px] text-left">
        <tbody>
          {hoursTable(week, today).map((r) => (
            <tr
              key={r.label}
              className={`border-t border-border ${r.today ? 'font-semibold text-ink' : 'text-ink-muted'}`}
            >
              <th scope="row" className="py-2 pr-4 font-[inherit]">
                <span>{r.label}</span>
                {r.today && <span className="ml-1">(hari ini)</span>}
              </th>
              <td className="py-2 tabular-nums">{r.hours}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {closures.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold text-ink">Libur khusus</h3>
          <ul className="space-y-1 text-ink-muted">
            {closures.map((c) => (
              <li key={c.date}>{c.text}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
