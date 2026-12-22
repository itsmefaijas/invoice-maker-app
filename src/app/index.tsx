import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { needsBackup } from '@/backup';
import { Button, Card, Empty, Loading, Row, T } from '@/components/ui';
import { COUNTRY, DOC, Invoice, money, showDate, today, totals } from '@/invoice';
import { useStore } from '@/store';
import { font, radius, size, space, touch } from '@/theme';

type Filter = 'all' | 'invoices' | 'quotes' | 'overdue';

const isOverdue = (i: Invoice, t: string) => i.type !== 'quote' && !!i.due && i.due < t;

export default function InvoicesScreen() {
  const { invoices, profile, backup, snoozeBackup, status, error, retry, c } = useStore();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const t = today();

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return invoices
      .filter((i) => (filter === 'invoices' ? i.type !== 'quote' : filter === 'quotes' ? i.type === 'quote' : filter === 'overdue' ? isOverdue(i, t) : true))
      .filter((i) => !s || `${i.no} ${i.buyer.name}`.toLowerCase().includes(s))
      .sort((a, b) => b.issue.localeCompare(a.issue) || b.no.localeCompare(a.no));
  }, [invoices, q, filter, t]);

  const month = t.slice(0, 7);
  const thisMonth = invoices.filter((i) => i.type !== 'quote' && i.issue.startsWith(month) && i.country === profile.country);
  const monthTotal = thisMonth.reduce((a, i) => a + totals(i).total, 0);
  const monthVat = thisMonth.reduce((a, i) => a + totals(i).vat, 0);
  const cur = COUNTRY[profile.country].cur;

  const header = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')} hitSlop={12} style={styles.headerBtn}>
            <T variant="h3" style={{ color: c.primary }}>
              Settings
            </T>
          </Pressable>
        ),
      }}
    />
  );

  if (status === 'loading') return (<>{header}<Loading /></>);
  if (status === 'error')
    return (
      <>
        {header}
        <Empty title="Couldn't open your invoices" text={error ?? 'Something went wrong.'} action={<Button title="Try again" onPress={retry} />} />
      </>
    );

  return (
    <View style={{ flex: 1 }}>
      {header}
      <FlatList
        data={rows}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ padding: space.m, paddingBottom: 120 + insets.bottom, gap: space.s }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          invoices.length ? (
            <View style={{ gap: space.m, marginBottom: space.s }}>
              <View style={[styles.summary, { backgroundColor: c.primary }]}>
                <T variant="small" style={{ color: c.onPrimary, opacity: 0.85 }}>
                  Invoiced this month
                </T>
                <T variant="display" style={{ color: c.onPrimary }}>
                  {cur} {money(monthTotal, profile.country)}
                </T>
                <T variant="small" style={{ color: c.onPrimary, opacity: 0.85 }}>
                  {thisMonth.length} invoice{thisMonth.length === 1 ? '' : 's'} · VAT {money(monthVat, profile.country)}
                </T>
              </View>
              {Platform.OS !== 'web' && needsBackup(backup, t) ? (
                <Card style={{ borderColor: c.warning }}>
                  <T variant="h3">Back up your invoices</T>
                  <T variant="small" muted style={{ marginTop: space.xs, marginBottom: space.m }}>
                    {backup.changes} change{backup.changes === 1 ? '' : 's'} not in a backup. Losing the phone or uninstalling the app deletes them.
                  </T>
                  <Row>
                    <Button title="Back up" onPress={() => router.push('/settings')} style={{ flex: 1 }} />
                    <Button title="Tomorrow" kind="secondary" onPress={() => snoozeBackup().catch(() => {})} style={{ flex: 1 }} />
                  </Row>
                </Card>
              ) : null}
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder="Search number or customer"
                placeholderTextColor={c.muted}
                accessibilityLabel="Search invoices"
                style={[styles.search, { backgroundColor: c.surface, borderColor: c.border, color: c.text }]}
              />
              <Row style={{ flexWrap: 'wrap' }}>
                {(['all', 'invoices', 'quotes', 'overdue'] as Filter[]).map((f) => (
                  <Pressable
                    key={f}
                    accessibilityRole="button"
                    accessibilityState={{ selected: filter === f }}
                    onPress={() => setFilter(f)}
                    style={[styles.chip, { borderColor: filter === f ? c.primary : c.border, backgroundColor: filter === f ? c.primary : 'transparent' }]}
                  >
                    <T variant="small" style={{ color: filter === f ? c.onPrimary : c.text, fontFamily: font.semibold }}>
                      {f[0].toUpperCase() + f.slice(1)}
                    </T>
                  </Pressable>
                ))}
              </Row>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          invoices.length ? (
            <T muted style={{ textAlign: 'center', padding: space.l }}>
              Nothing matches that search.
            </T>
          ) : (
            <Empty
              title="No invoices yet"
              text={profile.name ? 'Create your first VAT invoice or quotation. It is saved on this phone.' : 'Add your business name and VAT number in Settings first, then create your first invoice.'}
              action={!profile.name ? <Button title="Open Settings" kind="secondary" onPress={() => router.push('/settings')} /> : undefined}
            />
          )
        }
        renderItem={({ item }) => {
          const tt = totals(item);
          const overdue = isOverdue(item, t);
          return (
            <Pressable accessibilityRole="button" accessibilityLabel={`${item.no}, ${item.buyer.name || 'no customer'}`} onPress={() => router.push(`/view/${item.id}`)}>
              {({ pressed }) => (
                <Card style={{ opacity: pressed ? 0.8 : 1 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T variant="h3">{item.no}</T>
                    <T variant="h3">
                      {COUNTRY[item.country].cur} {money(tt.total, item.country)}
                    </T>
                  </Row>
                  <Row style={{ justifyContent: 'space-between', marginTop: space.xs }}>
                    <T muted numberOfLines={1} style={{ flex: 1 }}>
                      {item.buyer.name || 'No customer'} · {DOC[item.type].en}
                    </T>
                    <T variant="small" style={{ color: overdue ? c.danger : c.muted }}>
                      {overdue ? `Due ${showDate(item.due)}` : showDate(item.issue)}
                    </T>
                  </Row>
                </Card>
              )}
            </Pressable>
          );
        }}
      />
      <View style={[styles.fab, { bottom: space.m + insets.bottom }]}>
        <Button title="New invoice" onPress={() => router.push('/invoice/new')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerBtn: { minHeight: touch.min, justifyContent: 'center' },
  summary: { borderRadius: radius.card, padding: space.l, gap: space.xs },
  search: { minHeight: touch.min, borderWidth: 1, borderRadius: radius.input, paddingHorizontal: 12, fontSize: size.body, fontFamily: font.regular },
  chip: { minHeight: 40, paddingHorizontal: space.m, borderRadius: radius.pill, borderWidth: 1.5, justifyContent: 'center' },
  fab: { position: 'absolute', left: space.m, right: space.m },
});
