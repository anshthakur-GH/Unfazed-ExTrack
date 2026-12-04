import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useTxnStore } from '../store/useTxnStore';
import TransactionRow from '../components/TransactionRow';
import ReportView from '../components/ReportView';
import ManualEntryModal from '../components/ManualEntryModal';
import { allTimeRange, currentMonthRange } from '../lib/dateRange';
import { sumSpend } from '../lib/reportTotals';
import { theme } from '../lib/theme';
import { openNotificationAccessSettings } from '../lib/NotificationBridge';

type Tab = 'activity' | 'report';

export default function HomeScreen() {
  const all = useTxnStore((s) => s.all);
  const refreshAll = useTxnStore((s) => s.refreshAll);
  const drainAndIngest = useTxnStore((s) => s.drainAndIngest);
  const listenerEnabled = useTxnStore((s) => s.listenerEnabled);
  const checkListener = useTxnStore((s) => s.checkListener);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<Tab>('activity');
  const [adding, setAdding] = useState(false);
  const addManual = useTxnStore((s) => s.addManual);
  const queue = useTxnStore((s) => s.queue);
  const loadQueue = useTxnStore((s) => s.loadQueue);
  const openTransaction = useTxnStore((s) => s.openTransaction);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') checkListener();
    });
    return () => sub.remove();
  }, [checkListener]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await drainAndIngest();
    await refreshAll();
    await checkListener();
    setRefreshing(false);
  }, [drainAndIngest, refreshAll, checkListener]);

  // Both tiles go through the same range filter the Report tab uses, so the headline
  // figures and the report can never disagree about what a period contains.
  const thisMonth = useMemo(() => currentMonthRange(), []);
  const everything = useMemo(() => allTimeRange(), []);
  const spentThisMonth = sumSpend(all, thisMonth);
  const spentAllTime = sumSpend(all, everything);
  const untagged = all.filter((t) => t.label === null);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Unfazed EXTrack</Text>
        <View style={styles.summaryRow}>
          <View>
            <Text style={styles.summaryLabel}>THIS MONTH</Text>
            <Text style={styles.summaryValue}>
              ₹{Math.round(spentThisMonth).toLocaleString('en-IN')}
            </Text>
          </View>
          <View>
            <Text style={styles.summaryLabel}>ALL TIME</Text>
            <Text style={styles.summaryValue}>
              ₹{Math.round(spentAllTime).toLocaleString('en-IN')}
            </Text>
          </View>
        </View>

        <View style={styles.tabRow}>
          {(['activity', 'report'] as Tab[]).map((t) => (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                {t === 'activity' ? 'Activity' : 'Report'}
              </Text>
            </Pressable>
          ))}

          <Pressable style={styles.addBtn} onPress={() => setAdding(true)}>
            <Text style={styles.addText}>+ Add</Text>
          </Pressable>
        </View>
      </View>

      {untagged.length > 0 && (
        <Pressable
          style={styles.pending}
          onPress={() => {
            // Whatever state the popup is in, a captured transaction is always
            // reachable: this reopens the oldest one still waiting for a label.
            if (queue.length === 0) loadQueue();
            openTransaction(untagged[untagged.length - 1]);
          }}
        >
          <Text style={styles.pendingText}>
            {untagged.length} {untagged.length === 1 ? 'transaction needs' : 'transactions need'}{' '}
            tagging
          </Text>
          <Text style={styles.pendingHint}>tap to review</Text>
        </Pressable>
      )}

      {!listenerEnabled && (
        <Pressable style={styles.banner} onPress={openNotificationAccessSettings}>
          <Text style={styles.bannerText}>
            Notification access is off. Tap to enable so transactions can be captured.
          </Text>
        </Pressable>
      )}

      {tab === 'report' ? (
        <ReportView transactions={all} />
      ) : (
        <FlatList
          data={all}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <TransactionRow txn={item} onPress={() => openTransaction(item)} />
          )}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.text} />
          }
          ListEmptyComponent={<Text style={styles.empty}>No spending captured yet.</Text>}
          contentContainerStyle={all.length === 0 && styles.emptyContainer}
        />
      )}
      {adding ? (
        <ManualEntryModal
          visible
          onSave={async (amount, note, label, postedAt) => {
            await addManual(amount, note, label, postedAt);
            setAdding(false);
          }}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bg },
  header: { paddingHorizontal: 16, paddingTop: 56, paddingBottom: 16 },
  title: { color: theme.text, fontSize: 22, fontWeight: '800', letterSpacing: 0.3 },
  summaryRow: { flexDirection: 'row', gap: 28, marginTop: 16 },
  summaryLabel: { color: theme.subtext, fontSize: 11, fontWeight: '600', letterSpacing: 1 },
  summaryValue: { color: theme.text, fontSize: 18, fontWeight: '700', marginTop: 2 },
  tabRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20 },
  addBtn: {
    marginLeft: 'auto',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.text,
  },
  addText: { color: theme.text, fontSize: 13, fontWeight: '700' },
  tabBtn: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.card,
  },
  tabBtnActive: { backgroundColor: theme.text, borderColor: theme.text },
  tabText: { color: theme.subtext, fontSize: 13, fontWeight: '700' },
  tabTextActive: { color: theme.bg },
  banner: {
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.card,
  },
  bannerText: { color: theme.subtext, fontSize: 12.5, lineHeight: 18 },
  pending: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.text,
    backgroundColor: theme.card,
  },
  pendingText: { color: theme.text, fontSize: 13, fontWeight: '700' },
  pendingHint: { color: theme.faint, fontSize: 11.5, fontWeight: '600' },
  empty: { color: theme.faint, textAlign: 'center', marginTop: 60 },
  emptyContainer: { flexGrow: 1, justifyContent: 'center' },
});
