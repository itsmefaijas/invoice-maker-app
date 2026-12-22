import Constants from 'expo-constants';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackupSection, PinSection } from '@/components/safety';
import { Button, Card, Field, Segmented, T } from '@/components/ui';
import { COUNTRY, Country, NOT_FAWTARA, Profile } from '@/invoice';
import { Mode, useStore } from '@/store';
import { space } from '@/theme';

export default function Settings() {
  const { profile, setProfile, mode, setMode, c } = useStore();
  const insets = useSafeAreaInsets();
  const [p, setP] = useState<Profile>(profile);
  const [seen, setSeen] = useState(profile);
  if (seen !== profile) {
    // A restored backup can bring new business details.
    setSeen(profile);
    setP(profile);
  }
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const dirty = JSON.stringify(p) !== JSON.stringify(profile);
  const cfg = COUNTRY[p.country];

  const set = (patch: Partial<Profile>) => {
    setP((v) => ({ ...v, ...patch }));
    setState('idle');
  };

  const save = async () => {
    setState('saving');
    try {
      await setProfile({ ...p, name: p.name.trim(), vat: p.vat.trim() });
      setState('saved');
    } catch {
      setState('error');
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.m, paddingBottom: space.xl + insets.bottom }} keyboardShouldPersistTaps="handled">
        <T variant="h3" style={{ marginBottom: space.s }}>
          Your business
        </T>
        <T variant="small" muted style={{ marginBottom: space.m }}>
          Printed at the top of every invoice. Saved only on this phone.
        </T>
        <Segmented<Country> label="Default country" value={p.country} onChange={(country) => set({ country })} options={(Object.keys(COUNTRY) as Country[]).map((k) => ({ value: k, label: `${COUNTRY[k].label} · ${COUNTRY[k].cur}` }))} />
        <View style={{ height: space.m }} />
        <Field label="Business name" value={p.name} onChangeText={(name) => set({ name })} />
        <Field label="Address" value={p.addr} onChangeText={(addr) => set({ addr })} />
        <Field label={cfg.vat} hint={p.country === 'OM' ? 'Your Oman VAT identification number' : 'Your UAE tax registration number'} value={p.vat} onChangeText={(vat) => set({ vat })} autoCapitalize="characters" />
        <Field label="Phone" value={p.phone} onChangeText={(phone) => set({ phone })} keyboardType="phone-pad" />
        <Field label="Email or website" value={p.email} onChangeText={(email) => set({ email })} autoCapitalize="none" keyboardType="email-address" />
        <Button title={state === 'saved' && !dirty ? 'Saved' : 'Save business details'} onPress={save} loading={state === 'saving'} disabled={!dirty && state !== 'error'} />
        {state === 'error' ? (
          <T variant="small" style={{ color: c.danger, marginTop: space.s }}>
            Could not save. Try again.
          </T>
        ) : null}

        <BackupSection />
        <PinSection />

        <T variant="h3" style={{ marginTop: space.xl, marginBottom: space.s }}>
          Appearance
        </T>
        <Segmented<Mode>
          label="Theme"
          value={mode}
          onChange={(m) => setMode(m).catch(() => {})}
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />

        <Card style={{ marginTop: space.xl }}>
          <T variant="h3">Not a Fawtara e-invoice</T>
          <T variant="small" muted style={{ marginTop: space.xs }}>
            {NOT_FAWTARA}
          </T>
        </Card>

        <Card style={{ marginTop: space.m }}>
          <T variant="h3">About</T>
          <T variant="small" muted style={{ marginTop: space.xs }}>
            Invoice Maker {Constants.expoConfig?.version ?? ''}. Invoices stay on this phone: no account, no internet needed. Uninstalling the app deletes them, so make a backup now and then.
          </T>
          <T variant="small" style={{ color: c.primary, marginTop: space.s }}>
            Made by Faijas · AutoTechServe
          </T>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
