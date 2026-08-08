import { describe, expect, it } from 'vitest'

import {
  buildJalaliMonthGrid,
  formatJalaliISO,
  formatJalaliLong,
  isJalaliDateDisabled,
  isoToJalali,
  jalaliMonthStartWeekday,
  jalaliToISO,
  PERSIAN_MONTHS,
  shiftJalaliMonth,
} from '../jalali'

/**
 * Runs under TZ=America/New_York (vitest.config.mts). Every expectation is a
 * Tehran-local answer, so a regression to host-local time cannot pass here.
 */

describe('ISO <-> Jalali round trip', () => {
  it('converts a Gregorian ISO date the operator would pick', () => {
    expect(isoToJalali('2026-08-04')).toEqual({ year: 1405, month: 5, day: 13 })
    expect(jalaliToISO(1405, 5, 13)).toBe('2026-08-04')
  })

  it('round-trips every day of a Jalali year', () => {
    for (let month = 1; month <= 12; month += 1) {
      const grid = buildJalaliMonthGrid(1405, month)
      for (const cell of grid) {
        if (!cell) continue
        const back = isoToJalali(cell.iso)
        expect(back).toEqual({ year: 1405, month, day: cell.day })
      }
    }
  })
})

describe('selection produces the correct Gregorian value', () => {
  // This is exactly what the picker hands to onChange when a cell is clicked.
  it('maps clicked Jalali cells to Gregorian ISO', () => {
    expect(jalaliToISO(1405, 1, 1)).toBe('2026-03-21')
    expect(jalaliToISO(1405, 5, 10)).toBe('2026-08-01')
    expect(jalaliToISO(1404, 10, 11)).toBe('2026-01-01')
  })

  it('every grid cell carries the ISO value it will emit', () => {
    const grid = buildJalaliMonthGrid(1405, 1)
    const first = grid.find((c) => c && c.day === 1)!
    const last = grid.find((c) => c && c.day === 31)!
    expect(first.iso).toBe('2026-03-21')
    expect(last.iso).toBe('2026-04-20')
  })
})

describe('Nowruz boundary', () => {
  it('crosses 1404/12/29 -> 1405/01/01', () => {
    expect(jalaliToISO(1404, 12, 29)).toBe('2026-03-20')
    expect(jalaliToISO(1405, 1, 1)).toBe('2026-03-21')

    // Consecutive Gregorian days, so the year rolls with no gap.
    const lastOf1404 = new Date('2026-03-20T12:00:00Z')
    const firstOf1405 = new Date('2026-03-21T12:00:00Z')
    expect(firstOf1405.getTime() - lastOf1404.getTime()).toBe(86_400_000)
  })

  it('gives Esfand 1404 twenty-nine days (not a leap year)', () => {
    const grid = buildJalaliMonthGrid(1404, 12).filter(Boolean)
    expect(grid).toHaveLength(29)
    expect(grid[grid.length - 1]!.day).toBe(29)
  })

  it('gives Esfand 1403 thirty days (leap year)', () => {
    const grid = buildJalaliMonthGrid(1403, 12).filter(Boolean)
    expect(grid).toHaveLength(30)
    expect(grid[grid.length - 1]!.iso).toBe('2025-03-20')
  })

  it('steps months across the year boundary', () => {
    expect(shiftJalaliMonth(1404, 12, 1)).toEqual({ year: 1405, month: 1 })
    expect(shiftJalaliMonth(1405, 1, -1)).toEqual({ year: 1404, month: 12 })
    expect(shiftJalaliMonth(1405, 1, -13)).toEqual({ year: 1403, month: 12 })
    expect(shiftJalaliMonth(1404, 6, 12)).toEqual({ year: 1405, month: 6 })
  })
})

describe('min-date enforcement, expressed in Jalali terms', () => {
  // Tomorrow is 1405/05/13 (2026-08-04).
  const MIN = '2026-08-04'

  it('disables Jalali days before the minimum', () => {
    expect(isJalaliDateDisabled(1405, 5, 12, MIN)).toBe(true) // 2026-08-03
    expect(isJalaliDateDisabled(1405, 5, 13, MIN)).toBe(false) // the minimum
    expect(isJalaliDateDisabled(1405, 5, 14, MIN)).toBe(false)
  })

  it('disables an entire earlier Jalali month', () => {
    const grid = buildJalaliMonthGrid(1405, 4, MIN)
    expect(grid.filter((c) => c && !c.disabled)).toHaveLength(0)
  })

  it('disables only the earlier part of the current month', () => {
    const grid = buildJalaliMonthGrid(1405, 5, MIN).filter(Boolean) as NonNullable<
      ReturnType<typeof buildJalaliMonthGrid>[number]
    >[]
    const enabled = grid.filter((c) => !c.disabled).map((c) => c.day)
    expect(enabled[0]).toBe(13)
    expect(grid.filter((c) => c.disabled).map((c) => c.day)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ])
  })

  it('enables everything in a later Jalali month', () => {
    const grid = buildJalaliMonthGrid(1405, 6, MIN)
    expect(grid.filter((c) => c && c.disabled)).toHaveLength(0)
  })

  it('disables nothing when no minimum is given', () => {
    // The routes page views past dates, so it passes no `min`.
    const grid = buildJalaliMonthGrid(1404, 4)
    expect(grid.filter((c) => c && c.disabled)).toHaveLength(0)
  })

  it('handles the min falling exactly on Nowruz', () => {
    expect(isJalaliDateDisabled(1404, 12, 29, '2026-03-21')).toBe(true)
    expect(isJalaliDateDisabled(1405, 1, 1, '2026-03-21')).toBe(false)
  })
})

describe('month grid layout', () => {
  it('pads so day 1 lands in its weekday column', () => {
    for (const month of [1, 5, 12]) {
      const lead = jalaliMonthStartWeekday(1405, month)
      const grid = buildJalaliMonthGrid(1405, month)
      expect(grid.slice(0, lead).every((c) => c === null)).toBe(true)
      expect(grid[lead]).toMatchObject({ day: 1 })
    }
  })

  it('starts the week on Saturday', () => {
    // 1405/01/01 is 2026-03-21, a Saturday -> column 0.
    expect(new Date('2026-03-21T12:00:00Z').getUTCDay()).toBe(6)
    expect(jalaliMonthStartWeekday(1405, 1)).toBe(0)
  })
})

describe('display formatting', () => {
  it('formats with Persian digits', () => {
    expect(formatJalaliISO('2026-08-01')).toBe('۱۴۰۵/۰۵/۱۰')
    expect(formatJalaliISO('2026-03-21')).toBe('۱۴۰۵/۰۱/۰۱')
  })

  it('formats long form with the Persian month name', () => {
    expect(formatJalaliLong('2026-08-01')).toBe('۱۰ مرداد ۱۴۰۵')
    expect(formatJalaliLong('2026-03-21')).toBe('۱ فروردین ۱۴۰۵')
  })

  it('never emits ASCII digits', () => {
    expect(formatJalaliISO('2026-08-04')).not.toMatch(/[0-9]/)
    expect(formatJalaliLong('2026-08-04')).not.toMatch(/[0-9]/)
  })

  it('has twelve month names in calendar order', () => {
    expect(PERSIAN_MONTHS).toHaveLength(12)
    expect(PERSIAN_MONTHS[0]).toBe('فروردین')
    expect(PERSIAN_MONTHS[11]).toBe('اسفند')
  })
})
