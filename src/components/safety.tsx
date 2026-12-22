import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { BackupError, MIN_PASSWORD, openBackup, sealBackup } from '@/backup';
import { Button, Field, Row, T } from '@/components/ui';
import { today } from '@/invoice';
import { checkPin, clearPin, isPin, pinSupported, setPin } from '@/pin';
import { useStore } from '@/store';
import { space } from '@/theme';

const MAX_FILE = 30_000_000;

function Note({ text, bad }: { text: string | null; bad?: boolean }) {
  const { c } = useStore();
  if (!text) return null;
  return (
    <View accessibilityLiveRegion="polite">
      <T variant="small" style={{ color: bad ? c.danger : c.success, marginTop: space.s }}>
        {text}
      </T>
    </View>
  );
}

export function BackupSection() {
  const { invoices, profile, restore, backedUp } = useStore();
  const [mode, setMode] = useState<'none' | 'make' | 'open'>('none');
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [file, setFile] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);

  const reset = () => {
    setMode('none');
    setPw('');
    setAgain('');
    setFile(null);
  };

  const make = async () => {
    setBusy(true);
    setNote(null);
    let out: File | null = null;
    try {
      const sealed = await sealBackup({ profile, invoices }, pw, Crypto.getRandomBytes);
      out = new File(Paths.cache, `invoice-backup-${today()}.json`);
      out.create({ overwrite: true });
      await out.write(sealed);
      await Sharing.shareAsync(out.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save your backup' });
      await backedUp();
      reset();
      setNote({ text: 'Backup made. Check that the file arrived where you sent it.' });
    } catch {
      setNote({ text: 'The backup could not be made. Try again.', bad: true });
    } finally {
      try {
        if (out?.exists) out.delete();
      } catch {}
      setBusy(false);
    }
  };

  const pick = async () => {
    setNote(null);
    try {
      const r = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', 'application/octet-stream'] });
      if (r.canceled) return;
      if (r.result.size > MAX_FILE) throw new Error();
      setFile(await r.result.text());
      setMode('open');
    } catch {
      setNote({ text: 'That file could not be read.', bad: true });
    }
  };

  const open = async () => {
    if (!file) return;
    setBusy(true);
    setNote(null);
    try {
      const r = await restore(await openBackup(file, pw));
      reset();
      const parts = [`${r.added} restored.`];
      if (r.same) parts.push(`${r.same} already on this phone.`);
      if (r.clash) parts.push(`${r.clash} skipped because the number is already used.`);
      setNote({ text: parts.join(' ') });
    } catch (e) {
      const text = e instanceof BackupError ? (e.problem === 'wrong-password' ? 'Wrong password, or the file is damaged.' : 'That is not an Invoice Maker backup.') : 'Could not restore. Check free storage and try again.';
      setNote({ text, bad: true });
    } finally {
      setBusy(false);
    }
  };

  if (Platform.OS === 'web') return null;
  const short = pw.length > 0 && pw.length < MIN_PASSWORD;
  return (
    <View>
      <T variant="h3" style={{ marginTop: space.xl, marginBottom: space.xs }}>
        Backup
      </T>
      <T variant="small" muted style={{ marginBottom: space.m }}>
        One encrypted file with all your invoices and business details. Send it to Google Drive, email or yourself on WhatsApp.
      </T>
      {mode === 'none' ? (
        <Row>
          <Button title="Make backup" onPress={() => { setNote(null); setMode('make'); }} disabled={!invoices.length} style={{ flex: 1 }} />
          <Button title="Restore" kind="secondary" onPress={pick} style={{ flex: 1 }} />
        </Row>
      ) : (
        <View>
          <Field label={mode === 'make' ? 'Choose a backup password' : 'Backup password'} hint={mode === 'make' ? `At least ${MIN_PASSWORD} characters. Without it the backup can't be opened, by anyone.` : undefined} error={mode === 'make' && short ? `Use at least ${MIN_PASSWORD} characters.` : undefined} value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" autoCorrect={false} />
          {mode === 'make' ? <Field label="Type it again" error={again && again !== pw ? 'The passwords are different.' : undefined} value={again} onChangeText={setAgain} secureTextEntry autoCapitalize="none" autoCorrect={false} /> : null}
          <Row>
            <Button title="Cancel" kind="secondary" onPress={reset} disabled={busy} style={{ flex: 1 }} />
            <Button title={mode === 'make' ? 'Make backup' : 'Restore'} onPress={mode === 'make' ? make : open} loading={busy} disabled={mode === 'make' ? pw.length < MIN_PASSWORD || pw !== again : !pw} style={{ flex: 1 }} />
          </Row>
          {busy ? (
            <T variant="small" muted style={{ marginTop: space.s }}>
              Working on it. This can take several seconds on an older phone.
            </T>
          ) : null}
        </View>
      )}
      <Note text={note?.text ?? null} bad={note?.bad} />
    </View>
  );
}

export function PinSection() {
  const { locked, setLocked } = useStore();
  const [mode, setMode] = useState<'none' | 'on' | 'off'>('none');
  const [pin, setPinText] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 8);

  const reset = () => {
    setMode('none');
    setPinText('');
    setAgain('');
  };

  const run = async () => {
    setBusy(true);
    setNote(null);
    try {
      if (mode === 'on') {
        await setPin(pin);
        await setLocked(true);
        setNote({ text: 'PIN lock is on.' });
        reset();
      } else {
        const r = await checkPin(pin);
        if (!r.ok && r.reason !== 'missing') {
          setPinText('');
          setNote({ text: r.wait ? `Wrong PIN. Try again in ${Math.ceil(r.wait / 60)} min.` : 'Wrong PIN.', bad: true });
          return;
        }
        await setLocked(false);
        await clearPin();
        setNote({ text: 'PIN lock is off.' });
        reset();
      }
    } catch {
      setNote({ text: 'Could not change the PIN lock. Try again.', bad: true });
    } finally {
      setBusy(false);
    }
  };

  if (!pinSupported) return null;
  return (
    <View>
      <T variant="h3" style={{ marginTop: space.xl, marginBottom: space.xs }}>
        PIN lock
      </T>
      <T variant="small" muted style={{ marginBottom: space.m }}>
        {locked ? 'On. The app asks for the PIN when it opens, and after a minute in the background.' : "Asks for a PIN when the app opens. A forgotten PIN can't be recovered, so make a backup first."}
      </T>
      {mode === 'none' ? (
        <Button title={locked ? 'Turn off PIN lock' : 'Set a PIN'} kind="secondary" onPress={() => { setNote(null); setMode(locked ? 'off' : 'on'); }} />
      ) : (
        <View>
          <Field label={mode === 'on' ? 'New PIN' : 'Current PIN'} hint={mode === 'on' ? '4 to 8 digits' : undefined} value={pin} onChangeText={(v) => setPinText(digits(v))} keyboardType="number-pad" secureTextEntry autoComplete="off" />
          {mode === 'on' ? <Field label="Type it again" error={again.length >= pin.length && again !== pin ? 'The PINs are different.' : undefined} value={again} onChangeText={(v) => setAgain(digits(v))} keyboardType="number-pad" secureTextEntry autoComplete="off" /> : null}
          <Row>
            <Button title="Cancel" kind="secondary" onPress={reset} disabled={busy} style={{ flex: 1 }} />
            <Button title={mode === 'on' ? 'Turn on' : 'Turn off'} onPress={run} loading={busy} disabled={!isPin(pin) || (mode === 'on' && pin !== again)} style={{ flex: 1 }} />
          </Row>
        </View>
      )}
      <Note text={note?.text ?? null} bad={note?.bad} />
    </View>
  );
}
