import { DateRange, isInRange } from './dateRange';
import { Label, LABELS } from './labels';

/** The shape the totals need — anything with a timestamp, an amount and a label. */
export interface Spend {
  amount: number;
  postedAt: number;
  label: string | null;
}

export interface LabelRow {
  label: Label | null;
  total: number;
  count: number;
}

export interface MonthRow {
  year: number;
  month: number;
  total: number;
  count: number;
}

export function buildLabelRows<T extends Spend>(items: T[], range: DateRange): LabelRow[] {
  const totals = new Map<Label | null, LabelRow>();

  for (const t of items) {
    if (!isInRange(t.postedAt, range)) continue;
    const key = (t.label as Label | null) ?? null;
    const row = totals.get(key) ?? { label: key, total: 0, count: 0 };
    row.total += t.amount;
    row.count += 1;
    totals.set(key, row);
  }

  // Tagged labels first by spend, untagged last — it is a gap in the data, not a category.
  const tagged = LABELS.map((l) => totals.get(l)).filter((r): r is LabelRow => !!r);
  tagged.sort((a, b) => b.total - a.total);
  const untagged = totals.get(null);
  return untagged ? [...tagged, untagged] : tagged;
}

/** Spend per calendar month inside the range, newest first. */
export function buildMonthRows<T extends Spend>(items: T[], range: DateRange): MonthRow[] {
  const months = new Map<string, MonthRow>();

  for (const t of items) {
    if (!isInRange(t.postedAt, range)) continue;
    const d = new Date(t.postedAt);
    const year = d.getFullYear();
    const month = d.getMonth();
    const key = `${year}-${month}`;
    const row = months.get(key) ?? { year, month, total: 0, count: 0 };
    row.total += t.amount;
    row.count += 1;
    months.set(key, row);
  }

  return [...months.values()].sort((a, b) => b.year - a.year || b.month - a.month);
}

/** Total spend inside a range. The single definition every headline figure uses. */
export function sumSpend<T extends Spend>(items: T[], range: DateRange): number {
  let total = 0;
  for (const t of items) {
    if (isInRange(t.postedAt, range)) total += t.amount;
  }
  return total;
}
