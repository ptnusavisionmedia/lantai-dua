import { describe, expect, it } from 'vitest';
import { fromOpeningRows, fromShowroomSeatsRow, fromShowroomUnitRow } from './rows';
import {
  hoursSummary,
  hoursTable,
  nextShowroomChangeAt,
  openState,
  openStateText,
  openStateTone,
  SHOWROOM_LIVE_TEXT,
  seatLine,
  showroomAreas,
  showroomCategories,
  showroomRowText,
  showroomView,
  showroomWhatsappText,
  todayHoursText,
  upcomingClosures,
} from './showroom';
import { makeShowroomSeats, makeShowroomUnit, WEEK } from './testing';
import type { OpeningWeek, Period, ShowroomUnit, ShowroomView } from './types';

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

// ── Status unit, baris meja, dan jadwal muat ulang (Task 4) ──────────────────────────────────

const NOW_OPEN = at(MON, '14.00');
const OPEN: ShowroomView = { from: NOW_OPEN, to: at(MON, '21.00'), closed: false };
const NOW_CLOSED = at(MON, '22.00');
const CLOSED: ShowroomView = { from: at(TUE, '10.00'), to: at(TUE, '21.00'), closed: true };
const p = (a: string, b: string, date = MON): Period => ({
  from: at(date, a).toISOString(),
  to: at(date, b).toISOString(),
});
const u = (o: Partial<ShowroomUnit> = {}) => makeShowroomUnit(o);
const open = (units: ShowroomUnit[]) => showroomRowText(units, OPEN, NOW_OPEN);
const closed = (units: ShowroomUnit[]) => showroomRowText(units, CLOSED, NOW_CLOSED);

describe('showroomRowText saat buka', () => {
  it('counts two fully free units', () => {
    expect(open([u(), u()])).toEqual({ text: 'Tersedia · 2 unit', tone: 'ok' });
  });

  it('shows one free unit', () => {
    expect(open([u()])).toEqual({ text: 'Tersedia', tone: 'ok' });
  });

  it('warns when the only free unit is booked later', () => {
    expect(open([u({ busy: [p('19.00', '19.30')] })])).toEqual({
      text: 'Tersedia · dipesan mulai 19.00',
      tone: 'warn',
    });
  });

  it('prefers the unit that stays free longest', () => {
    expect(open([u({ busy: [p('15.00', '15.30')] }), u()]).text).toBe('Tersedia');
    expect(open([u({ busy: [p('15.00', '15.30')] }), u({ busy: [p('19.00', '19.30')] })])).toEqual({
      text: 'Tersedia · dipesan mulai 19.00',
      tone: 'warn',
    });
  });

  it('follows back-to-back periods', () => {
    expect(open([u({ busy: [p('13.45', '14.15'), p('14.15', '14.45')] })])).toEqual({
      text: 'Dipakai · kosong lagi 14.45',
      tone: 'bad',
    });
  });

  it('treats a period starting at T0 as busy and one ending at T0 as free', () => {
    expect(open([u({ busy: [p('14.00', '14.30')] })]).text).toBe('Dipakai · kosong lagi 14.30');
    expect(open([u({ busy: [p('13.30', '14.00')] })]).text).toBe('Tersedia');
  });

  it('is full when periods chain to closing', () => {
    expect(open([u({ busy: [p('14.00', '17.00'), p('17.00', '21.00')] })])).toEqual({
      text: 'Penuh sampai tutup',
      tone: 'bad',
    });
  });

  it('shows walk-ins and overdue sessions as in use without an end', () => {
    expect(open([u({ status: 'in_use' })])).toEqual({ text: 'Dipakai', tone: 'bad' });
    expect(open([u({ overdueSession: true })])).toEqual({ text: 'Dipakai', tone: 'bad' });
  });

  it('gives the time of the reserved unit when a walk-in is also in use', () => {
    expect(open([u({ status: 'in_use' }), u({ busy: [p('13.30', '15.00')] })]).text).toBe(
      'Dipakai · kosong lagi 15.00',
    );
  });

  it('counts a serviced unit as not free', () => {
    expect(open([u({ status: 'in_use' }), u({ status: 'servicing' })]).text).toBe('Dipakai');
  });

  it('describes service estimates', () => {
    const servicing = (until: string | null) => u({ status: 'servicing', serviceUntil: until });
    expect(open([servicing(at(TUE, '12.00').toISOString())])).toEqual({
      text: 'Diservis · perkiraan selesai Sel, 1 Des',
      tone: 'none',
    });
    expect(open([servicing(at(MON, '17.00').toISOString())]).text).toBe(
      'Diservis · perkiraan selesai 17.00',
    );
    const two = [
      servicing(at(TUE, '12.00').toISOString()),
      servicing(at(MON, '18.00').toISOString()),
    ];
    expect(open(two).text).toBe('Diservis · perkiraan selesai 18.00');
    expect(open([servicing(at(MON, '13.00').toISOString())]).text).toBe('Diservis');
    expect(open([servicing(null)]).text).toBe('Diservis');
  });
});

describe('showroomRowText saat tutup', () => {
  it('uses the next opening', () => {
    expect(closed([u()])).toEqual({ text: 'Tersedia saat buka', tone: 'ok' });
    expect(closed([u(), u()]).text).toBe('Tersedia saat buka · 2 unit');
    expect(closed([u({ busy: [p('11.00', '11.30', TUE)] })])).toEqual({
      text: 'Tersedia saat buka · dipesan mulai 11.00',
      tone: 'warn',
    });
  });

  it('frees walk-ins and overdue sessions for the next opening', () => {
    expect(closed([u({ status: 'in_use' })]).text).toBe('Tersedia saat buka');
    expect(closed([u({ overdueSession: true })]).text).toBe('Tersedia saat buka');
  });

  it('reports booked and full days', () => {
    expect(closed([u({ busy: [p('10.00', '10.30', TUE)] })])).toEqual({
      text: 'Dipesan saat buka · kosong lagi 10.30',
      tone: 'bad',
    });
    expect(closed([u({ busy: [p('10.00', '21.00', TUE)] })])).toEqual({
      text: 'Penuh hari itu',
      tone: 'bad',
    });
  });
});

describe('showroomAreas', () => {
  const inA = { areaId: 'a', areaName: 'Meja A', areaSort: 1 };
  const mouse = { categorySlug: 'mouse', categoryName: 'Mouse', categorySort: 1001 };
  const gPro = { ...inA, ...mouse, variantId: 'v-m1', variantName: 'Black', brandName: 'Logitech' };
  const units = [
    u({
      areaId: 'b',
      areaName: 'Meja B',
      areaSort: 2,
      variantId: 'v-head',
      variantName: 'Hitam',
      brandName: 'DBE',
      modelName: 'Kumo',
      categorySlug: 'headset',
      categoryName: 'Headset',
      categorySort: 3006,
    }),
    u({
      ...inA,
      variantId: 'v-kb',
      variantName: 'Brown',
      brandName: 'Keychron',
      modelName: 'K8 Pro',
      categorySlug: 'keyboard',
      categoryName: 'Keyboard',
      categorySort: 1002,
    }),
    u({
      ...inA,
      ...mouse,
      variantId: 'v-m2',
      variantName: 'White',
      brandName: 'Razer',
      modelName: 'DeathAdder',
    }),
    u({ ...gPro, modelName: 'G Pro' }),
    u({ ...gPro, modelName: 'G Pro' }),
  ];

  it('groups variants by area in order', () => {
    const areas = showroomAreas(units, OPEN, NOW_OPEN);
    expect(areas.map((a) => a.name)).toEqual(['Meja A', 'Meja B']);
    expect(areas[0]?.rows.map((r) => r.name)).toEqual([
      'Logitech G Pro · Black',
      'Razer DeathAdder · White',
      'Keychron K8 Pro · Brown',
    ]);
    expect(areas[0]?.rows[0]?.status).toEqual({ text: 'Tersedia · 2 unit', tone: 'ok' });
    expect(areas[0]).toMatchObject({ id: 'a', reservable: true, capacity: 3 });
  });

  it('leaves rows without status when no day opens soon', () => {
    const areas = showroomAreas(units, null, NOW_OPEN);
    expect(areas.flatMap((a) => a.rows).every((r) => r.status === null)).toBe(true);
  });

  it('lists categories that have rows', () => {
    expect(showroomCategories(showroomAreas(units, OPEN, NOW_OPEN))).toEqual([
      { slug: 'mouse', name: 'Mouse' },
      { slug: 'keyboard', name: 'Keyboard' },
      { slug: 'headset', name: 'Headset' },
    ]);
  });
});

describe('seatLine', () => {
  const seats = (list: Period[], overdueSessions = 0) =>
    makeShowroomSeats({ seats: list, overdueSessions });

  it('counts desks taken now', () => {
    expect(seatLine(seats([p('13.30', '14.30'), p('14.00', '14.30')]), OPEN, NOW_OPEN)).toEqual({
      text: 'Meja dipesan sekarang: 2 dari 3',
      tone: 'none',
    });
    expect(seatLine(seats([]), OPEN, NOW_OPEN)?.text).toBe('Meja dipesan sekarang: 0 dari 3');
  });

  it('tells when a desk frees up', () => {
    const three = [p('14.00', '14.30'), p('14.00', '15.00'), p('13.30', '15.00')];
    expect(seatLine(seats(three), OPEN, NOW_OPEN)).toEqual({
      text: 'Meja dipesan sekarang: 3 dari 3 · ada yang kosong 14.30',
      tone: 'warn',
    });
    expect(seatLine(seats([...three, p('14.30', '15.00')]), OPEN, NOW_OPEN)?.text).toBe(
      'Meja dipesan sekarang: 3 dari 3 · ada yang kosong 15.00',
    );
  });

  it('is full until closing', () => {
    const full = [p('14.00', '21.00'), p('13.00', '21.00'), p('14.00', '21.00')];
    expect(seatLine(seats(full), OPEN, NOW_OPEN)).toEqual({
      text: 'Meja dipesan sekarang: 3 dari 3 · penuh sampai tutup',
      tone: 'warn',
    });
  });

  it('adds overdue sessions without promising a time', () => {
    const two = [p('14.00', '21.00'), p('14.00', '21.00')];
    expect(seatLine(seats(two, 1), OPEN, NOW_OPEN)).toEqual({
      text: 'Meja dipesan sekarang: 3 dari 3',
      tone: 'warn',
    });
    expect(seatLine(seats([...two, p('14.00', '21.00')], 2), OPEN, NOW_OPEN)?.text).toBe(
      'Meja dipesan sekarang: 3 dari 3',
    );
  });

  it('looks at the next opening while closed', () => {
    expect(seatLine(seats([p('10.00', '10.30', TUE)], 2), CLOSED, NOW_CLOSED)).toEqual({
      text: 'Meja dipesan saat buka: 1 dari 3',
      tone: 'none',
    });
    const fullDay = [p('10.00', '21.00', TUE), p('10.00', '21.00', TUE), p('10.00', '21.00', TUE)];
    expect(seatLine(seats(fullDay), CLOSED, NOW_CLOSED)?.text).toBe(
      'Meja dipesan saat buka: 3 dari 3 · penuh hari itu',
    );
  });

  it('is hidden without a view', () => {
    expect(seatLine(seats([]), null, NOW_OPEN)).toBeNull();
  });
});

describe('nextShowroomChangeAt', () => {
  const next = (units: ShowroomUnit[], now = NOW_OPEN, seats = [makeShowroomSeats()]) =>
    nextShowroomChangeAt(units, seats, openState(WEEK, now), now);

  it('waits for closing when nothing else changes', () => {
    expect(next([u()])).toEqual(at(MON, '21.00'));
  });

  it('wakes at the nearest period edge or service estimate', () => {
    expect(next([u({ busy: [p('15.00', '15.30')] })])).toEqual(at(MON, '15.00'));
    expect(next([u({ busy: [p('13.30', '14.30')] })])).toEqual(at(MON, '14.30'));
    expect(next([u()], NOW_OPEN, [makeShowroomSeats({ seats: [p('13.45', '14.45')] })])).toEqual(
      at(MON, '14.45'),
    );
    const serviced = u({ status: 'servicing', serviceUntil: at(MON, '16.00').toISOString() });
    expect(next([u({ busy: [p('17.00', '17.30')] }), serviced])).toEqual(at(MON, '16.00'));
    const lapsed = u({ status: 'servicing', serviceUntil: at(MON, '13.00').toISOString() });
    expect(next([lapsed])).toEqual(at(MON, '21.00'));
  });

  it('waits for midnight or opening while closed', () => {
    expect(next([u({ busy: [p('10.00', '10.30', TUE)] })], NOW_CLOSED)).toEqual(at(TUE, '00.00'));
  });

  it('wakes at midnight when closed for a while', () => {
    const shut: OpeningWeek = {
      byIsoDow: { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 7: null },
      closures: [],
    };
    expect(nextShowroomChangeAt([u()], [], openState(shut, NOW_OPEN), NOW_OPEN)).toEqual(
      at(TUE, '00.00'),
    );
  });
});

describe('rows', () => {
  it('maps showroom_units rows and tolerates empty busy', () => {
    const row = {
      unit_id: 'u1',
      status: 'available' as const,
      service_until: null,
      variant_id: 'v1',
      sku: 'SKU-1',
      variant_name: 'Black',
      product_slug: 'produk-1',
      model_name: 'G Pro',
      brand_name: 'Logitech',
      category_slug: 'mouse',
      category_name: 'Mouse',
      category_sort: 1001,
      try_mode: 'unit',
      area_id: 'a1',
      area_name: 'Meja Kontrol',
      area_kind: 'desk' as const,
      area_capacity: 3,
      area_reservable: true,
      area_sort: 1,
      overdue_session: false,
      busy: null,
    };
    expect(fromShowroomUnitRow(row)).toMatchObject({
      unitId: 'u1',
      productSlug: 'produk-1',
      brandName: 'Logitech',
      areaCapacity: 3,
      busy: [],
    });
    const busy = [p('15.00', '15.30')];
    expect(fromShowroomUnitRow({ ...row, busy }).busy).toEqual(busy);
    const seatsRow = { area_id: 'a1', capacity: 3, seats: 'bukan array', overdue_sessions: 1 };
    expect(fromShowroomSeatsRow(seatsRow)).toEqual({
      areaId: 'a1',
      capacity: 3,
      seats: [],
      overdueSessions: 1,
    });
  });
});
