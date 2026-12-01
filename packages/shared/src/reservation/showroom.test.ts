import { describe, expect, it } from 'vitest';
import { fromOpeningRows } from './rows';
import {
  hoursSummary,
  hoursTable,
  openState,
  openStateText,
  openStateTone,
  SHOWROOM_LIVE_TEXT,
  showroomView,
  showroomWhatsappText,
  todayHoursText,
  upcomingClosures,
} from './showroom';
import { WEEK } from './testing';
import type { OpeningWeek } from './types';

// Minggu = 2026-11-29, Senin = 2026-11-30, Sabtu = 2026-12-05, Jumat = 2026-12-25.
const at = (date: string, hhmm: string) => new Date(`${date}T${hhmm.replace('.', ':')}:00+07:00`);
const MON = '2026-11-30';
const TUE = '2026-12-01';
const SUN = '2026-11-29';

const withClosures = (closures: string[], reasons?: Record<string, string>): OpeningWeek => ({
  ...WEEK,
  closures,
  ...(reasons ? { reasons } : {}),
});
const text = (week: OpeningWeek, now: Date) => openStateText(openState(week, now), now);

describe('openState', () => {
  it('is open until closing', () => {
    const now = at(MON, '14.00');
    expect(openState(WEEK, now)).toEqual({ kind: 'open', closes: at(MON, '21.00') });
    expect(text(WEEK, now)).toBe('Buka sekarang · tutup 21.00');
    expect(openStateTone(openState(WEEK, now))).toBe('ok');
  });

  it('waits for opening later today', () => {
    const now = at(SUN, '09.00');
    expect(text(WEEK, now)).toBe('Tutup · buka lagi hari ini 12.00');
    expect(openStateTone(openState(WEEK, now))).toBe('none');
  });

  it('counts closing time itself as closed', () => {
    expect(text(WEEK, at(MON, '21.00'))).toBe('Tutup · buka lagi besok 10.00');
  });

  it('names the weekday two or more days ahead', () => {
    expect(text(withClosures(['2026-12-06']), at('2026-12-05', '21.30'))).toBe(
      'Tutup · buka lagi Senin 10.00',
    );
  });

  it('writes a short date a week or more ahead', () => {
    const week = withClosures([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(text(week, at(MON, '22.00'))).toBe('Tutup · buka lagi Sen, 7 Des 10.00');
  });

  it('gives the closure reason of today', () => {
    const now = at('2026-12-25', '11.00');
    expect(text(withClosures(['2026-12-25'], { '2026-12-25': 'Natal' }), now)).toBe(
      'Tutup · libur Natal · buka lagi besok 10.00',
    );
    expect(text(withClosures(['2026-12-25']), now)).toBe(
      'Tutup · libur khusus · buka lagi besok 10.00',
    );
  });

  it('is closed for a while when no day opens within 8 days', () => {
    const closed: OpeningWeek = {
      byIsoDow: { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 7: null },
      closures: [],
    };
    const now = at(MON, '14.00');
    expect(openState(closed, now).kind).toBe('closed_long');
    expect(text(closed, now)).toBe('Tutup sementara');
    expect(showroomView(openState(closed, now), now)).toBeNull();
  });
});

describe('showroomView', () => {
  it('looks from now to closing while open', () => {
    const now = at(MON, '14.00');
    expect(showroomView(openState(WEEK, now), now)).toEqual({
      from: now,
      to: at(MON, '21.00'),
      closed: false,
    });
  });

  it('looks at the next opening while closed', () => {
    const now = at(MON, '22.00');
    expect(showroomView(openState(WEEK, now), now)).toEqual({
      from: at(TUE, '10.00'),
      to: at(TUE, '21.00'),
      closed: true,
    });
  });
});

describe('jam buka', () => {
  it('merges consecutive days with the same hours', () => {
    expect(hoursTable(WEEK, MON)).toEqual([
      { label: 'Senin–Sabtu', hours: '10.00–21.00', today: true },
      { label: 'Minggu', hours: '12.00–20.00', today: false },
    ]);
    expect(hoursSummary(WEEK)).toBe('Senin–Sabtu 10.00–21.00 · Minggu 12.00–20.00');
  });

  it('splits around a closed weekday', () => {
    const week: OpeningWeek = { ...WEEK, byIsoDow: { ...WEEK.byIsoDow, 3: null } };
    expect(hoursTable(week, MON).map((r) => [r.label, r.hours])).toEqual([
      ['Senin–Selasa', '10.00–21.00'],
      ['Rabu', 'Tutup'],
      ['Kamis–Sabtu', '10.00–21.00'],
      ['Minggu', '12.00–20.00'],
    ]);
  });

  it('marks the row holding today', () => {
    expect(hoursTable(WEEK, SUN).map((r) => r.today)).toEqual([false, true]);
  });

  it("writes today's hours", () => {
    expect(todayHoursText(WEEK, MON)).toBe('Hari ini 10.00–21.00 WIB');
    expect(todayHoursText(withClosures([MON]), MON)).toBe('Hari ini tutup');
  });

  it('lists closures in the next 30 days with their reasons', () => {
    const week = withClosures(['2026-11-20', '2026-12-25', '2027-01-01'], {
      '2026-12-25': 'Natal',
      '2027-01-01': 'Tahun Baru',
    });
    expect(upcomingClosures(week, TUE, 30)).toEqual([
      { date: '2026-12-25', text: 'Jum, 25 Des · Natal' },
    ]);
    expect(upcomingClosures(week, '2026-12-05', 30)).toEqual([
      { date: '2026-12-25', text: 'Jum, 25 Des · Natal' },
      { date: '2027-01-01', text: 'Jum, 1 Jan · Tahun Baru' },
    ]);
    expect(upcomingClosures(withClosures(['2026-12-25']), TUE, 30)).toEqual([
      { date: '2026-12-25', text: 'Jum, 25 Des' },
    ]);
  });
});

describe('fromOpeningRows', () => {
  it('maps hours and keeps only non-empty reasons', () => {
    const week = fromOpeningRows(
      [
        { isodow: 7, opens_at: '12:00:00', closes_at: '20:00:00' },
        { isodow: 3, opens_at: null, closes_at: null },
      ],
      [
        { date: '2026-12-25', reason: 'Natal' },
        { date: '2026-12-31', reason: '' },
      ],
    );
    expect(week.byIsoDow[7]).toEqual({ opens: '12.00', closes: '20.00' });
    expect(week.byIsoDow[3]).toBeNull();
    expect(week.byIsoDow[1]).toBeNull();
    expect(week.closures).toEqual(['2026-12-25', '2026-12-31']);
    expect(week.reasons).toEqual({ '2026-12-25': 'Natal' });
  });
});

it('greets the store about the showroom', () => {
  expect(showroomWhatsappText()).toBe('Halo LANTAI DUA, mau tanya soal showroom.');
  expect(SHOWROOM_LIVE_TEXT).toEqual({
    live: 'Diperbarui otomatis',
    reconnecting: 'Menyambung ulang…',
    offline: 'Terputus',
  });
});
