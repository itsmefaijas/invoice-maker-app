import * as Print from 'expo-print';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Empty, Row, T } from '@/components/ui';
import { COUNTRY, DOC, invoiceHtml, invoiceText, money, NOT_FAWTARA, showDate, totals } from '@/invoice';
import { useStore } from '@/store';
import { radius, space } from '@/theme';

export default function ViewInvoice() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { invoices, profile, deleteInvoice, c } = useStore();
  const insets = useSafeAreaInsets();
  const inv = invoices.find((i) => i.id === id);
  const [busy, setBusy] = useState<'pdf' | 'print' | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  if (!inv) {
    return <Empty title="Invoice not found" text="It may have been deleted." action={<Button title="Back to invoices" onPress={() => router.back()} />} />;
  }

  const cfg = COUNTRY[inv.country];
  const t = totals(inv);
  const m = (v: number) => money(v, inv.country);

  const sharePdf = async () => {
    setBusy('pdf');
    setMsg(null);
    try {
      const { uri } = await Print.printToFileAsync({ html: invoiceHtml(inv, profile) });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `${inv.no}.pdf` });
      } else {
        setMsg('Sharing is not available on this device. Use Print instead.');
      }
    } catch {
      setMsg('The PDF could not be created. Try again.');
    } finally {
      setBusy(null);
    }
  };

  const print = async () => {
    setBusy('print');
    setMsg(null);
    try {
      await Print.printAsync({ html: invoiceHtml(inv, profile) });
    } catch {
      setMsg('Printing was cancelled or is not available.');
    } finally {
      setBusy(null);
    }
  };

  const shareText = () => Share.share({ message: invoiceText(inv, profile) }).catch(() => {});

  const remove = () =>
    Alert.alert(`Delete ${inv.no}?`, 'This removes it from this phone. It cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteInvoice(inv.id);
            router.back();
          } catch {
            setMsg('Could not delete it. Try again.');
          }
        },
      },
    ]);

  return (
    <ScrollView contentContainerStyle={{ padding: space.m, paddingBottom: space.xl + insets.bottom, gap: space.m }}>
      <Stack.Screen options={{ title: inv.no }} />

      <View style={[styles.paper, { borderColor: c.border }]}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <T variant="h3" style={styles.ink}>
              {profile.name || 'Your business'}
            </T>
            {profile.vat ? (
              <T variant="caption" style={styles.mutedInk}>
                {cfg.vat}: {profile.vat}
              </T>
            ) : null}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T variant="h2" style={{ color: '#2563EB' }}>
              {DOC[inv.type].en}
            </T>
            <T variant="small" style={{ color: '#2563EB' }}>
              {DOC[inv.type].ar}
            </T>
          </View>
        </Row>
        <View style={[styles.rule, { backgroundColor: '#0F172A' }]} />
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <View>
            <T variant="caption" style={styles.mutedInk}>
              Bill to
            </T>
            <T variant="h3" style={styles.ink}>
              {inv.buyer.name || 'Customer'}
            </T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T variant="caption" style={styles.mutedInk}>
              Issued
            </T>
            <T style={styles.ink}>{showDate(inv.issue)}</T>
          </View>
        </Row>
        <View style={{ marginTop: space.m }}>
          {t.lines.map((l) => (
            <Row key={l.id} style={[styles.line, { borderColor: '#E2E8F0' }]}>
              <View style={{ flex: 1 }}>
                <T style={styles.ink}>{l.d || '—'}</T>
                <T variant="caption" style={styles.mutedInk}>
                  {l.qn} × {m(l.pn)} · VAT {l.r === 'ex' ? 'exempt' : `${l.r}%`}
                </T>
              </View>
              <T style={styles.ink}>{m(l.net)}</T>
            </Row>
          ))}
        </View>
        <Row style={{ justifyContent: 'space-between', marginTop: space.m }}>
          <T style={styles.mutedInk}>Subtotal</T>
          <T style={styles.ink}>{m(t.sub)}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: space.xs }}>
          <T style={styles.mutedInk}>VAT</T>
          <T style={styles.ink}>{m(t.vat)}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: space.s }}>
          <T variant="h2" style={styles.ink}>
            Total {cfg.cur}
          </T>
          <T variant="h2" style={styles.ink}>
            {m(t.total)}
          </T>
        </Row>
      </View>

      {msg ? (
        <T variant="small" style={{ color: c.danger }}>
          {msg}
        </T>
      ) : null}

      <Button title="Share PDF (WhatsApp, email…)" onPress={sharePdf} loading={busy === 'pdf'} disabled={busy === 'print'} />
      <Row>
        <Button title="Print" kind="secondary" onPress={print} loading={busy === 'print'} disabled={busy === 'pdf'} style={{ flex: 1 }} />
        <Button title="Share text" kind="secondary" onPress={shareText} style={{ flex: 1 }} />
      </Row>
      {inv.country === 'OM' && inv.type !== 'quote' ? (
        <T variant="small" muted>
          {NOT_FAWTARA}
        </T>
      ) : null}
      <Card>
        <Row>
          <Button title="Edit" kind="secondary" onPress={() => router.push(`/invoice/${inv.id}`)} style={{ flex: 1 }} />
          <Button title="Duplicate" kind="secondary" onPress={() => router.push({ pathname: '/invoice/[id]', params: { id: 'new', copy: inv.id } })} style={{ flex: 1 }} />
        </Row>
        <Button title="Delete" kind="danger" onPress={remove} style={{ marginTop: space.s }} />
      </Card>
    </ScrollView>
  );
}

// The invoice preview is a sheet of paper: white with dark ink in both themes.
const styles = StyleSheet.create({
  paper: { backgroundColor: '#FFFFFF', borderRadius: radius.card, borderWidth: 1, padding: space.m },
  ink: { color: '#0F172A' },
  mutedInk: { color: '#64748B' },
  rule: { height: 3, marginVertical: space.m },
  line: { justifyContent: 'space-between', paddingVertical: space.s, borderBottomWidth: 1 },
});
