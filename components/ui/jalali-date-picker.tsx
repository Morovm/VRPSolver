'use client'

/**
 * Jalali (Shamsi) date picker.
 *
 * The operator only ever sees Jalali dates in Persian digits. The value
 * crossing the component boundary is always a Gregorian ISO date
 * (`YYYY-MM-DD`), because that is what the backend stores and expects — the
 * conversion happens entirely here, client-side, via lib/date-utils.
 *
 * The calendar arithmetic lives in lib/jalali.ts so it can be tested without
 * rendering React.
 */

import * as React from 'react'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { toPersianDigits } from '@/lib/date-utils'
import {
  buildJalaliMonthGrid,
  formatJalaliLong,
  isoToJalali,
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS_SHORT,
  shiftJalaliMonth,
  type JalaliDayCell,
} from '@/lib/jalali'

// Re-exported so callers can pull the picker and its formatters from one place.
export {
  buildJalaliMonthGrid,
  formatJalaliISO,
  formatJalaliLong,
  isJalaliDateDisabled,
  isoToJalali,
  jalaliToISO,
  PERSIAN_MONTHS,
} from '@/lib/jalali'

export interface JalaliDatePickerProps {
  /** Gregorian ISO date, `YYYY-MM-DD`. */
  value: string
  /** Receives a Gregorian ISO date, `YYYY-MM-DD`. */
  onChange: (iso: string) => void
  /** Earliest selectable date, Gregorian ISO. */
  min?: string
  id?: string
  className?: string
  disabled?: boolean
}

export function JalaliDatePicker({
  value,
  onChange,
  min,
  id,
  className,
  disabled,
}: JalaliDatePickerProps) {
  const [open, setOpen] = React.useState(false)

  const selected = React.useMemo(() => {
    try {
      return isoToJalali(value)
    } catch {
      return null
    }
  }, [value])

  // Which month the calendar is currently showing.
  const [view, setView] = React.useState(() =>
    selected ? { year: selected.year, month: selected.month } : { year: 1404, month: 1 },
  )

  // Re-centre when the selected date changes from outside.
  const selYear = selected?.year
  const selMonth = selected?.month
  React.useEffect(() => {
    if (selYear && selMonth) setView({ year: selYear, month: selMonth })
  }, [selYear, selMonth])

  const cells = React.useMemo(
    () => buildJalaliMonthGrid(view.year, view.month, min),
    [view.year, view.month, min],
  )

  const handleSelect = (cell: JalaliDayCell) => {
    if (cell.disabled) return
    onChange(cell.iso)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            'w-full justify-between font-normal',
            !selected && 'text-muted-foreground',
            className,
          )}
        >
          <span>{selected ? formatJalaliLong(value) : 'انتخاب تاریخ'}</span>
          <CalendarIcon className="h-4 w-4 opacity-60" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-auto p-3" align="start">
        {/* In RTL the "next" chevron points left. */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            aria-label="ماه بعد"
            onClick={() => setView((v) => shiftJalaliMonth(v.year, v.month, 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="text-sm font-medium">
            {PERSIAN_MONTHS[view.month - 1]} {toPersianDigits(view.year)}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            aria-label="ماه قبل"
            onClick={() => setView((v) => shiftJalaliMonth(v.year, v.month, -1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-1">
          {PERSIAN_WEEKDAYS_SHORT.map((d) => (
            <div
              key={d}
              className="h-8 w-8 flex items-center justify-center text-xs text-muted-foreground"
            >
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell, i) => {
            if (!cell) return <div key={`pad-${i}`} className="h-8 w-8" />
            const isSelected = cell.iso === value
            return (
              <button
                key={cell.iso}
                type="button"
                disabled={cell.disabled}
                onClick={() => handleSelect(cell)}
                aria-label={formatJalaliLong(cell.iso)}
                aria-current={isSelected ? 'date' : undefined}
                className={cn(
                  'h-8 w-8 rounded-md text-sm transition-colors',
                  'hover:bg-accent hover:text-accent-foreground',
                  'disabled:opacity-30 disabled:pointer-events-none',
                  isSelected &&
                    'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground',
                )}
              >
                {toPersianDigits(cell.day)}
              </button>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}
