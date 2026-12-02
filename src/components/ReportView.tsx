import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Transaction } from '../db/database';
import { LABEL_COLORS } from '../lib/labels';
import {
  DateRange,
  MONTHS_SHORT,
  allTimeRange,
  currentMonthRange,
  lastMonthRange,
  monthRange,
  sameRange,
} from '../lib/dateRange';
import { theme } from '../lib/theme';
import { buildLabelRows, buildMonthRows } from '../lib/reportTotals';
import RangePickerModal from './RangePickerModal';

function money(n: number) {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export default function ReportView({ transactions }: { transactions: Transaction[] }) {
  const [range, setRange] = useState<DateRange>(() => currentMonthRange());
  const [pickerOpen, setPickerOpen] = useState(false);

  const quickRanges = useMemo(
    () => [currentMonthRange(), lastMonthRange(), allTimeRange()],
    []
  );
  const rows = useMemo(() => buildLabelRows(transactions, range), [transactions, range]);
  const monthRows = useMemo(
    () => buildMonthRows(transactions, range),
    [transactions, range]
  );
  const largestMonth = monthRows.reduce((m, r) => Math.max(m, r.total), 0);

  const grandTotal = rows.reduce((s, r) => s + r.total, 0);
  const largest = rows.reduce((m, r) => Math.max(m, r.total), 0);
  const txnCount = rows.reduce((s, r) => s + r.count, 0);

  const apply = (next: DateRange) => {
    setRange(next);
    setPickerOpen(false);
  };

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.periodRow}>
          {quickRanges.map((r) => {
            const active = sameRange(r, range);
            return (
              <Pressable
                key={r.label}
                onPress={() => setRange(r)}
                style={[styles.periodBtn, active && styles.periodBtnActive]}
              >
                <Text style={[styles.periodText, active && styles.periodTextActive]}>
                  {r.label}
                </Text>
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => setPickerOpen(true)}
            style={[styles.periodBtn, styles.pickBtn]}
          >
            <Text style={styles.pickText}>Pick ▾</Text>
          </Pressable>
        </View>

        <Pressable style={styles.rangeChip} onPress={() => setPickerOpen(true)}>
          <Text style={styles.rangeChipText}>{range.label}</Text>
          <Text style={styles.rangeChipHint}>change</Text>
        </Pressable>

        <Text style={styles.totalLabel}>TOTAL SPENT</Text>
        <Text style={styles.totalValue}>{money(grandTotal)}</Text>
        {txnCount > 0 ? (
          <Text style={styles.totalMeta}>
            {txnCount} {txnCount === 1 ? 'transaction' : 'transactions'}
          </Text>
        ) : null}

        <View style={styles.spacer} />

        {rows.length === 0 ? (
          <Text style={styles.empty}>
            {range.kind === 'all'
              ? 'No spending recorded yet.'
              : `No spending recorded for ${range.label}.`}
          </Text>
        ) : (
          rows.map((row) => {
            const color = row.label ? LABEL_COLORS[row.label] : theme.faint;
            const share = grandTotal > 0 ? (row.total / grandTotal) * 100 : 0;
            const barWidth = largest > 0 ? (row.total / largest) * 100 : 0;
            return (
              <View key={row.label ?? 'untagged'} style={styles.row}>
                <View style={styles.rowTop}>
                  <Text style={[styles.rowLabel, { color }]}>{row.label ?? 'Untagged'}</Text>
                  <Text style={styles.rowAmount}>{money(row.total)}</Text>
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${barWidth}%`, backgroundColor: color }]} />
                </View>
                <Text style={styles.rowMeta}>
                  {share.toFixed(0)}% · {row.count} {row.count === 1 ? 'txn' : 'txns'}
                </Text>
              </View>
            );
          })
        )}

        {monthRows.length > 1 ? (
          <View style={styles.monthSection}>
            <Text style={styles.sectionHeading}>BY MONTH</Text>
            <Text style={styles.sectionHint}>Tap a month to open its report</Text>

            {monthRows.map((row) => {
              const barWidth = largestMonth > 0 ? (row.total / largestMonth) * 100 : 0;
              const share = grandTotal > 0 ? (row.total / grandTotal) * 100 : 0;
              return (
                <Pressable
                  key={`${row.year}-${row.month}`}
                  onPress={() => setRange(monthRange(row.year, row.month))}
                  style={({ pressed }) => [styles.row, pressed && styles.monthRowPressed]}
                >
                  <View style={styles.rowTop}>
                    <Text style={styles.monthName}>
                      {MONTHS_SHORT[row.month]} {row.year}
                    </Text>
                    <Text style={styles.rowAmount}>{money(row.total)}</Text>
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, styles.monthBar, { width: `${barWidth}%` }]} />
                  </View>
                  <Text style={styles.rowMeta}>
                    {share.toFixed(0)}% · {row.count} {row.count === 1 ? 'txn' : 'txns'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </ScrollView>

      {pickerOpen ? (
        <RangePickerModal
          visible
          initial={range}
          onApply={apply}
          onClose={() => setPickerOpen(false)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 40 },
  periodRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  periodBtn: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.border,
  },
  periodBtnActive: { borderColor: theme.text },
  periodText: { color: theme.faint, fontSize: 12, fontWeight: '600' },
  periodTextActive: { color: theme.text },
  pickBtn: { backgroundColor: theme.card },
  pickText: { color: theme.text, fontSize: 12, fontWeight: '700' },
  rangeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.card,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 22,
  },
  rangeChipText: { color: theme.text, fontSize: 14, fontWeight: '700' },
  rangeChipHint: { color: theme.faint, fontSize: 11.5, fontWeight: '600' },
  totalLabel: { color: theme.subtext, fontSize: 11, fontWeight: '600', letterSpacing: 1 },
  totalValue: { color: theme.text, fontSize: 32, fontWeight: '800', marginTop: 4 },
  totalMeta: { color: theme.faint, fontSize: 12, marginTop: 6 },
  spacer: { height: 26 },
  row: { marginBottom: 20 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  rowLabel: { fontSize: 14, fontWeight: '700' },
  rowAmount: { color: theme.text, fontSize: 15, fontWeight: '700' },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.card,
    marginTop: 8,
    overflow: 'hidden',
  },
  barFill: { height: 6, borderRadius: 3 },
  rowMeta: { color: theme.faint, fontSize: 11, marginTop: 6 },
  empty: { color: theme.faint, textAlign: 'center', marginTop: 40 },
  monthSection: {
    marginTop: 14,
    paddingTop: 22,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  sectionHeading: { color: theme.subtext, fontSize: 11, fontWeight: '600', letterSpacing: 1 },
  sectionHint: { color: theme.faint, fontSize: 11.5, marginTop: 5, marginBottom: 18 },
  monthRowPressed: { opacity: 0.55 },
  monthName: { color: theme.text, fontSize: 14, fontWeight: '700' },
  monthBar: { backgroundColor: theme.subtext },
});
