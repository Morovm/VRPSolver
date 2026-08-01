/**
 * Persian (Shamsi / Jalali) date utilities for Tehran, Iran.
 *
 * Two rules govern everything in this file:
 *
 * 1. Calendar conversion uses the Borkowski algorithm (the same 33-year leap
 *    cycle with break points that `jalaali-js` implements). It is exact for
 *    Jalali years 1178–3177, which covers every date this application can
 *    reasonably see. The naive "365 * year + leaps" arithmetic that used to
 *    live here is *not* equivalent and produced wrong results for every date.
 *
 * 2. All wall-clock reasoning happens in Asia/Tehran, never in UTC. Tehran is
 *    UTC+03:30, so a UTC-based "today" is wrong for the 3.5 hours after
 *    20:30 local — long enough for an evening dispatcher to file an order
 *    against a delivery date the optimizer will never look at. Iran abolished
 *    DST in 2022, but the offset is still resolved through `Intl` rather than
 *    hardcoded so historical dates stay correct.
 */

const TEHRAN_TZ = 'Asia/Tehran'

const MS_PER_DAY = 86_400_000

/** Persian month lengths: 6 x 31, 5 x 30, then 29 (30 in a leap year). */
const PERSIAN_MONTH_DAYS = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29]

/**
 * Jalali leap-cycle break points (Borkowski). Each entry starts a span whose
 * leap years follow a regular 33-year pattern.
 */
const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
  1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178,
]

const MIN_PERSIAN_YEAR = BREAKS[0] + 1
const MAX_PERSIAN_YEAR = BREAKS[BREAKS.length - 1] - 1

export interface PersianDate {
  year: number
  month: number
  day: number
}

/* ------------------------------------------------------------------ *
 * Integer helpers — truncating division, matching the reference impl. *
 * ------------------------------------------------------------------ */

const div = (a: number, b: number): number => Math.trunc(a / b)
const mod = (a: number, b: number): number => a - Math.trunc(a / b) * b

/* ------------------------------------------------------------------ *
 * Tehran wall-clock helpers                                           *
 * ------------------------------------------------------------------ */

const tehranFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: TEHRAN_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

interface CivilDateTime {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

/** The Gregorian wall-clock date/time in Tehran at the given instant. */
function tehranCivil(date: Date): CivilDateTime {
  const parts = tehranFormatter.formatToParts(date)
  const read = (type: string): number => {
    const part = parts.find((p) => p.type === type)
    if (!part) throw new Error(`Intl did not return a "${type}" part`)
    return Number(part.value)
  }
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    // Some ICU versions render midnight as "24" under hour12:false.
    hour: read('hour') % 24,
    minute: read('minute'),
    second: read('second'),
  }
}

/** Tehran's UTC offset, in milliseconds, at the given instant. */
function tehranOffsetMs(date: Date): number {
  const c = tehranCivil(date)
  const asIfUtc = Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second)
  const wholeSeconds = Math.floor(date.getTime() / 1000) * 1000
  return asIfUtc - wholeSeconds
}

/** The instant at which the given Tehran calendar day begins. */
function tehranMidnight(year: number, month: number, day: number): Date {
  const naive = Date.UTC(year, month - 1, day)
  // Iran has no DST, so a single correction is exact; for historical dates
  // the offset is still read from the instant itself rather than assumed.
  return new Date(naive - tehranOffsetMs(new Date(naive)))
}

/** Add (or subtract) whole calendar days, without touching the clock. */
function shiftCivilDays(
  year: number,
  month: number,
  day: number,
  days: number,
): { year: number; month: number; day: number } {
  const shifted = new Date(Date.UTC(year, month - 1, day) + days * MS_PER_DAY)
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  }
}

/* ------------------------------------------------------------------ *
 * Borkowski Jalali <-> Julian Day Number core                         *
 * ------------------------------------------------------------------ */

/**
 * Leap-year offset and the Gregorian date of Farvardin 1st for a Jalali year.
 * `leap` is the number of years elapsed since the last leap year (0 = leap).
 */
function jalaliCalendar(jy: number, withoutLeap: boolean) {
  if (jy < MIN_PERSIAN_YEAR || jy > MAX_PERSIAN_YEAR) {
    throw new RangeError(
      `Persian year ${jy} is outside the supported range ` +
        `${MIN_PERSIAN_YEAR}–${MAX_PERSIAN_YEAR}`,
    )
  }

  const gy = jy + 621
  let leapJ = -14
  let jp = BREAKS[0]
  let jump = 0
  let leap = 0

  for (let i = 1; i < BREAKS.length; i += 1) {
    const jm = BREAKS[i]
    jump = jm - jp
    if (jy < jm) break
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4)
    jp = jm
  }

  let n = jy - jp
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4)
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150
  const march = 20 + leapJ - leapG

  if (!withoutLeap) {
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33
    leap = mod(mod(n + 1, 33) - 1, 4)
    if (leap === -1) leap = 4
  }

  return { leap, gy, march }
}

/** Gregorian calendar date -> Julian Day Number. */
function gregorianToJdn(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752
  return d
}

/** Julian Day Number -> Gregorian calendar date. */
function jdnToGregorian(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908
  const i = div(mod(j, 1461), 4) * 5 + 308
  const gd = div(mod(i, 153), 5) + 1
  // March-based month wrap: Mar=3 … Dec=12, then Jan=1, Feb=2. The `12` is
  // load-bearing — the year correction below relies on Jan/Feb landing < 3.
  const gm = mod(div(i, 153), 12) + 1
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6)
  return { gy, gm, gd }
}

/** Jalali calendar date -> Julian Day Number. */
function persianToJdn(jy: number, jm: number, jd: number): number {
  const r = jalaliCalendar(jy, true)
  return (
    gregorianToJdn(r.gy, 3, r.march) +
    (jm - 1) * 31 -
    div(jm, 7) * (jm - 7) +
    jd -
    1
  )
}

/** Julian Day Number -> Jalali calendar date. */
function jdnToPersian(jdn: number): PersianDate {
  const gy = jdnToGregorian(jdn).gy
  let jy = gy - 621
  const r = jalaliCalendar(jy, false)
  const farvardinFirst = gregorianToJdn(gy, 3, r.march)

  let k = jdn - farvardinFirst
  if (k >= 0) {
    if (k <= 185) {
      // Farvardin–Shahrivar: six 31-day months.
      return { year: jy, month: 1 + div(k, 31), day: mod(k, 31) + 1 }
    }
    k -= 186
  } else {
    // Before Nowruz: still the previous Jalali year.
    jy -= 1
    k += 179
    if (r.leap === 1) k += 1
  }
  return { year: jy, month: 7 + div(k, 30), day: mod(k, 30) + 1 }
}

/* ------------------------------------------------------------------ *
 * Public calendar API                                                 *
 * ------------------------------------------------------------------ */

/** True when the Persian year has 366 days (Esfand has 30). */
export function isPersianLeapYear(year: number): boolean {
  return jalaliCalendar(year, false).leap === 0
}

/** Number of days in a given Persian month. */
export function persianMonthLength(year: number, month: number): number {
  if (month < 1 || month > 12) {
    throw new RangeError(`Persian month ${month} is out of range 1–12`)
  }
  if (month === 12) return isPersianLeapYear(year) ? 30 : 29
  return PERSIAN_MONTH_DAYS[month - 1]
}

/**
 * Convert a Gregorian `Date` to its Persian (Shamsi) calendar date.
 *
 * The instant is interpreted in Asia/Tehran, so this answers "what was the
 * Persian date in Tehran at that moment" regardless of the host timezone.
 */
export function gregorianToPersian(date: Date): PersianDate {
  const { year, month, day } = tehranCivil(date)
  return jdnToPersian(gregorianToJdn(year, month, day))
}

/**
 * Convert a Persian (Shamsi) calendar date to the `Date` at which that day
 * begins in Tehran.
 *
 * @throws RangeError if the date does not exist — e.g. 1404/12/30, since 1404
 *         is not a leap year.
 */
export function persianToGregorian(py: number, pm: number, pd: number): Date {
  if (!Number.isInteger(py) || !Number.isInteger(pm) || !Number.isInteger(pd)) {
    throw new RangeError(`Persian date ${py}/${pm}/${pd} must use integers`)
  }
  const maxDay = persianMonthLength(py, pm)
  if (pd < 1 || pd > maxDay) {
    throw new RangeError(
      `Persian date ${py}/${pm}/${pd} does not exist — month ${pm} of ${py} ` +
        `has ${maxDay} day(s)`,
    )
  }
  const { gy, gm, gd } = jdnToGregorian(persianToJdn(py, pm, pd))
  return tehranMidnight(gy, gm, gd)
}

/* ------------------------------------------------------------------ *
 * Formatting                                                          *
 * ------------------------------------------------------------------ */

/** ASCII digits -> Persian digits (U+06F0 block, offset 1728). */
export function toPersianDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) =>
    String.fromCharCode(d.charCodeAt(0) + 1728),
  )
}

/** Persian date as `1405/05/10`. */
export function formatPersianDate(date: Date): string {
  const { year, month, day } = gregorianToPersian(date)
  return `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`
}

/** Persian date in Persian digits, e.g. `۱۴۰۵/۰۵/۱۰`. */
export function formatPersianDateFull(date: Date): string {
  return toPersianDigits(formatPersianDate(date))
}

/** `HH:mm`, zero-padded. */
export function formatTimeInPersian(hour: number, minute = 0): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/* ------------------------------------------------------------------ *
 * "Today" / "tomorrow", anchored to Tehran                            *
 * ------------------------------------------------------------------ */

/** Today's Gregorian date in Tehran as `YYYY-MM-DD`. */
export function getDateAsString(date: Date = new Date()): string {
  const { year, month, day } = tehranCivil(date)
  return (
    `${String(year).padStart(4, '0')}-` +
    `${String(month).padStart(2, '0')}-` +
    `${String(day).padStart(2, '0')}`
  )
}

/**
 * Tomorrow's Gregorian date in Tehran as `YYYY-MM-DD`.
 *
 * Orders default to tomorrow, and this value is sent to the backend as
 * `delivery_date`, so it must agree with the dispatcher's local calendar.
 */
export function getTomorrowGregorian(): string {
  const today = tehranCivil(new Date())
  const t = shiftCivilDays(today.year, today.month, today.day, 1)
  return (
    `${String(t.year).padStart(4, '0')}-` +
    `${String(t.month).padStart(2, '0')}-` +
    `${String(t.day).padStart(2, '0')}`
  )
}

/** Tomorrow's Persian date in Tehran, e.g. `1405/05/11`. */
export function getTomorrowPersian(): string {
  const today = tehranCivil(new Date())
  const t = shiftCivilDays(today.year, today.month, today.day, 1)
  const { year, month, day } = jdnToPersian(gregorianToJdn(t.year, t.month, t.day))
  return `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`
}
