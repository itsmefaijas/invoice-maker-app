import { ReactNode, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Field, T } from '@/components/ui';
import { checkPin, isPin } from '@/pin';
import { useStore } from '@/store';
import { space } from '@/theme';

// Long enough to share a PDF on WhatsApp and come back without typing the PIN again.
const GRACE_MS = 60_000;

/** Covers the app with the PIN screen. The screens stay mounted underneath, so an unsaved invoice is not lost. */
export function LockGate({ children }: { children: ReactNode }) {
  const { locked: pinOn, status } = useStore();
  const [open, setOpen] = useState(false);
  const left = useRef<number | null>(null);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') left.current = Date.now();
      else if (s === 'active' && left.current !== null) {
        const away = Date.now() - left.current;
        left.current = null;
        if (away < 0 || away > GRACE_MS) setOpen(false);
      }
    });
    return () => sub.remove();
  }, []);

  const show = status === 'ready' && pinOn && !open;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} importantForAccessibility={show ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={show}>
        {children}
      </View>
      {show ? <LockScreen onOpen={() => setOpen(true)} /> : null}
    </View>
  );
}

function LockScreen({ onOpen }: { onOpen: () => void }) {
  const { c, setLocked } = useStore();
  const insets = useSafeAreaInsets();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string>();
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Keyboard.dismiss();
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const submit = async () => {
    if (!isPin(pin) || busy || wait > 0) return;
    setBusy(true);
    setError(undefined);
    try {
      const r = await checkPin(pin);
      if (r.ok) return onOpen();
      if (r.reason === 'missing') {
        // The phone's secure storage was reset, for example after moving to a new phone. There is no PIN left to check.
        await setLocked(false);
        return onOpen();
      }
      setError(r.reason === 'wrong' ? 'Wrong PIN.' : undefined);
      setWait(r.wait);
    } catch {
      setError('The PIN could not be checked. Try again.');
    } finally {
      setPin('');
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: space.l, paddingTop: insets.top + space.l, paddingBottom: insets.bottom + space.l }} keyboardShouldPersistTaps="handled">
        <T variant="h1" style={{ marginBottom: space.xs }}>
          Invoice Maker is locked
        </T>
        <T muted style={{ marginBottom: space.l }}>
          Enter your PIN to open your invoices.
        </T>
        <View>
          <Field label="PIN" value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, '').slice(0, 8))} keyboardType="number-pad" secureTextEntry autoFocus autoComplete="off" onSubmitEditing={submit} error={wait > 0 ? `${error ? error + ' ' : ''}Try again in ${wait >= 60 ? `${Math.ceil(wait / 60)} min` : `${wait} s`}.` : error} />
        </View>
        <Button title="Unlock" onPress={submit} loading={busy} disabled={!isPin(pin) || wait > 0} />
        <T variant="small" muted style={{ marginTop: space.l }}>
          Forgot it? The PIN can&apos;t be recovered. Reinstall the app, then restore your last backup.
        </T>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
