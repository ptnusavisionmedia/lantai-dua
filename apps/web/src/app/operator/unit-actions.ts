'use server';

import {
  type DemoUnitStatus,
  fromUnitChangeRow,
  unitChangeSummary,
  unitErrorText,
  unitSavedText,
} from '@lantai-dua/shared/reservation';
import { refresh } from 'next/cache';
import { createServerSupabase } from '@/lib/supabase/server';

export type UnitActionResult = { ok: true; summary: string[] } | { ok: false; error: string };
export type RetryResult = { ok: true; found: number } | { ok: false; error: string };

const UNIT_CODE = /^DM-[A-Z]-[0-9]{3}$/;
const SETTABLE: readonly string[] = ['available', 'in_use', 'servicing'];

/**
 * Mengubah status unit lewat `staff_set_unit_status` (desain 1C-3 §5.2, §5.3). Semua aturan, termasuk
 * pemindahan reservasi terdampak, dijalankan database. `from` adalah status yang terlihat di layar:
 * kalau status di database sudah berbeda, perubahan ditolak (rencana 1C-3 P13).
 */
export async function runUnitAction(input: {
  code: string;
  status: DemoUnitStatus;
  from: DemoUnitStatus;
  until?: string;
  note?: string;
}): Promise<UnitActionResult> {
  if (typeof input?.code !== 'string' || !UNIT_CODE.test(input.code)) {
    return { ok: false, error: unitErrorText('not_found') };
  }
  if (!SETTABLE.includes(input.status) || !SETTABLE.includes(input.from)) {
    return { ok: false, error: unitErrorText('invalid_transition') };
  }
  const until = typeof input.until === 'string' && input.until !== '' ? input.until : null;
  if (until !== null && Number.isNaN(Date.parse(until))) {
    return { ok: false, error: unitErrorText('until_required') };
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('staff_set_unit_status', {
    p_code: input.code,
    p_status: input.status,
    p_until: input.status === 'servicing' ? (until ?? undefined) : undefined,
    p_note: typeof input.note === 'string' ? input.note : undefined,
    p_from: input.from,
  });
  refresh();
  if (error) return { ok: false, error: unitErrorText(error.message) };
  const changes = (data ?? []).map(fromUnitChangeRow);
  return {
    ok: true,
    summary: [
      unitSavedText(
        input.code,
        input.status,
        input.status === 'servicing' ? until : null,
        new Date(),
      ),
      ...unitChangeSummary(changes),
    ],
  };
}

/** Cari unit lagi untuk item yang belum dapat unit (desain 1C-3 §5.4). */
export async function retryLostUnits(code: string): Promise<RetryResult> {
  if (typeof code !== 'string') return { ok: false, error: unitErrorText('not_found') };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc('staff_retry_lost_units', { p_code: code });
  refresh();
  if (error) {
    return {
      ok: false,
      error:
        error.message === 'not_found'
          ? 'Kode reservasi tidak ditemukan.'
          : unitErrorText(error.message),
    };
  }
  return { ok: true, found: data ?? 0 };
}
