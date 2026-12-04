import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { LABELS, Label } from '../lib/labels';
import { theme } from '../lib/theme';
import LabelChip from './LabelChip';
import DayGrid from './DayGrid';

/** Accepts what a number pad can produce, and nothing else. */
function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function formatDay(ms: number) {
  return new Date(ms).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Spending the notification listener could never see — cash, a card it has no alert
 * for, a transfer made elsewhere. Saved exactly like a captured row so it counts in
 * every report the same way.
 */
export default function ManualEntryModal({
  visible,
  onSave,
  onClose,
}: {
  visible: boolean;
  onSave: (amount: number, note: string, label: Label, postedAt: number) => void;
  onClose: () => void;
}) {
  // Read the clock once, when the form opens, rather than on every render: the parent
  // mounts this only while it is visible, so each open starts from the current moment.
  const [now] = useState(() => Date.now());
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [label, setLabel] = useState<Label | null>(null);
  const [when, setWhen] = useState(() => now);
  const [pickingDate, setPickingDate] = useState(false);
  const [cursor, setCursor] = useState(() => ({
    y: new Date(now).getFullYear(),
    m: new Date(now).getMonth(),
  }));

  const amount = parseAmount(amountText);
  const canSave = amount !== null && !!label;
  const isToday = new Date(when).toDateString() === new Date(now).toDateString();

  const reset = () => {
    setAmountText('');
    setNote('');
    setLabel(null);
    setWhen(now);
    setPickingDate(false);
  };

  const save = () => {
    if (!canSave) return;
    onSave(amount, note.trim(), label, when);
    reset();
  };

  const close = () => {
    reset();
    onClose();
  };

  const pickDay = (ms: number) => {
    // Keep the current time of day so a same-day entry still sorts sensibly.
    const d = new Date(ms);
    const t = new Date(when);
    setWhen(new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.getHours(), t.getMinutes()).getTime());
    setPickingDate(false);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Pressable style={styles.closeBtn} onPress={close} hitSlop={10}>
            <Text style={styles.closeText}>{'✕'}</Text>
          </Pressable>

          <ScrollView
            style={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.kicker}>ADD SPEND</Text>

            <Text style={styles.fieldLabel}>Amount</Text>
            <View style={styles.amountWrap}>
              <Text style={styles.rupee}>{'₹'}</Text>
              <TextInput
                style={styles.amountInput}
                value={amountText}
                onChangeText={setAmountText}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.faint}
                autoFocus
              />
            </View>
            {amountText.trim() !== '' && amount === null ? (
              <Text style={styles.error}>Enter an amount greater than zero.</Text>
            ) : null}

            <Text style={[styles.fieldLabel, styles.spaced]}>When</Text>
            <Pressable style={styles.dateRow} onPress={() => setPickingDate((v) => !v)}>
              <Text style={styles.dateText}>
                {formatDay(when)}
                {isToday ? '  ·  today' : ''}
              </Text>
              <Text style={styles.dateHint}>{pickingDate ? 'close' : 'change'}</Text>
            </Pressable>

            {pickingDate ? (
              <View style={styles.calendar}>
                <DayGrid
                  year={cursor.y}
                  month={cursor.m}
                  selected={when}
                  maxDate={now}
                  onStep={(delta) => {
                    const d = new Date(cursor.y, cursor.m + delta, 1);
                    setCursor({ y: d.getFullYear(), m: d.getMonth() });
                  }}
                  onSelect={pickDay}
                />
              </View>
            ) : null}

            <Text style={[styles.fieldLabel, styles.spaced]}>What was this for?</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. groceries, rent, cab"
              placeholderTextColor={theme.faint}
              value={note}
              onChangeText={setNote}
            />

            <Text style={styles.fieldLabel}>Label it as</Text>
            <View style={styles.chipRow}>
              {LABELS.map((l) => (
                <LabelChip key={l} label={l} selected={label === l} onPress={() => setLabel(l)} />
              ))}
            </View>

            <Pressable
              style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
              onPress={save}
              disabled={!canSave}
            >
              <Text style={styles.saveText}>Add entry</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '88%',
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
  scroll: { flexGrow: 0, flexShrink: 1 },
  kicker: {
    color: theme.subtext,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 14,
  },
  fieldLabel: {
    color: theme.subtext,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    letterSpacing: 0.3,
  },
  spaced: { marginTop: 18 },
  amountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  rupee: { color: theme.subtext, fontSize: 24, fontWeight: '700', marginRight: 6 },
  amountInput: { flex: 1, color: theme.text, fontSize: 28, fontWeight: '800', paddingVertical: 10 },
  error: { color: '#FF5252', fontSize: 12, marginTop: 6 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  dateText: { color: theme.text, fontSize: 14, fontWeight: '700' },
  dateHint: { color: theme.faint, fontSize: 11.5, fontWeight: '600' },
  calendar: {
    marginTop: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: theme.text,
    fontSize: 15,
    marginBottom: 18,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap' },
  saveBtn: {
    backgroundColor: theme.text,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  saveBtnDisabled: { opacity: 0.3 },
  saveText: { color: theme.bg, fontSize: 15, fontWeight: '700' },
});
