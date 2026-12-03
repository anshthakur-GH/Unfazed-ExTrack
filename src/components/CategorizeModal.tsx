import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTxnStore } from '../store/useTxnStore';
import { LABELS, Label, isKnownLabel } from '../lib/labels';
import type { TxnType } from '../lib/parseBankNotification';
import { theme } from '../lib/theme';
import { Transaction } from '../db/database';
import LabelChip from './LabelChip';

function formatWhen(ms: number) {
  const d = new Date(ms);
  return (
    d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ' · ' +
    d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  );
}

/** Accepts what a number pad can produce, and nothing else. */
function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function CategorizeForm({
  txn,
  remaining,
  onSave,
  onDelete,
  onClose,
}: {
  txn: Transaction;
  remaining: number;
  onSave: (amount: number, note: string, label: Label, type: TxnType) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [amountText, setAmountText] = useState(String(txn.amount));
  const [note, setNote] = useState(txn.note ?? '');
  const [label, setLabel] = useState<Label | null>((txn.label as Label | null) ?? null);
  const [type, setType] = useState<TxnType>(txn.type === 'credit' ? 'credit' : 'debit');

  // An entry may carry a label this build does not define. Offer it alongside the
  // known ones so reopening an old entry cannot quietly strip its label.
  const choices: string[] = isKnownLabel(txn.label) || !txn.label
    ? LABELS
    : [...LABELS, txn.label];

  const amount = parseAmount(amountText);
  const isEdit = txn.label !== null;
  const canSave = amount !== null && !!label;

  const confirmDelete = () => {
    Alert.alert(
      'Remove this entry?',
      'It will be deleted from your records and will not count towards any report. Use this for money that came in, or for an alert captured twice.',
      [
        { text: 'Keep', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: onDelete },
      ]
    );
  };

  return (
    <View style={styles.card}>
      <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={10}>
        <Text style={styles.closeText}>{'✕'}</Text>
      </Pressable>

      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={styles.kicker}>{isEdit ? 'EDIT ENTRY' : 'NEW SPEND'}</Text>

        <Text style={styles.fieldLabel}>Amount</Text>
        <View style={styles.amountWrap}>
          <Text style={styles.rupee}>{'₹'}</Text>
          <TextInput
            style={styles.amountInput}
            value={amountText}
            onChangeText={setAmountText}
            keyboardType="decimal-pad"
            selectTextOnFocus
            placeholder="0"
            placeholderTextColor={theme.faint}
          />
        </View>
        {amountText.trim() !== '' && amount === null ? (
          <Text style={styles.error}>Enter an amount greater than zero.</Text>
        ) : null}

        <Text style={styles.fieldLabel}>Direction</Text>
        <View style={styles.typeRow}>
          {(['debit', 'credit'] as TxnType[]).map((t) => (
            <Pressable
              key={t}
              onPress={() => setType(t)}
              style={[styles.typeBtn, type === t && styles.typeBtnActive]}
            >
              <Text style={[styles.typeText, type === t && styles.typeTextActive]}>
                {t === 'debit' ? 'Debited (spent)' : 'Credited (received)'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.typeHint}>
          {type === 'debit'
            ? 'Counts towards your spending reports.'
            : 'Kept in your records but left out of every spending total.'}
        </Text>

        <Text style={styles.sub}>
          {txn.bank}
          {txn.accountLast4 ? ` · •${txn.accountLast4}` : ''} · debited
          {'\n'}
          {formatWhen(txn.postedAt)}
        </Text>

        <Text style={styles.fieldLabel}>What was this for?</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. groceries, rent, cab"
          placeholderTextColor={theme.faint}
          value={note}
          onChangeText={setNote}
        />

        <Text style={styles.fieldLabel}>Label it as</Text>
        <View style={styles.chipRow}>
          {choices.map((l) => (
            <LabelChip
              key={l}
              label={l}
              selected={label === l}
              onPress={() => setLabel(l as Label)}
            />
          ))}
        </View>

        <Pressable
          style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
          onPress={() => canSave && onSave(amount, note.trim(), label, type)}
          disabled={!canSave}
        >
          <Text style={styles.saveText}>{isEdit ? 'Update' : 'Save'}</Text>
        </Pressable>

        <Pressable style={styles.deleteBtn} onPress={confirmDelete}>
          <Text style={styles.deleteText}>Remove entry</Text>
        </Pressable>

        {remaining > 0 ? <Text style={styles.queueHint}>{remaining} more waiting</Text> : null}
      </ScrollView>
    </View>
  );
}

export default function CategorizeModal() {
  const queue = useTxnStore((s) => s.queue);
  const saveCurrent = useTxnStore((s) => s.saveCurrent);
  const deleteCurrent = useTxnStore((s) => s.deleteCurrent);
  const dismissCurrent = useTxnStore((s) => s.dismissCurrent);

  const current = queue[0] ?? null;
  if (!current) return null;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={dismissCurrent}>
      <View style={styles.backdrop}>
        {/* keyed so each transaction gets a fresh form instead of syncing via an effect */}
        <CategorizeForm
          key={current.id}
          txn={current}
          remaining={queue.length - 1}
          onSave={saveCurrent}
          onDelete={deleteCurrent}
          onClose={dismissCurrent}
        />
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
  kicker: {
    color: theme.subtext,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 14,
  },
  amountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  rupee: { color: theme.subtext, fontSize: 24, fontWeight: '700', marginRight: 6 },
  amountInput: {
    flex: 1,
    color: theme.text,
    fontSize: 28,
    fontWeight: '800',
    paddingVertical: 10,
  },
  error: { color: '#FF5252', fontSize: 12, marginTop: 6 },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: 'center',
  },
  typeBtnActive: { backgroundColor: theme.text, borderColor: theme.text },
  typeText: { color: theme.subtext, fontSize: 12.5, fontWeight: '700' },
  typeTextActive: { color: theme.bg },
  typeHint: { color: theme.faint, fontSize: 11.5, marginBottom: 16 },
  sub: { color: theme.subtext, fontSize: 12.5, lineHeight: 18, marginTop: 12, marginBottom: 18 },
  fieldLabel: {
    color: theme.subtext,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    letterSpacing: 0.3,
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
    marginTop: 6,
  },
  saveBtnDisabled: { opacity: 0.3 },
  saveText: { color: theme.bg, fontSize: 15, fontWeight: '700' },
  deleteBtn: { paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  deleteText: { color: '#FF5252', fontSize: 13.5, fontWeight: '700' },
  queueHint: { color: theme.faint, fontSize: 11, textAlign: 'center', marginTop: 6 },
});
