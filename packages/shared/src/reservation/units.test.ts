import { describe, expect, it } from 'vitest';
import { makeBoardUnit, makeOperatorReservation, WEEK } from './testing';
import type { OpeningWeek, UnitState } from './types';
import {
  defaultServiceUntil,
  hasLost,
  keepErrorText,
  lendWindow,
  lostNoticeText,
  lostWhatsappText,
  nextBoardChangeAt,
  openingOn,
  SERVICE_MAX_DAYS,
  seatsBooked,
  UNIT_NOTE_MAX,
  unitChangeSummary,
  unitErrorText,
  unitSavedText,
  unitState,
  unitStateText,
} from './units';

/** Jam WIB, bawaannya Sab 28 Nov 2026. */
const at = (time: string, day = '2026-11-28') =>
  new Date(`${day}T${time.replace('.', ':')}:00+07:00`);
const iso = (time: string, day = '2026-11-28') => at(time, day).toISOString();
const SAT = openingOn(WEEK, '2026-11-28');
const SUN = openingOn(WEEK, '2026-11-29');
const clock = (d: Date | undefined) =>
  d?.toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' });

describe('angka tetap', () => {
  it('matches the design', () => {
    expect(SERVICE_MAX_DAYS).toBe(30);
    expect(UNIT_NOTE_MAX).toBe(200);
  });
});

describe('openingOn', () => {
  it('reads the weekday hours and closures', () => {
    expect(SAT).toEqual({ opens: '10.00', closes: '21.00' });
    expect(SUN).toEqual({ opens: '12.00', closes: '20.00' });
    expect(openingOn({ ...WEEK, closures: ['2026-11-28'] }, '2026-11-28')).toBeNull();
  });
});

describe('lendWindow', () => {
  it.each([
    ['09.59', null],
    ['10.00', ['10:00', '11:00']],
    ['14.10', ['14:10', '15:00']],
    ['20.40', ['20:40', '21:00']],
    ['21.00', null],
  ])('on Saturday at %s', (time, expected) => {
    const w = lendWindow(SAT, 30, at(time));
    expect(w === null ? null : [clock(w.start), clock(w.end)]).toEqual(expected);
  });

  it.each([
    ['11.59', null],
    ['12.00', ['12:00', '13:00']],
    ['19.50', ['19:50', '20:00']],
  ])('on Sunday at %s', (time, expected) => {
    const w = lendWindow(SUN, 30, at(time, '2026-11-29'));
    expect(w === null ? null : [clock(w.start), clock(w.end)]).toEqual(expected);
  });

  it('is null on a closed day', () => {
    expect(lendWindow(null, 30, at('14.10'))).toBeNull();
  });

  it('gives the current and next slot', () => {
    const w = lendWindow(SAT, 30, at('14.10'));
    expect([clock(w?.current.start), clock(w?.current.end)]).toEqual(['14:00', '14:30']);
    expect([clock(w?.next?.start), clock(w?.next?.end)]).toEqual(['14:30', '15:00']);
    expect(lendWindow(SAT, 30, at('20.40'))?.next).toBeNull();
  });
});

describe('unitState', () => {
  const now = at('14.10');
  const window = lendWindow(SAT, 30, now);
  const unit = makeBoardUnit({ id: 'u1', code: 'DM-M-001' });
  const booking = (start: string, status: 'scheduled' | 'checked_in' | 'cancelled' | 'no_show') =>
    makeOperatorReservation({
      code: 'L2D-H7K3QX9P',
      status,
      startsAt: iso(start),
      endsAt: new Date(at(start).getTime() + 30 * 60_000).toISOString(),
      items: [
        { name: 'Mouse', unitCode: 'DM-M-001', unitId: 'u1', areaName: 'Meja Kontrol', lost: null },
      ],
    });
  const state = (u = unit, today = [] as ReturnType<typeof booking>[], w = window) =>
    unitState(u, today, w, now);

  it('shows servicing, lapsed, and open-ended service', () => {
    expect(state({ ...unit, status: 'servicing', serviceUntil: iso('21.00') })).toEqual({
      kind: 'servicing',
      until: iso('21.00'),
    });
    expect(state({ ...unit, status: 'servicing', serviceUntil: iso('13.00') })).toEqual({
      kind: 'servicing_lapsed',
      until: iso('13.00'),
    });
    expect(state({ ...unit, status: 'servicing', serviceUntil: null })).toEqual({
      kind: 'servicing_open',
    });
  });

  it('shows a walk-in before a check-in session on the same unit', () => {
    const u = { ...unit, status: 'in_use' as const, statusChangedAt: iso('14.05') };
    expect(state(u, [booking('14.00', 'checked_in')])).toEqual({
      kind: 'walk_in',
      since: iso('14.05'),
    });
  });

  it('shows in_session during the session and session_overdue after it', () => {
    expect(state(unit, [booking('14.00', 'checked_in')])).toEqual({
      kind: 'in_session',
      code: 'L2D-H7K3QX9P',
    });
    expect(state(unit, [booking('13.30', 'checked_in')])).toEqual({
      kind: 'session_overdue',
      code: 'L2D-H7K3QX9P',
    });
  });

  it('is booked when a reservation touches the window, lendable otherwise', () => {
    expect(state(unit, [booking('14.30', 'scheduled')])).toEqual({
      kind: 'booked',
      at: iso('14.30'),
    });
    expect(state(unit, [booking('15.00', 'scheduled')])).toEqual({ kind: 'lendable' });
  });

  it('ignores cancelled and no-show reservations', () => {
    expect(state(unit, [booking('14.30', 'cancelled'), booking('14.00', 'no_show')])).toEqual({
      kind: 'lendable',
    });
  });

  it('is plain available while the store is closed', () => {
    expect(state(unit, [booking('14.30', 'scheduled')], null)).toEqual({ kind: 'available' });
  });
});

describe('unitStateText', () => {
  const now = at('14.10');
  it.each<[UnitState, string]>([
    [{ kind: 'servicing', until: iso('21.00') }, 'Diservis sampai 21.00'],
    [
      { kind: 'servicing', until: iso('15.00', '2026-11-29') },
      'Diservis sampai Min, 29 Nov · 15.00',
    ],
    [{ kind: 'servicing_lapsed', until: iso('13.00') }, 'Diservis · lewat perkiraan (13.00)'],
    [{ kind: 'servicing_open' }, 'Diservis · belum ada perkiraan'],
    [{ kind: 'walk_in', since: iso('14.05') }, 'Dipakai walk-in sejak 14.05'],
    [{ kind: 'in_session', code: 'L2D-H7K3QX9P' }, 'Dipakai sesi L2D-H7K3QX9P'],
    [
      { kind: 'session_overdue', code: 'L2D-H7K3QX9P' },
      'Sesi L2D-H7K3QX9P lewat waktu, belum ditandai Selesai',
    ],
    [{ kind: 'lendable' }, 'Tersedia · aman dipinjamkan'],
    [{ kind: 'booked', at: iso('14.30') }, 'Tersedia · dipesan 14.30'],
    [{ kind: 'available' }, 'Tersedia'],
  ])('%o', (s, text) => {
    expect(unitStateText(s, now)).toBe(text);
  });
});

describe('seatsBooked', () => {
  const now = at('14.10');
  const window = lendWindow(SAT, 30, now);
  const seat = (start: string, status: 'scheduled' | 'checked_in' | 'cancelled', items = 1) =>
    makeOperatorReservation({
      status,
      startsAt: iso(start),
      endsAt: new Date(at(start).getTime() + 30 * 60_000).toISOString(),
      seatAreaIds: ['area-1'],
      items: Array.from({ length: items }, () => ({
        name: 'Mouse',
        unitCode: null,
        unitId: null,
        areaName: null,
        lost: { unitCode: 'DM-M-001', serviceUntil: null },
      })),
    });

  it('counts active reservations per slot in the area', () => {
    const today = [
      seat('14.00', 'checked_in'),
      seat('14.00', 'scheduled'),
      seat('14.00', 'cancelled'),
      seat('14.30', 'scheduled'),
      seat('14.30', 'scheduled'),
      seat('14.30', 'scheduled'),
    ];
    expect(seatsBooked('area-1', today, window)).toEqual({ now: 2, next: 3 });
    expect(seatsBooked('area-2', today, window)).toEqual({ now: 0, next: 0 });
  });

  it('counts a reservation whose items all lost their unit, and one without variants', () => {
    expect(
      seatsBooked('area-1', [seat('14.00', 'scheduled'), seat('14.00', 'scheduled', 0)], window),
    ).toEqual({ now: 2, next: 0 });
  });

  it('is zero while the store is closed', () => {
    expect(seatsBooked('area-1', [seat('14.00', 'scheduled')], null)).toEqual({ now: 0, next: 0 });
  });
});

describe('defaultServiceUntil', () => {
  const closedToday: OpeningWeek = { ...WEEK, closures: ['2026-11-28'] };
  it.each([
    ['Sab 13.00', WEEK, at('13.00'), at('21.00')],
    ['Sab 21.30', WEEK, at('21.30'), at('20.00', '2026-11-29')],
    ['Sab 13.00 libur', closedToday, at('13.00'), at('20.00', '2026-11-29')],
  ] as const)('from %s', (_label, week, now, expected) => {
    expect(defaultServiceUntil(week, now)).toEqual(expected);
  });

  it('falls back to 24 hours when no open day is near', () => {
    const shut: OpeningWeek = {
      byIsoDow: { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 7: null },
      closures: [],
    };
    expect(defaultServiceUntil(shut, at('13.00'))).toEqual(at('13.00', '2026-11-29'));
  });
});

describe('teks', () => {
  it('builds the lost notice with and without an estimate', () => {
    const now = at('10.00');
    expect(
      lostNoticeText(
        'Royal Kludge M75 · Fast Silver · Blue',
        { unitCode: 'DM-K-003', serviceUntil: iso('15.00', '2026-11-29') },
        now,
      ),
    ).toBe(
      'Unit demo Royal Kludge M75 · Fast Silver · Blue sedang diservis sampai Min, 29 Nov 2026 · 15.00 WIB, dan unit penggantinya belum ada.',
    );
    expect(
      lostNoticeText(
        'HyperX Cloud II · Black-Red',
        { unitCode: 'DM-H-002', serviceUntil: null },
        now,
      ),
    ).toBe(
      'Unit demo HyperX Cloud II · Black-Red sedang diservis, dan unit penggantinya belum ada.',
    );
    // Perkiraan yang sudah lewat tidak ditulis.
    expect(lostNoticeText('X', { unitCode: 'DM-H-002', serviceUntil: iso('09.00') }, now)).toBe(
      'Unit demo X sedang diservis, dan unit penggantinya belum ada.',
    );
  });

  it('builds the WhatsApp message', () => {
    expect(
      lostWhatsappText({
        customerName: 'Sinta Maharani',
        itemName: 'Royal Kludge M75 · Fast Silver · Blue',
        code: 'L2D-F6W859E4',
        startsAt: iso('11.00', '2026-11-29'),
        url: 'https://lantaidua.test/akun/reservasi/L2D-F6W859E4',
      }),
    ).toBe(
      'Halo Sinta, ini LANTAI DUA. Unit demo Royal Kludge M75 · Fast Silver · Blue untuk reservasi L2D-F6W859E4 (Min, 29 Nov · 11.00) sedang diservis dan belum ada penggantinya. Lu bisa pilih ganti jadwal, tetap datang, atau batal di sini: https://lantaidua.test/akun/reservasi/L2D-F6W859E4',
    );
  });

  it('summarises a saved status and its moved, lost, and healed changes', () => {
    const now = at('13.00');
    expect(unitSavedText('DM-K-003', 'servicing', iso('15.00', '2026-11-29'), now)).toBe(
      'Unit DM-K-003 diservis sampai Min, 29 Nov · 15.00.',
    );
    expect(unitSavedText('DM-M-001', 'in_use', null, now)).toBe(
      'Unit DM-M-001 ditandai dipakai walk-in.',
    );
    expect(unitSavedText('DM-M-001', 'available', null, now)).toBe(
      'Unit DM-M-001 ditandai tersedia.',
    );
    expect(
      unitChangeSummary([
        {
          kind: 'moved',
          reservationCode: 'L2D-AAAAAAAA',
          startsAt: iso('14.00'),
          unitCode: 'DM-K-006',
        },
        { kind: 'lost', reservationCode: 'L2D-BBBBBBBB', startsAt: iso('14.30'), unitCode: null },
        {
          kind: 'moved',
          reservationCode: 'L2D-CCCCCCCC',
          startsAt: iso('15.00'),
          unitCode: 'DM-K-006',
        },
        {
          kind: 'healed',
          reservationCode: 'L2D-DDDDDDDD',
          startsAt: iso('16.00'),
          unitCode: 'DM-K-003',
        },
      ]),
    ).toEqual([
      '2 reservasi dipindah ke unit lain: L2D-AAAAAAAA (DM-K-006), L2D-CCCCCCCC (DM-K-006). Siapkan unit penggantinya.',
      '1 reservasi belum dapat unit: L2D-BBBBBBBB. Hubungi pelanggannya.',
      '1 reservasi dapat unitnya lagi: L2D-DDDDDDDD.',
    ]);
    expect(unitChangeSummary([])).toEqual([]);
  });

  it('tells whether a reservation lost a unit', () => {
    expect(
      hasLost({ items: [{ lost: null }, { lost: { unitCode: 'DM-M-001', serviceUntil: null } }] }),
    ).toBe(true);
    expect(hasLost({ items: [{ lost: null }] })).toBe(false);
  });

  it.each([
    ['until_required', 'Isi perkiraan selesai servis.'],
    ['until_past', 'Perkiraan selesai harus setelah sekarang.'],
    ['until_too_far', 'Perkiraan selesai paling lama 30 hari dari sekarang.'],
    ['note_too_long', 'Catatan paling banyak 200 karakter.'],
    ['unit_retired', 'Unit ini sudah pensiun.'],
    ['not_found', 'Unit demo tidak ditemukan.'],
    ['invalid_transition', 'Status ini tidak bisa dipilih.'],
    ['status_changed', 'Status unit ini baru saja berubah. Data sudah dimuat ulang.'],
    ['not_staff', 'Aksi ini hanya untuk staf toko.'],
    ['aneh', 'Gagal menyimpan. Coba lagi sebentar.'],
  ])('maps unit error %s', (code, text) => {
    expect(unitErrorText(code)).toBe(text);
  });

  it.each([
    ['nothing_lost', 'Unit di reservasi ini sudah tersedia lagi. Data sudah dimuat ulang.'],
    [
      'nothing_left',
      'Semua unit di reservasi ini sedang diservis. Pilih Ganti jadwal atau Batalkan.',
    ],
    ['not_cancellable', 'Reservasi ini sudah tidak bisa diubah.'],
    ['aneh', 'Gagal menyimpan. Coba lagi sebentar.'],
  ])('maps keep error %s', (code, text) => {
    expect(keepErrorText(code)).toBe(text);
  });
});

describe('nextBoardChangeAt (review I1)', () => {
  const unit = makeBoardUnit({ id: 'u1' });
  const session = (start: string, end: string) =>
    makeOperatorReservation({ status: 'checked_in', startsAt: iso(start), endsAt: iso(end) });
  const next = (
    now: Date,
    opts: {
      units?: ReturnType<typeof makeBoardUnit>[];
      today?: ReturnType<typeof session>[];
      day?: typeof SAT;
    } = {},
  ) =>
    nextBoardChangeAt(
      opts.units ?? [unit],
      opts.today ?? [],
      'day' in opts ? (opts.day ?? null) : SAT,
      30,
      now,
    );

  it('is the next slot boundary while the store is open', () => {
    expect(next(at('14.10'))).toEqual(at('14.30'));
    expect(next(at('14.30'))).toEqual(at('15.00'));
  });

  it('is the opening time before the store opens, and closing time in the last slot', () => {
    expect(next(at('09.00'))).toEqual(at('10.00'));
    expect(next(at('20.40'))).toEqual(at('21.00'));
  });

  it('is null after closing and on a closed day, unless something else is due', () => {
    expect(next(at('21.30'))).toBeNull();
    expect(next(at('14.10'), { day: null })).toBeNull();
    expect(
      next(at('21.30'), { units: [{ ...unit, status: 'servicing', serviceUntil: iso('22.00') }] }),
    ).toEqual(at('22.00'));
  });

  it('comes earlier when a service estimate or a checked-in session ends first', () => {
    expect(
      next(at('14.10'), { units: [{ ...unit, status: 'servicing', serviceUntil: iso('14.20') }] }),
    ).toEqual(at('14.20'));
    expect(next(at('14.10'), { today: [session('14.00', '14.25')] })).toEqual(at('14.25'));
  });

  it('ignores estimates and sessions already in the past', () => {
    expect(
      next(at('14.10'), {
        units: [{ ...unit, status: 'servicing', serviceUntil: iso('13.00') }],
        today: [session('13.00', '13.30')],
      }),
    ).toEqual(at('14.30'));
  });
});
