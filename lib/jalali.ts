/**
 * Jalali calendar helpers for the date picker UI.
 *
 * Pure functions only — no React — so the calendar arithmetic can be tested
 * directly. Values crossing into the app are always Gregorian ISO
 * (`YYYY-MM-DD`), because that is what the backend stores and expects.
 */

import {
  getDateAsString,
  gregorianToPersian,
  persianMonthLength,
  persianToGregorian,
  toPersianDigits,
  type PersianDate,
} from './date-utils'

export const PERSIAN_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
] as const

/** Persian week starts on Saturday. */
export const PERSIAN_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const

/**
 * Gregorian ISO `YYYY-MM-DD` -> Jalali date.
 *
 * The ISO string is anchored at 12:00 UTC so that reading it back in Tehran
 * (UTC+03:30) always lands on the same calendar day, whatever the host zone.
 */
export function isoToJalali(iso: string): PersianDate {
  const [y, m, d] = iso.split('-').map(Number)
  return gregorianToPersian(new Date(Date.UTC(y, m - 1, d, 12)))
}

/** Jalali date -> Gregorian ISO `YYYY-MM-DD`. */
export function jalaliToISO(year: number, month: number, day: number): string {
  return getDateAsString(persianToGregorian(year, month, day))
}

/**
 * Column index (0 = Saturday) of the first day of a Jalali month.
 *
 * `getUTCDay()` returns 0 for Sunday; shifting by one puts Saturday first,
 * matching the Persian week.
 */
export function jalaliMonthStartWeekday(year: number, month: number): number {
  const [gy, gm, gd] = jalaliToISO(year, month, 1).split('-').map(Number)
  return (new Date(Date.UTC(gy, gm - 1, gd)).getUTCDay() + 1) % 7
}

/**
 * True when a Jalali date falls before `minISO`.
 *
 * ISO dates are zero-padded and fixed-width, so lexicographic comparison is
 * the same as chronological comparison.
 */
export function isJalaliDateDisabled(
  year: number,
  month: number,
  day: number,
  minISO?: string,
): boolean {
  if (!minISO) return false
  return jalaliToISO(year, month, day) < minISO
}

export interface JalaliDayCell {
  day: number
  iso: string
  disabled: boolean
}

/**
 * Cells for one Jalali month, padded with leading nulls so day 1 lands in the
 * correct weekday column.
 */
export function buildJalaliMonthGrid(
  year: number,
  month: number,
  minISO?: string,
): Array<JalaliDayCell | null> {
  const cells: Array<JalaliDayCell | null> = []
  const lead = jalaliMonthStartWeekday(year, month)
  for (let i = 0; i < lead; i += 1) cells.push(null)

  const length = persianMonthLength(year, month)
  for (let day = 1; day <= length; day += 1) {
    cells.push({
      day,
      iso: jalaliToISO(year, month, day),
      disabled: isJalaliDateDisabled(year, month, day, minISO),
    })
  }
  return cells
}

/** Step a Jalali year/month pair by whole months. */
export function shiftJalaliMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const zero = year * 12 + (month - 1) + delta
  return { year: Math.floor(zero / 12), month: (zero % 12) + 1 }
}

/** `۱۴۰۵/۰۵/۱۰` */
export function formatJalaliISO(iso: string): string {
  const { year, month, day } = isoToJalali(iso)
  return toPersianDigits(
    `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`,
  )
}

/** `۱۰ مرداد ۱۴۰۵` — friendlier for read-only display. */
export function formatJalaliLong(iso: string): string {
  const { year, month, day } = isoToJalali(iso)
  return `${toPersianDigits(day)} ${PERSIAN_MONTHS[month - 1]} ${toPersianDigits(year)}`
}
