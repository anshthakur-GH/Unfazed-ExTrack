import { DateRange, isInRange } from './dateRange';
import { LABELS } from './labels';

/** The shape the totals need — a timestamp, an amount, a label and a direction. */
export interface Spend {
  amount: number;
  postedAt: number;
  label: string | null;
  type: string;
}

/**
 * Reports are about money going out. An entry marked as a credit stays in the
 * database and stays visible in the app, but never counts towards spending.
 */
export function isSpending(t: Spend): boolean {
  return t.type === 'debit';
}

export interface LabelRow {
  /** A plain string, not a known Label: data may carry labels this build never defined. */
  label: string | null;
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
  const totals = new Map<string | null, LabelRow>();

  for (const t of items) {
    if (!isSpending(t) || !isInRange(t.postedAt, range)) continue;
    const key = t.label ?? null;
    const row = totals.get(key) ?? { label: key, total: 0, count: 0 };
    row.total += t.amount;
    row.count += 1;
    totals.set(key, row);
  }

  const bySpend = (a: LabelRow, b: LabelRow) => b.total - a.total;

  // Labels this build knows, by spend.
  const known = LABELS.map((l) => totals.get(l)).filter((r): r is LabelRow => !!r);
  known.sort(bySpend);

  // Anything tagged with a label this build does not define — data from another
  // version, say. It is real spending and has to be reported, not silently dropped:
  // leaving it out made the report disagree with the headline totals.
  const foreign = [...totals.values()].filter(
    (r) => r.label !== null && !(LABELS as string[]).includes(r.label)
  );
  foreign.sort(bySpend);

  // Untagged last — it is a gap in the data, not a category.
  const untagged = totals.get(null);
  const rows = [...known, ...foreign];
  return untagged ? [...rows, untagged] : rows;
}

/** Spend per calendar month inside the range, newest first. */
export function buildMonthRows<T extends Spend>(items: T[], range: DateRange): MonthRow[] {
  const months = new Map<string, MonthRow>();

  for (const t of items) {
    if (!isSpending(t) || !isInRange(t.postedAt, range)) continue;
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
    if (isSpending(t) && isInRange(t.postedAt, range)) total += t.amount;
  }
  return total;
}
