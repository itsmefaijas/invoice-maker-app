// PIN lock. Only a salted hash is kept, in the phone's secure storage (Android Keystore / iOS Keychain).
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'ats.invoiceMaker.pin';
const FREE_TRIES = 5;

interface Saved {
  salt: string;
  hash: string;
  fails: number;
  until: number; // no new try before this time
}
export type PinResult = { ok: true } | { ok: false; reason: 'wrong' | 'wait' | 'missing'; wait: number };

export const pinSupported = Platform.OS !== 'web';
export const isPin = (s: string) => /^\d{4,8}$/.test(s);

const hash = (salt: string, pin: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
const write = (s: Saved) => SecureStore.setItemAsync(KEY, JSON.stringify(s), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });

export async function setPin(pin: string) {
  const salt = Crypto.randomUUID();
  await write({ salt, hash: await hash(salt, pin), fails: 0, until: 0 });
}

export const clearPin = () => SecureStore.deleteItemAsync(KEY);

/** Seconds to wait after this many wrong PINs: none for the first 4, then 30 s, doubling up to 1 hour. */
export const waitAfter = (fails: number) => (fails < FREE_TRIES ? 0 : Math.min(30 * 2 ** (fails - FREE_TRIES), 3600));

export async function checkPin(pin: string): Promise<PinResult> {
  const raw = await SecureStore.getItemAsync(KEY);
  if (!raw) return { ok: false, reason: 'missing', wait: 0 };
  const s = JSON.parse(raw) as Saved;
  const left = Math.ceil((s.until - Date.now()) / 1000);
  if (left > 0) return { ok: false, reason: 'wait', wait: Math.min(left, 3600) };
  if ((await hash(s.salt, pin)) === s.hash) {
    if (s.fails) await write({ ...s, fails: 0, until: 0 });
    return { ok: true };
  }
  const fails = s.fails + 1;
  const wait = waitAfter(fails);
  await write({ ...s, fails, until: wait ? Date.now() + wait * 1000 : 0 });
  return { ok: false, reason: 'wrong', wait };
}
