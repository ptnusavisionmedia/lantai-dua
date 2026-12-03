import { type OrderView, orderTimeline } from '@lantai-dua/shared/order';
import { formatMoment } from '@lantai-dua/shared/reservation';
import { CircleCheck, CircleMinus } from '../icons';

/** Linimasa status pesanan dengan waktu tiap langkah (desain 1D-1 §5.4). */
export function OrderTimeline({ order }: { order: OrderView }) {
  return (
    <ol className="space-y-3">
      {orderTimeline(order).map((step) => {
        const Icon = step.done ? CircleCheck : CircleMinus;
        return (
          <li key={step.label} className="flex items-start gap-3">
            <Icon
              width={18}
              height={18}
              className={`mt-1 shrink-0 ${step.done ? 'text-primary' : 'text-ink-subtle'}`}
            />
            <span>
              <span className={`block ${step.done ? 'font-medium text-ink' : 'text-ink-muted'}`}>
                {step.label}
                {!step.done && <span className="sr-only"> (belum)</span>}
              </span>
              {step.at && <span className="text-sm text-ink-muted">{formatMoment(step.at)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
