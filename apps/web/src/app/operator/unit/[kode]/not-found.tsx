import Link from 'next/link';

/** Kode unit yang tidak ada (desain 1C-3 §5.3). */
export default function OperatorUnitNotFound() {
  return (
    <div className="space-y-4">
      <Link
        href="/operator#unit"
        className="inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline"
      >
        ← Papan unit
      </Link>
      <h1 className="font-display text-2xl font-bold">Unit demo tidak ditemukan</h1>
      <p className="text-ink-muted">Periksa lagi kode unitnya, misalnya DM-M-001.</p>
    </div>
  );
}
