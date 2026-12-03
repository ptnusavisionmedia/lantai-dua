'use client';

import { PICKUP_NAME_MAX, PICKUP_NOTE_MAX } from '@lantai-dua/shared/order';
import { normalizeWhatsapp, WHATSAPP_INVALID } from '@lantai-dua/shared/whatsapp';
import Link from 'next/link';
import { unstable_rethrow, useRouter } from 'next/navigation';
import { type FormEvent, useState, useTransition } from 'react';
import { checkoutAction } from '@/app/(public)/checkout/actions';
import { Button } from '../button';
import { Notice } from '../notice';
import { TextField } from '../text-field';

type Errors = { name?: string; own?: string; pickup?: string };

/**
 * Data pengambil (desain 1D-1 §5.3). Nomor WhatsApp profil hanya ditanyakan kalau belum ada (A4).
 * Nomor pengambil mengikuti nomor itu sampai pelanggan mengisinya sendiri.
 */
export function CheckoutForm({
  defaultName,
  profileWhatsapp,
  total,
}: {
  defaultName: string;
  /** Nomor profil siap tampil, atau null kalau profil belum punya. */
  profileWhatsapp: string | null;
  total: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState(defaultName.slice(0, PICKUP_NAME_MAX));
  const [own, setOwn] = useState('');
  const [pickup, setPickup] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  // Jawaban server hilang di jalan: pesanannya bisa saja sudah dibuat.
  const [lost, setLost] = useState(false);
  const needsOwn = profileWhatsapp === null;
  const pickupValue = pickup ?? profileWhatsapp ?? own;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found: Errors = {
      name: name.trim() === '' ? 'Isi nama pengambil.' : undefined,
      own: needsOwn && !normalizeWhatsapp(own) ? WHATSAPP_INVALID : undefined,
      pickup: normalizeWhatsapp(pickupValue) ? undefined : WHATSAPP_INVALID,
    };
    setErrors(found);
    setError(null);
    setLost(false);
    if (found.name || found.own || found.pickup) return;
    start(async () => {
      try {
        const result = await checkoutAction({
          pickupName: name,
          pickupWhatsapp: pickupValue,
          note,
          expectedTotal: total,
          ...(needsOwn ? { profileWhatsapp: own } : {}),
        });
        if (result.backToCart) {
          router.push(`/keranjang?pesan=${result.code}`);
          return;
        }
        setError(result.error);
        // Total terbaru ditampilkan dulu sebelum pelanggan memesan lagi.
        if (result.code === 'price_changed') router.refresh();
      } catch (thrown) {
        // Pesanan berhasil: server mengarahkan ke halaman detailnya.
        unstable_rethrow(thrown);
        setLost(true);
      }
    });
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label="Data pengambil"
      className="grid gap-5 rounded-lg border border-border bg-surface p-5"
    >
      {error && <Notice tone="error">{error}</Notice>}
      {lost && (
        <Notice tone="error">
          Jawaban dari toko tidak sampai. Pesanan lu mungkin sudah masuk, jadi cek{' '}
          <Link href="/akun/pesanan" className="underline underline-offset-4">
            Pesanan saya
          </Link>{' '}
          dulu sebelum memesan lagi.
        </Notice>
      )}
      {needsOwn && (
        <TextField
          label="Nomor WhatsApp lu"
          name="whatsapp-profil"
          type="tel"
          autoComplete="tel"
          value={own}
          onChange={(e) => setOwn(e.target.value)}
          help="Disimpan ke profil, supaya toko bisa menghubungi lu."
          error={errors.own}
        />
      )}
      <TextField
        label="Nama pengambil"
        name="nama-pengambil"
        autoComplete="name"
        maxLength={PICKUP_NAME_MAX}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors.name}
      />
      <TextField
        label="Nomor WhatsApp pengambil"
        name="whatsapp-pengambil"
        type="tel"
        value={pickupValue}
        onChange={(e) => setPickup(e.target.value)}
        error={errors.pickup}
      />
      <div className="grid gap-1.5">
        <label htmlFor="catatan-pesanan" className="text-sm font-semibold text-ink">
          Catatan (opsional)
        </label>
        <textarea
          id="catatan-pesanan"
          rows={3}
          maxLength={PICKUP_NOTE_MAX}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="rounded-md border border-border-input bg-surface px-3 py-2 text-base text-ink"
        />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? 'Memproses…' : 'Buat pesanan'}
      </Button>
    </form>
  );
}
