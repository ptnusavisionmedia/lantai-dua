// Ilustrasi garis lantai dua, 16 : 9, bergaya ProductIllustration (design-system/lantai-dua):
// garis `ink` di atas `surface`, bagian utama `primary`, detail `ink-subtle`, penanda tembaga.
// Dipakai sampai pemilik mengunggah foto area demo sendiri (desain 1C-4 §5.7, kebijakan foto 1A).

const INK = 'fill-surface stroke-ink [stroke-width:1.6] [stroke-linejoin:round]';
const PRI = 'fill-primary-soft stroke-primary [stroke-width:1.8] [stroke-linejoin:round]';
const SOFT = 'fill-none stroke-ink-subtle [stroke-width:1.4] [stroke-linecap:round]';
const KEY = 'fill-surface stroke-border-input [stroke-width:0.8]';
const ACC =
  'fill-none stroke-accent [stroke-width:1.8] [stroke-linecap:round] [stroke-linejoin:round]';

export const FLOOR_ALT =
  'Ilustrasi lantai dua LANTAI DUA: meja demo dengan mouse, keyboard, dan headset';

export function FloorIllustration({ className = '' }: { className?: string }) {
  const keys = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 10; c += 1) {
      keys.push(
        <rect
          key={`${r}-${c}`}
          x={150 + c * 7.4}
          y={93 + r * 7.4}
          width={6}
          height={6}
          rx={1}
          className={KEY}
        />,
      );
    }
  }
  return (
    <svg
      viewBox="0 0 320 180"
      role="img"
      aria-label={FLOOR_ALT}
      className={`aspect-video w-full rounded-lg border border-border bg-surface-sunken ${className}`}
    >
      {/* Lantai dan tangga naik dari lantai satu, di kiri. */}
      <path className={SOFT} d="M16,150 L304,150" />
      <path className={INK} d="M24,150 L24,132 L40,132 L40,116 L56,116 L56,100 L72,100 L72,150 Z" />
      <path className={ACC} d="M34,84 L58,60 M44,60 L58,60 L58,74" />
      {/* Meja demo di kanan tangga. */}
      <rect x="110" y="112" width="180" height="10" rx="2" className={INK} />
      <path className={SOFT} d="M122,122 L122,150 M278,122 L278,150" />
      {/* Keyboard, mouse, dan headset di atas meja. */}
      <rect x="145" y="88" width="82" height="28" rx="4" className={INK} />
      <g>{keys}</g>
      <path
        className={PRI}
        d="M248,92 C256,92 260,98 260,106 C260,114 256,116 248,116 C240,116 236,114 236,106 C236,98 240,92 248,92 Z"
      />
      <path className={SOFT} d="M248,93 L248,103" />
      <path className={INK} d="M118,108 C118,84 136,76 128,76 M118,108 L118,98" />
      <path className={PRI} d="M112,96 C112,80 122,72 132,72 C142,72 152,80 152,96" />
      <rect x="106" y="94" width="10" height="16" rx="4" className={PRI} />
      <rect x="148" y="94" width="10" height="16" rx="4" className={PRI} />
    </svg>
  );
}
