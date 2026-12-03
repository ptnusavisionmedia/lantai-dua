'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { addToCartAction } from '@/app/(public)/keranjang/actions';
import { Notice } from '../notice';

/**
 * Memproses `/keranjang?tambah=<sku>` satu kali setelah halaman terpasang, lalu membersihkan URL
 * (desain 1D-1 §5.1). Server tidak pernah menambah barang saat merender, jadi prefetch tautan tidak
 * mengubah keranjang. Ref menjaga supaya efek yang dijalankan dua kali (Strict Mode) tidak menambah
 * dua kali.
 */
export function AddFromUrl({ sku }: { sku: string | null }) {
  const router = useRouter();
  const handled = useRef<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!sku) {
      handled.current = null;
      return;
    }
    if (handled.current === sku) return;
    handled.current = sku;
    // URL dibersihkan sebelum menambah, supaya memuat ulang di tengah jalan tidak menambah lagi.
    window.history.replaceState(null, '', '/keranjang');
    void (async () => {
      try {
        const added = await addToCartAction(sku);
        setResult(
          added.ok
            ? { ok: true, text: 'Barang masuk keranjang.' }
            : { ok: false, text: added.error },
        );
      } catch {
        setResult({ ok: false, text: 'Gagal menyimpan. Coba lagi sebentar.' });
      }
      router.replace('/keranjang');
    })();
  }, [sku, router]);

  return result ? <Notice tone={result.ok ? 'success' : 'error'}>{result.text}</Notice> : null;
}
