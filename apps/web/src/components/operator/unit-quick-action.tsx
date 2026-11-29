'use client';

import type { DemoUnitStatus } from '@lantai-dua/shared/reservation';
import { useState, useTransition } from 'react';
import { runUnitAction } from '@/app/operator/unit-actions';
import { Button, type ButtonVariant } from '../button';
import { Notice } from '../notice';

export type QuickAction = {
  to: DemoUnitStatus;
  from: DemoUnitStatus;
  label: string;
  variant: ButtonVariant;
};

const FAILED = 'Gagal menyimpan. Coba lagi sebentar.';

/**
 * Tombol cepat di papan unit (desain 1C-3 §5.2). Komponen tetap terpasang walaupun tombolnya hilang
 * setelah data dimuat ulang, supaya pesan penolakan dari database tetap terbaca.
 */
export function UnitQuickAction({ code, action }: { code: string; action: QuickAction | null }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const click = (a: QuickAction) => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await runUnitAction({ code, status: a.to, from: a.from });
        setError(result.ok ? null : result.error);
      } catch {
        setError(FAILED);
      }
    });
  };

  if (!action && !error) return null;
  return (
    <div className="space-y-2">
      {action && (
        <Button variant={action.variant} onClick={() => click(action)} disabled={pending}>
          {action.label}
        </Button>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
