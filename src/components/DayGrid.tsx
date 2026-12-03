import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  MONTHS_SHORT,
  WEEKDAYS_SHORT,
  daysInMonth,
  firstWeekdayOfMonth,
  startOfDay,
} from '../lib/dateRange';
import { theme } from '../lib/theme';

/** A single-date calendar. Days after `maxDate` cannot be chosen. */
export default function DayGrid({
  year,
  month,
  selected,
  maxDate,
  onStep,
  onSelect,
}: {
  year: number;
  month: number;
  selected: number | null;
  maxDate: number;
  onStep: (delta: number) => void;
  onSelect: (ms: number) => void;
}) {
  const lead = firstWeekdayOfMonth(year, month);
  const total = daysInMonth(year, month);
  const cells: (number | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: total }, (_, i) => new Date(year, month, i + 1).getTime()),
  ];
  const maxDay = startOfDay(maxDate);
  const atMaxMonth =
    year === new Date(maxDate).getFullYear() && month === new Date(maxDate).getMonth();
  const selectedDay = selected === null ? null : startOfDay(selected);

  return (
    <View>
      <View style={styles.navRow}>
        <Pressable hitSlop={12} onPress={() => onStep(-1)} style={styles.navBtn}>
          <Text style={styles.navText}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.navTitle}>
          {MONTHS_SHORT[month]} {year}
        </Text>
        <Pressable
          hitSlop={12}
          onPress={() => !atMaxMonth && onStep(1)}
          style={[styles.navBtn, atMaxMonth && styles.navBtnDisabled]}
        >
          <Text style={styles.navText}>{'›'}</Text>
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS_SHORT.map((d, i) => (
          <Text key={i} style={styles.weekday}>
            {d}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((ms, i) => {
          if (ms === null) return <View key={`pad-${i}`} style={styles.cell} />;
          const future = ms > maxDay;
          const isSelected = selectedDay !== null && ms === selectedDay;
          return (
            <Pressable
              key={ms}
              disabled={future}
              onPress={() => onSelect(ms)}
              style={styles.cell}
            >
              <View style={[styles.inner, isSelected && styles.innerSelected]}>
                <Text
                  style={[
                    styles.dayText,
                    isSelected && styles.dayTextSelected,
                    future && styles.dayTextDisabled,
                  ]}
                >
                  {new Date(ms).getDate()}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnDisabled: { opacity: 0.25 },
  navText: { color: theme.text, fontSize: 17, fontWeight: '700', lineHeight: 21 },
  navTitle: { color: theme.text, fontSize: 14.5, fontWeight: '700' },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekday: {
    width: '14.28%',
    textAlign: 'center',
    color: theme.faint,
    fontSize: 11,
    fontWeight: '700',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.28%', aspectRatio: 1, padding: 2 },
  inner: { flex: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  innerSelected: { backgroundColor: theme.text },
  dayText: { color: theme.text, fontSize: 13, fontWeight: '600' },
  dayTextSelected: { color: theme.bg },
  dayTextDisabled: { color: theme.faint },
});
