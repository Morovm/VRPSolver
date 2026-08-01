import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  formatPersianDate,
  formatPersianDateFull,
  getDateAsString,
  getTomorrowGregorian,
  getTomorrowPersian,
  gregorianToPersian,
  isPersianLeapYear,
  persianMonthLength,
  persianToGregorian,
} from '../date-utils'

/**
 * The suite runs under TZ=America/New_York (see vitest.config.ts) precisely so
 * that "the host timezone" and "Tehran" can never be confused. Every
 * expectation below is a Tehran-local answer; if any of it silently depended
 * on the system clock's zone, it would fail here.
 */

describe('gregorianToPersian', () => {
  it('converts the three dates the old implementation got wrong', () => {
    // Old output: {year: 425, month: 10, day: 12}
    expect(gregorianToPersian(new Date(2026, 7, 1))).toEqual({
      year: 1405,
      month: 5,
      day: 10,
    })

    // Old output: {year: 425, month: 11, day: 2}
    expect(gregorianToPersian(new Date(2026, 2, 21))).toEqual({
      year: 1405,
      month: 1,
      day: 1,
    })

    // Old output: {year: 425, month: 10, day: 12}
    expect(gregorianToPersian(new Date(2026, 0, 1))).toEqual({
      year: 1404,
      month: 10,
      day: 11,
    })
  })

  it('handles the Nowruz boundary', () => {
    expect(gregorianToPersian(new Date(2026, 2, 20))).toEqual({
      year: 1404,
      month: 12,
      day: 29,
    })
    expect(gregorianToPersian(new Date(2026, 2, 21))).toEqual({
      year: 1405,
      month: 1,
      day: 1,
    })
  })

  it('is independent of the host timezone', () => {
    // 2026-08-01T21:00Z is still 1 August in New York (17:00) but already
    // 2 August in Tehran (00:30) — the Tehran answer is the correct one.
    expect(gregorianToPersian(new Date('2026-08-01T21:00:00Z'))).toEqual({
      year: 1405,
      month: 5,
      day: 11,
    })
  })
})

describe('persianToGregorian', () => {
  it('round-trips the Nowruz boundary', () => {
    expect(getDateAsString(persianToGregorian(1405, 1, 1))).toBe('2026-03-21')
    expect(getDateAsString(persianToGregorian(1404, 12, 29))).toBe('2026-03-20')
  })

  it('returns the start of the day in Tehran', () => {
    // Tehran is UTC+03:30 and has no DST, so midnight Tehran is 20:30Z prior.
    expect(persianToGregorian(1405, 1, 1).toISOString()).toBe(
      '2026-03-20T20:30:00.000Z',
    )
  })
})

describe('Persian leap years', () => {
  it('treats 1403 as a leap year with a valid 30th of Esfand', () => {
    expect(isPersianLeapYear(1403)).toBe(true)
    expect(persianMonthLength(1403, 12)).toBe(30)
    expect(getDateAsString(persianToGregorian(1403, 12, 30))).toBe('2025-03-20')
  })

  it('treats 1404 as a common year and rejects 1404/12/30', () => {
    expect(isPersianLeapYear(1404)).toBe(false)
    expect(persianMonthLength(1404, 12)).toBe(29)
    expect(() => persianToGregorian(1404, 12, 30)).toThrow(RangeError)
  })

  it('rejects out-of-range months and days', () => {
    expect(() => persianToGregorian(1405, 13, 1)).toThrow(RangeError)
    expect(() => persianToGregorian(1405, 1, 32)).toThrow(RangeError)
    expect(() => persianToGregorian(1405, 7, 31)).toThrow(RangeError)
    expect(() => persianToGregorian(1405, 1, 0)).toThrow(RangeError)
  })
})

describe('round-trip', () => {
  it('survives every day from 2024-01-01 to 2027-01-01', () => {
    // Spans Persian years 1402, 1403 (leap), 1404 and 1405 (leap).
    const start = Date.UTC(2024, 0, 1, 12)
    const end = Date.UTC(2027, 0, 1, 12)
    let checked = 0

    for (let t = start; t < end; t += 86_400_000) {
      const original = new Date(t)
      const persian = gregorianToPersian(original)
      const back = persianToGregorian(persian.year, persian.month, persian.day)

      expect(getDateAsString(back)).toBe(getDateAsString(original))
      checked += 1
    }

    expect(checked).toBe(1096)
  })

  it('produces monotonically increasing Persian dates', () => {
    let previous = -Infinity
    for (let t = Date.UTC(2024, 0, 1, 12); t < Date.UTC(2027, 0, 1, 12); t += 86_400_000) {
      const { year, month, day } = gregorianToPersian(new Date(t))
      const ordinal = year * 10_000 + month * 100 + day
      expect(ordinal).toBeGreaterThan(previous)
      previous = ordinal
    }
  })
})

describe('cross-validation against ICU', () => {
  // Node ships its own Persian calendar. It is an entirely independent
  // implementation, so agreeing with it over a multi-year span is a much
  // stronger guarantee than any hand-picked table of dates.
  const icu = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  })

  const icuPersian = (d: Date) => {
    const parts = icu.formatToParts(d)
    const read = (t: string) => Number(parts.find((p) => p.type === t)!.value)
    return { year: read('year'), month: read('month'), day: read('day') }
  }

  it('matches ICU for every day from 2024-01-01 to 2027-01-01', () => {
    for (let t = Date.UTC(2024, 0, 1, 12); t < Date.UTC(2027, 0, 1, 12); t += 86_400_000) {
      const d = new Date(t)
      expect(gregorianToPersian(d)).toEqual(icuPersian(d))
    }
  })
})

describe('formatting', () => {
  it('formats with ASCII digits', () => {
    expect(formatPersianDate(new Date(2026, 7, 1))).toBe('1405/05/10')
  })

  it('formats with real Persian digits', () => {
    // Old output: "173217301733/17291728/17291730"
    expect(formatPersianDateFull(new Date(2026, 7, 1))).toBe('۱۴۰۵/۰۵/۱۰')
  })

  it('emits code points from the Persian digit block, not ASCII', () => {
    const formatted = formatPersianDateFull(new Date(2026, 7, 1))
    expect(formatted).not.toMatch(/[0-9]/)
    for (const ch of formatted.replace(/\//g, '')) {
      const code = ch.charCodeAt(0)
      expect(code).toBeGreaterThanOrEqual(0x06f0)
      expect(code).toBeLessThanOrEqual(0x06f9)
    }
  })
})

describe('Tehran-anchored today/tomorrow', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns Tehran tomorrow when the clock is 23:00 UTC', () => {
    vi.useFakeTimers()
    // 23:00Z on 31 July is already 02:30 on 1 August in Tehran.
    vi.setSystemTime(new Date('2026-07-31T23:00:00Z'))

    expect(getDateAsString()).toBe('2026-08-01')
    // The old UTC/toISOString implementation returned '2026-08-01' here.
    expect(getTomorrowGregorian()).toBe('2026-08-02')
    expect(getTomorrowPersian()).toBe('1405/05/11')
  })

  it('still works before the Tehran day rolls over', () => {
    vi.useFakeTimers()
    // 19:00Z on 31 July is 22:30 the same day in Tehran.
    vi.setSystemTime(new Date('2026-07-31T19:00:00Z'))

    expect(getDateAsString()).toBe('2026-07-31')
    expect(getTomorrowGregorian()).toBe('2026-08-01')
  })

  it('rolls the month and the Persian year correctly at Nowruz', () => {
    vi.useFakeTimers()
    // 20:45Z on 20 March 2026 is 00:15 on 21 March in Tehran — Nowruz 1405.
    vi.setSystemTime(new Date('2026-03-20T20:45:00Z'))

    expect(getDateAsString()).toBe('2026-03-21')
    expect(getTomorrowGregorian()).toBe('2026-03-22')
    expect(getTomorrowPersian()).toBe('1405/01/02')
  })
})
