import Link from 'next/link';

/** Kode yang tidak ada dan kode akun lain menampilkan halaman yang sama (desain 1D-1 §5.4). */
export default function PesananNotFound() {
  return (
    <div className="space-y-4">
      <Link
        href="/akun/pesanan"
        className="inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline"
      >
        ← Pesanan saya
      </Link>
      <h1 className="font-display text-2xl font-bold">Pesanan tidak ditemukan</h1>
      <p className="text-ink-muted">Periksa lagi kode pesanannya, atau buka dari Pesanan saya.</p>
    </div>
  );
}
