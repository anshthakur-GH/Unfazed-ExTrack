import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  DateRange,
  MONTHS_SHORT,
  WEEKDAYS_SHORT,
  allTimeRange,
  datesRange,
  daysInMonth,
  firstWeekdayOfMonth,
  monthRange,
  startOfDay,
} from '../lib/dateRange';
import { theme } from '../lib/theme';

type Mode = 'month' | 'dates';

export default function RangePickerModal({
  visible,
  initial,
  onApply,
  onClose,
}: {
  visible: boolean;
  initial: DateRange;
  onApply: (range: DateRange) => void;
  onClose: () => void;
}) {
  const today = new Date();
  const anchor = new Date(initial.kind === 'all' ? today.getTime() : initial.start);

  const [mode, setMode] = useState<Mode>(initial.kind === 'dates' ? 'dates' : 'month');
  const [year, setYear] = useState(anchor.getFullYear());
  const [cursor, setCursor] = useState({ y: anchor.getFullYear(), m: anchor.getMonth() });
  const [from, setFrom] = useState<number | null>(initial.kind === 'dates' ? initial.start : null);
  const [to, setTo] = useState<number | null>(
    initial.kind === 'dates' ? startOfDay(initial.end - 1) : null
  );

  const todayStart = startOfDay(today.getTime());

  const pickDay = (ms: number) => {
    // First tap sets the start, second tap closes the range, a third starts over.
    if (from === null || to !== null) {
      setFrom(ms);
      setTo(null);
      return;
    }
    if (ms < from) {
      setTo(from);
      setFrom(ms);
    } else {
      setTo(ms);
    }
  };

  const applyDates = () => {
    if (from === null) return;
    onApply(datesRange(from, to ?? from));
  };

  const monthGrid = () => {
    const isThisYear = year === today.getFullYear();
    return (
      <>
        <View style={styles.navRow}>
          <Pressable hitSlop={12} onPress={() => setYear(year - 1)} style={styles.navBtn}>
            <Text style={styles.navText}>{'‹'}</Text>
          </Pressable>
          <Text style={styles.navTitle}>{year}</Text>
          <Pressable
            hitSlop={12}
            onPress={() => !isThisYear && setYear(year + 1)}
            style={[styles.navBtn, isThisYear && styles.navBtnDisabled]}
          >
            <Text style={styles.navText}>{'›'}</Text>
          </Pressable>
        </View>

        <View style={styles.monthGrid}>
          {MONTHS_SHORT.map((name, m) => {
            const future = isThisYear && m > today.getMonth();
            const selected =
              initial.kind === 'month' && initial.start === new Date(year, m, 1).getTime();
            return (
              <Pressable
                key={name}
                disabled={future}
                onPress={() => onApply(monthRange(year, m))}
                style={[styles.monthCell, selected && styles.cellSelected, future && styles.cellDisabled]}
              >
                <Text
                  style={[
                    styles.monthText,
                    selected && styles.textSelected,
                    future && styles.textDisabled,
                  ]}
                >
                  {name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable style={styles.secondaryBtn} onPress={() => onApply(allTimeRange())}>
          <Text style={styles.secondaryText}>All time</Text>
        </Pressable>
      </>
    );
  };

  const dayGrid = () => {
    const { y, m } = cursor;
    const lead = firstWeekdayOfMonth(y, m);
    const total = daysInMonth(y, m);
    const cells: (number | null)[] = [
      ...Array.from({ length: lead }, () => null),
      ...Array.from({ length: total }, (_, i) => new Date(y, m, i + 1).getTime()),
    ];
    const atCurrentMonth = y === today.getFullYear() && m === today.getMonth();

    const step = (delta: number) => {
      const d = new Date(y, m + delta, 1);
      setCursor({ y: d.getFullYear(), m: d.getMonth() });
    };

    return (
      <>
        <View style={styles.navRow}>
          <Pressable hitSlop={12} onPress={() => step(-1)} style={styles.navBtn}>
            <Text style={styles.navText}>{'‹'}</Text>
          </Pressable>
          <Text style={styles.navTitle}>
            {MONTHS_SHORT[m]} {y}
          </Text>
          <Pressable
            hitSlop={12}
            onPress={() => !atCurrentMonth && step(1)}
            style={[styles.navBtn, atCurrentMonth && styles.navBtnDisabled]}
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

        <View style={styles.dayGrid}>
          {cells.map((ms, i) => {
            if (ms === null) return <View key={`pad-${i}`} style={styles.dayCell} />;
            const future = ms > todayStart;
            const isFrom = from !== null && ms === from;
            const isTo = to !== null && ms === to;
            const inside = from !== null && to !== null && ms > from && ms < to;
            const endpoint = isFrom || isTo;
            return (
              <Pressable key={ms} disabled={future} onPress={() => pickDay(ms)} style={styles.dayCell}>
                <View style={[styles.dayInner, inside && styles.dayInside, endpoint && styles.cellSelected]}>
                  <Text
                    style={[
                      styles.dayText,
                      endpoint && styles.textSelected,
                      future && styles.textDisabled,
                    ]}
                  >
                    {new Date(ms).getDate()}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.hint}>
          {from === null
            ? 'Tap a start date'
            : to === null
              ? 'Tap an end date, or apply for this single day'
              : datesRange(from, to).label}
        </Text>

        <Pressable
          style={[styles.primaryBtn, from === null && styles.primaryBtnDisabled]}
          disabled={from === null}
          onPress={applyDates}
        >
          <Text style={styles.primaryText}>Apply</Text>
        </Pressable>
      </>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={10}>
            <Text style={styles.closeText}>{'✕'}</Text>
          </Pressable>

          <Text style={styles.heading}>Report period</Text>

          <View style={styles.modeRow}>
            {(['month', 'dates'] as Mode[]).map((m) => (
              <Pressable
                key={m}
                onPress={() => setMode(m)}
                style={[styles.modeBtn, mode === m && styles.modeBtnActive]}
              >
                <Text style={[styles.modeText, mode === m && styles.modeTextActive]}>
                  {m === 'month' ? 'By month' : 'By date'}
                </Text>
              </Pressable>
            ))}
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {mode === 'month' ? monthGrid() : dayGrid()}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    backgroundColor: theme.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 20,
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  closeText: { color: theme.subtext, fontSize: 14, fontWeight: '700' },
  heading: { color: theme.text, fontSize: 17, fontWeight: '800', marginBottom: 16 },
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  modeBtn: {
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.border,
  },
  modeBtnActive: { backgroundColor: theme.text, borderColor: theme.text },
  modeText: { color: theme.subtext, fontSize: 12.5, fontWeight: '700' },
  modeTextActive: { color: theme.bg },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnDisabled: { opacity: 0.25 },
  navText: { color: theme.text, fontSize: 18, fontWeight: '700', lineHeight: 22 },
  navTitle: { color: theme.text, fontSize: 15, fontWeight: '700' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  monthCell: {
    width: '31.33%',
    marginHorizontal: '1%',
    marginVertical: 5,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: 'center',
  },
  monthText: { color: theme.text, fontSize: 13.5, fontWeight: '600' },
  cellSelected: { backgroundColor: theme.text, borderColor: theme.text },
  textSelected: { color: theme.bg },
  cellDisabled: { opacity: 0.3 },
  textDisabled: { color: theme.faint },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekday: {
    width: '14.28%',
    textAlign: 'center',
    color: theme.faint,
    fontSize: 11,
    fontWeight: '700',
  },
  dayGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: '14.28%', aspectRatio: 1, padding: 2 },
  dayInner: { flex: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  dayInside: { backgroundColor: theme.border },
  dayText: { color: theme.text, fontSize: 13, fontWeight: '600' },
  hint: { color: theme.subtext, fontSize: 12.5, textAlign: 'center', marginTop: 14 },
  primaryBtn: {
    backgroundColor: theme.text,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  primaryBtnDisabled: { opacity: 0.3 },
  primaryText: { color: theme.bg, fontSize: 15, fontWeight: '700' },
  secondaryBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.border,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  secondaryText: { color: theme.text, fontSize: 14, fontWeight: '700' },
});
