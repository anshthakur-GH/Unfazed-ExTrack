export type RangeKind = 'month' | 'dates' | 'all';

export interface DateRange {
  kind: RangeKind;
  /** Inclusive start, ms since epoch. */
  start: number;
  /** Exclusive end, ms since epoch. */
  end: number;
  label: string;
}

export const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const WEEKDAYS_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const FOREVER = Number.MAX_SAFE_INTEGER;
// "All time" has to mean every row, including anything carrying a junk or pre-epoch
// timestamp. Starting at 0 would quietly drop those from the report while the home
// screen still counted them, so the two totals could disagree with no way to see why.
const BEGINNING = Number.MIN_SAFE_INTEGER;

export function startOfDay(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function endOfDayExclusive(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/** Weekday (0 = Sunday) the 1st of the month falls on. */
export function firstWeekdayOfMonth(year: number, month: number): number {
  return new Date(year, month, 1).getDay();
}

export function monthRange(year: number, month: number): DateRange {
  const now = new Date();
  const isCurrent = year === now.getFullYear() && month === now.getMonth();
  const isLast =
    new Date(year, month + 1, 1).getTime() ===
    new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  return {
    kind: 'month',
    start: new Date(year, month, 1).getTime(),
    end: new Date(year, month + 1, 1).getTime(),
    label: isCurrent
      ? 'This month'
      : isLast
        ? 'Last month'
        : `${MONTHS_SHORT[month]} ${year}`,
  };
}

export function currentMonthRange(): DateRange {
  const now = new Date();
  return monthRange(now.getFullYear(), now.getMonth());
}

export function lastMonthRange(): DateRange {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return monthRange(d.getFullYear(), d.getMonth());
}

export function allTimeRange(): DateRange {
  return { kind: 'all', start: BEGINNING, end: FOREVER, label: 'All time' };
}

function formatDay(ms: number, withYear: boolean): string {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}${withYear ? ` ${d.getFullYear()}` : ''}`;
}

/** A range covering whole days, from the day of `from` through the day of `to`. */
export function datesRange(from: number, to: number): DateRange {
  const [a, b] = from <= to ? [from, to] : [to, from];
  const start = startOfDay(a);
  const end = endOfDayExclusive(b);
  const sameYear = new Date(a).getFullYear() === new Date(b).getFullYear();
  const label =
    start === startOfDay(b)
      ? formatDay(a, true)
      : `${formatDay(a, !sameYear)} \u2013 ${formatDay(b, true)}`;
  return { kind: 'dates', start, end, label };
}

export function isInRange(ms: number, range: DateRange): boolean {
  return ms >= range.start && ms < range.end;
}

export function sameRange(a: DateRange, b: DateRange): boolean {
  return a.start === b.start && a.end === b.end;
}
