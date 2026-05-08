/**
 * Persian (Shamsi) Date Utilities for Tehran, Iran
 */

const GREGORIAN_EPOCH = 1948439.5
const PERSIAN_EPOCH = 1948321

/**
 * Convert Gregorian date to Persian (Shamsi) date
 */
export function gregorianToPersian(date: Date): { year: number; month: number; day: number } {
  const gy = date.getFullYear()
  const gm = date.getMonth() + 1
  const gd = date.getDate()

  let g_d_n = 365 * gy + Math.floor((gy + 3) / 4) - Math.floor((gy + 99) / 100) + Math.floor((gy + 399) / 400) + gd

  let j_d_n = g_d_n - 79

  let j_y = -1600
  let jump = Math.floor(j_d_n / 146097)
  j_y += 400 * jump
  j_d_n %= 146097

  let leap = true
  if (j_d_n >= 36525) {
    j_d_n--
    jump = Math.floor(j_d_n / 36524)
    j_y += 100 * jump
    j_d_n %= 36524

    if (j_d_n >= 365) {
      j_d_n++
    }
    leap = false
  }

  jump = Math.floor(j_d_n / 1461)
  j_y += 4 * jump
  j_d_n %= 1461

  if (leap) {
    if (j_d_n >= 366) {
      j_d_n--
      jump = Math.floor(j_d_n / 365)
      j_y += jump
      j_d_n = (j_d_n % 365) + 1
    }
  } else {
    jump = Math.floor(j_d_n / 365)
    j_y += jump
    j_d_n = (j_d_n % 365) + 1
  }

  let j_m = 1
  const month_days = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 29, 30]

  for (let i = 0; i < 12; i++) {
    let v = month_days[i]
    if (i === 11 && !((j_y % 4 === 0 && j_y % 100 !== 0) || j_y % 400 === 0)) {
      v = 29
    }
    if (j_d_n <= v) break
    j_d_n -= v
    j_m++
  }

  return {
    year: j_y,
    month: j_m,
    day: j_d_n,
  }
}

/**
 * Convert Persian date to Gregorian
 */
export function persianToGregorian(py: number, pm: number, pd: number): Date {
  let j_y = py
  let j_m = pm
  let j_d = pd

  let total_days =
    365 * j_y +
    Math.floor(j_y / 33) * 8 +
    Math.floor((j_y % 33 + 3) / 4) +
    (j_m < 7 ? (j_m - 1) * 31 : (j_m - 7) * 30 + 186) +
    j_d

  let gy = 400 * Math.floor(total_days / 146097)
  total_days %= 146097

  let leap = true
  if (total_days >= 36525) {
    total_days--
    gy += 100 * Math.floor(total_days / 36524)
    total_days %= 36524

    if (total_days >= 365) {
      total_days++
    }
    leap = false
  }

  gy += 4 * Math.floor(total_days / 1461)
  total_days %= 1461

  if (leap) {
    if (total_days >= 366) {
      total_days--
      gy += Math.floor(total_days / 365)
      total_days = (total_days % 365) + 1
    }
  } else {
    gy += Math.floor(total_days / 365)
    total_days = (total_days % 365) + 1
  }

  const MONTHS: Record<number, number> = {
    0: 31, 1: 28, 2: 31, 3: 30, 4: 31, 5: 30, 6: 31, 7: 31, 8: 30, 9: 31, 10: 30, 11: 31,
  }

  if ((gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0) {
    MONTHS[1] = 29
  }

  let gm = 1
  let gd = total_days
  for (const [k, v] of Object.entries(MONTHS)) {
    if (gd <= v) break
    gd -= v
    gm++
  }

  return new Date(gy, gm - 1, gd)
}

/**
 * Format Persian date
 */
export function formatPersianDate(date: Date): string {
  const { year, month, day } = gregorianToPersian(date)
  return `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`
}

/**
 * Get tomorrow's date in Persian format
 */
export function getTomorrowPersian(): string {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  return formatPersianDate(tomorrow)
}

/**
 * Get today's date in Gregorian format (YYYY-MM-DD)
 * But tomorrow's date since most orders are for tomorrow
 */
export function getTomorrowGregorian(): string {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  return tomorrow.toISOString().split('T')[0]
}

/**
 * Format time for display (Tehran timezone)
 */
export function formatTimeInPersian(hour: number, minute: number = 0): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/**
 * Get Gregorian date in YYYY-MM-DD format
 */
export function getDateAsString(date: Date = new Date()): string {
  return date.toISOString().split('T')[0]
}

/**
 * Format Persian date for display (e.g., "۱۴۰۵/۱۲/۰۶")
 */
export function formatPersianDateFull(date: Date): string {
  const { year, month, day } = gregorianToPersian(date)
  const persianDigits = (n: number) => {
    return String(n)
      .replace(/\d/g, (d) => String(parseInt(d) + 1728)) // Unicode Persian digits
  }
  return `${persianDigits(year)}/${persianDigits(month).padStart(2, '۰')}/${persianDigits(day).padStart(2, '۰')}`
}
