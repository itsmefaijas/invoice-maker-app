import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Empty, Field, Row, Segmented, T } from '@/components/ui';
import {
  blankInvoice,
  blankItem,
  checks,
  COUNTRY,
  Country,
  DOC,
  DocType,
  Invoice,
  Item,
  money,
  newId,
  nextNumber,
  RATES,
  totals,
} from '@/invoice';
import { useStore } from '@/store';
import { space } from '@/theme';

export default function EditInvoice() {
  const { id, copy } = useLocalSearchParams<{ id: string; copy?: string }>();
  const { invoices, profile, saveInvoice, c } = useStore();
  const insets = useSafeAreaInsets();
  const existing = invoices.find((i) => i.id === id);
  const source = invoices.find((i) => i.id === copy);

  const [inv, setInv] = useState<Invoice>(() => {
    if (existing) return existing;
    const base = source
      ? { ...source, id: '', createdAt: '', updatedAt: '', items: source.items.map((it) => ({ ...it, id: newId() })), issue: blankInvoice(source.country).issue, supply: blankInvoice(source.country).supply, due: blankInvoice(source.country).due }
      : blankInvoice(profile.country);
    return { ...base, no: nextNumber(invoices, base.type) };
  });
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const t = useMemo(() => totals(inv), [inv]);
  const list = useMemo(() => checks(inv, profile, invoices), [inv, profile, invoices]);
  const blocking = list.filter((x) => !x.ok && !x.text.includes('(Settings)'));
  const cfg = COUNTRY[inv.country];

  if (id !== 'new' && !existing) {
    return <Empty title="Invoice not found" text="It may have been deleted." action={<Button title="Back to invoices" onPress={() => router.back()} />} />;
  }

  const set = (patch: Partial<Invoice>) => setInv((v) => ({ ...v, ...patch }));
  const setItem = (iid: string, patch: Partial<Item>) => setInv((v) => ({ ...v, items: v.items.map((it) => (it.id === iid ? { ...it, ...patch } : it)) }));
  const setType = (type: DocType) =>
    setInv((v) => {
      const switchPrefix = !existing && (v.type === 'quote') !== (type === 'quote');
      return { ...v, type, no: switchPrefix ? nextNumber(invoices, type) : v.no };
    });

  const save = async () => {
    setTried(true);
    setSaveError(null);
    if (blocking.length) return;
    setSaving(true);
    try {
      const saved = await saveInvoice({ ...inv, id: inv.id || newId() });
      router.replace(`/view/${saved.id}`);
    } catch {
      setSaveError('Could not save on this phone. Check free storage and try again.');
      setSaving(false);
    }
  };

  const title = existing ? `Edit ${inv.no}` : source ? 'Duplicate' : `New ${inv.type === 'quote' ? 'quotation' : 'invoice'}`;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title }} />
      <ScrollView contentContainerStyle={{ padding: space.m, paddingBottom: 140 + insets.bottom }} keyboardShouldPersistTaps="handled">
        <T variant="h3" style={styles.section}>
          Document
        </T>
        <Segmented<DocType> label="Document type" value={inv.type} onChange={setType} options={(Object.keys(DOC) as DocType[]).map((k) => ({ value: k, label: k === 'simple' ? 'Simplified' : DOC[k].en.replace(' invoice', '') }))} />
        <View style={{ height: space.s }} />
        <Segmented<Country> label="Country" value={inv.country} onChange={(country) => set({ country })} options={(Object.keys(COUNTRY) as Country[]).map((k) => ({ value: k, label: `${COUNTRY[k].label} · ${COUNTRY[k].cur}` }))} />
        <View style={{ height: space.m }} />
        <Field label="Number" value={inv.no} onChangeText={(no) => set({ no })} autoCapitalize="characters" />
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Field label="Issue date" value={inv.issue} onChangeText={(issue) => set({ issue })} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={inv.type === 'quote' ? 'Valid until' : 'Due date'} value={inv.due} onChangeText={(due) => set({ due })} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" />
          </View>
        </Row>
        {inv.type !== 'quote' ? <Field label="Supply date" value={inv.supply} onChangeText={(supply) => set({ supply })} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" /> : null}

        <T variant="h3" style={styles.section}>
          Customer
        </T>
        <Field label="Customer name" value={inv.buyer.name} onChangeText={(name) => set({ buyer: { ...inv.buyer, name } })} />
        <Field label="Address" value={inv.buyer.addr} onChangeText={(addr) => set({ buyer: { ...inv.buyer, addr } })} />
        <Field label={`Customer ${cfg.vat}`} hint="Only if the customer is VAT-registered" value={inv.buyer.vat} onChangeText={(vat) => set({ buyer: { ...inv.buyer, vat } })} autoCapitalize="characters" />

        <T variant="h3" style={styles.section}>
          Items
        </T>
        {inv.items.map((it, n) => (
          <Card key={it.id} style={{ marginBottom: space.s }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: space.s }}>
              <T variant="small" muted>
                Item {n + 1}
              </T>
              {inv.items.length > 1 ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove item ${n + 1}`} hitSlop={12} onPress={() => set({ items: inv.items.filter((x) => x.id !== it.id) })}>
                  <T variant="small" style={{ color: c.danger }}>
                    Remove
                  </T>
                </Pressable>
              ) : null}
            </Row>
            <Field label="Description" value={it.d} onChangeText={(d) => setItem(it.id, { d })} />
            <Row style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Field label="Qty" value={it.q} onChangeText={(q) => setItem(it.id, { q })} keyboardType="decimal-pad" />
              </View>
              <View style={{ flex: 1.4 }}>
                <Field label={`Unit price (${cfg.cur})`} value={it.p} onChangeText={(p) => setItem(it.id, { p })} keyboardType="decimal-pad" placeholder="0" />
              </View>
            </Row>
            <Segmented label={`VAT for item ${n + 1}`} value={it.r} onChange={(r) => setItem(it.id, { r })} options={RATES} />
            <T variant="small" muted style={{ marginTop: space.s, textAlign: 'right' }}>
              {money(t.lines[n]?.net ?? 0, inv.country)} + VAT {money(t.lines[n]?.vat ?? 0, inv.country)}
            </T>
          </Card>
        ))}
        <Button title="Add item" kind="secondary" onPress={() => set({ items: [...inv.items, blankItem()] })} />

        <T variant="h3" style={styles.section}>
          Notes
        </T>
        <Field label="Payment terms or notes" value={inv.notes} onChangeText={(notes) => set({ notes })} multiline />

        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T muted>Subtotal</T>
            <T>{money(t.sub, inv.country)}</T>
          </Row>
          <Row style={{ justifyContent: 'space-between', marginTop: space.xs }}>
            <T muted>VAT</T>
            <T>{money(t.vat, inv.country)}</T>
          </Row>
          <Row style={{ justifyContent: 'space-between', marginTop: space.s }}>
            <T variant="h2">Total {cfg.cur}</T>
            <T variant="h2">{money(t.total, inv.country)}</T>
          </Row>
        </Card>

        <T variant="h3" style={styles.section}>
          Checks
        </T>
        {list.map((x) => (
          <Row key={x.text} style={{ marginBottom: space.xs, alignItems: 'flex-start' }}>
            <View style={[styles.dot, { backgroundColor: x.ok ? c.success : c.warning }]} />
            <T variant="small" style={{ flex: 1, color: !x.ok && tried ? c.danger : c.text }}>
              {x.text}
              {x.ok ? '' : ' · missing'}
            </T>
          </Row>
        ))}
        <T variant="caption" muted style={{ marginTop: space.s }}>
          Basic tax-invoice checks only. Not certified for Fawtara. Confirm current rules with your tax adviser.
        </T>
      </ScrollView>
      <View style={[styles.bar, { paddingBottom: space.m + insets.bottom, backgroundColor: c.bg, borderTopColor: c.border }]}>
        {tried && blocking.length ? (
          <T variant="small" style={{ color: c.danger, marginBottom: space.s }}>
            Fix {blocking.length} missing item{blocking.length === 1 ? '' : 's'} in Checks before saving.
          </T>
        ) : null}
        {saveError ? (
          <T variant="small" style={{ color: c.danger, marginBottom: space.s }}>
            {saveError}
          </T>
        ) : null}
        <Button title={`Save · ${cfg.cur} ${money(t.total, inv.country)}`} onPress={save} loading={saving} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.l, marginBottom: space.s },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.m, paddingTop: space.s, borderTopWidth: 1 },
});
