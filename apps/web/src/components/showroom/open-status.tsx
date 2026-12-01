import { type OpenState, openStateText, openStateTone } from '@lantai-dua/shared/reservation';
import { StatusLine } from '../catalog/status-line';

/** Status buka toko: "Buka sekarang · tutup 20.00" atau "Tutup · buka lagi …" (desain 1C-4 §5.2). */
export function OpenStatus({ state, now }: { state: OpenState; now: Date }) {
  return <StatusLine tone={openStateTone(state)} text={openStateText(state, now)} />;
}
