import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';

import { BackupContent, BackupState, mergeInvoices, NO_CHANGES } from './backup';
import { Invoice, Profile, today } from './invoice';
import { colors, Colors, ColorScheme } from './theme';

export type Mode = 'system' | 'light' | 'dark';

interface Data {
  profile: Profile;
  invoices: Invoice[];
  mode: Mode;
  locked: boolean; // a PIN is asked for when the app opens
  backup: BackupState;
}

const KEY = 'ats.invoiceMaker.v1';

const EMPTY: Data = {
  profile: { country: 'OM', name: '', addr: '', vat: '', phone: '', email: '' },
  invoices: [],
  mode: 'system',
  locked: false,
  backup: NO_CHANGES,
};

/** Counts changes that are not in a backup yet. */
const changed = (b: BackupState, n = 1): BackupState => ({ ...b, changes: b.changes + n, since: b.since || today() });

interface Store extends Data {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  scheme: ColorScheme;
  c: Colors;
  saveInvoice: (inv: Invoice) => Promise<Invoice>;
  deleteInvoice: (id: string) => Promise<void>;
  setProfile: (p: Profile) => Promise<void>;
  setMode: (m: Mode) => Promise<void>;
  setLocked: (on: boolean) => Promise<void>;
  restore: (b: BackupContent) => Promise<{ added: number; same: number; clash: number }>;
  backedUp: () => Promise<void>;
  snoozeBackup: () => Promise<void>;
  retry: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [data, setData] = useState<Data>(EMPTY);
  const [status, setStatus] = useState<Store['status']>('loading');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Always holds the newest data, so two quick saves never overwrite each other.
  const latest = useRef(data);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!alive) return;
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<Data>;
          const loaded: Data = {
            profile: { ...EMPTY.profile, ...parsed.profile },
            invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
            mode: parsed.mode === 'light' || parsed.mode === 'dark' ? parsed.mode : 'system',
            locked: parsed.locked === true,
            // Invoices saved before backups existed count as not backed up.
            backup: { ...NO_CHANGES, ...(parsed.backup ?? { changes: parsed.invoices?.length ?? 0, since: parsed.invoices?.length ? today() : '' }) },
          };
          latest.current = loaded;
          setData(loaded);
        }
        setStatus('ready');
      })
      .catch(() => {
        if (!alive) return;
        setError('Saved invoices could not be read from this phone.');
        setStatus('error');
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  const persist = useCallback(async (next: Data) => {
    const before = latest.current;
    latest.current = next;
    try {
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
    } catch (e) {
      // Don't show something as saved when the phone refused it.
      if (latest.current === next) latest.current = before;
      throw e;
    }
    setData(latest.current);
  }, []);

  const saveInvoice = useCallback(
    async (inv: Invoice) => {
      const now = new Date().toISOString();
      const saved: Invoice = { ...inv, createdAt: inv.createdAt || now, updatedAt: now };
      const cur = latest.current;
      const exists = cur.invoices.some((i) => i.id === saved.id);
      await persist({
        ...cur,
        invoices: exists ? cur.invoices.map((i) => (i.id === saved.id ? saved : i)) : [saved, ...cur.invoices],
        backup: changed(cur.backup),
      });
      return saved;
    },
    [persist],
  );

  const deleteInvoice = useCallback(
    async (id: string) => {
      const cur = latest.current;
      await persist({ ...cur, invoices: cur.invoices.filter((i) => i.id !== id), backup: changed(cur.backup) });
    },
    [persist],
  );

  const setProfile = useCallback(async (profile: Profile) => persist({ ...latest.current, profile }), [persist]);
  const setMode = useCallback(async (mode: Mode) => persist({ ...latest.current, mode }), [persist]);

  const setLocked = useCallback(async (locked: boolean) => persist({ ...latest.current, locked }), [persist]);
  const backedUp = useCallback(async () => persist({ ...latest.current, backup: NO_CHANGES }), [persist]);
  const snoozeBackup = useCallback(async () => persist({ ...latest.current, backup: { ...latest.current.backup, snoozed: today() } }), [persist]);
  const restore = useCallback(
    async (b: BackupContent) => {
      const cur = latest.current;
      const { invoices, ...count } = mergeInvoices(cur.invoices, b.invoices);
      const fresh = !cur.profile.name.trim() && !cur.profile.vat.trim();
      await persist({ ...cur, invoices, profile: fresh ? b.profile : cur.profile, backup: count.added && cur.invoices.length ? changed(cur.backup, count.added) : cur.backup });
      return count;
    },
    [persist],
  );

  const scheme: ColorScheme = data.mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : data.mode;

  const value = useMemo<Store>(
    () => ({
      ...data,
      status,
      error,
      scheme,
      c: colors[scheme],
      saveInvoice,
      deleteInvoice,
      setProfile,
      setMode,
      setLocked,
      restore,
      backedUp,
      snoozeBackup,
      retry: () => {
        setError(null);
        setStatus('loading');
        setAttempt((a) => a + 1);
      },
    }),
    [data, status, error, scheme, saveInvoice, deleteInvoice, setProfile, setMode, setLocked, restore, backedUp, snoozeBackup],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
