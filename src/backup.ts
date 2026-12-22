// Encrypted backups and the merge used when one is restored. No React here, so it is easy to test.
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';

import { COUNTRY, Country, DOC, DocType, Invoice, isDate, Item, Profile, Rate } from './invoice';

const APP = 'ats-invoice-maker-app';
export const MIN_PASSWORD = 8;
// The work it takes to turn the password into a key. Stored in each file, so it can be raised later.
const KDF = { N: 2 ** 15, r: 8, p: 1 };

export interface BackupContent {
  profile: Profile;
  invoices: Invoice[];
}
export type RandomBytes = (n: number) => Uint8Array;
export type BackupProblem = 'not-a-backup' | 'wrong-password';

export class BackupError extends Error {
  constructor(public problem: BackupProblem) {
    super(problem);
  }
}

const keyFrom = (password: string, salt: Uint8Array, k: typeof KDF) =>
  scryptAsync(utf8ToBytes(password.normalize('NFKC')), salt, { ...k, dkLen: 32, asyncTick: 16 });

export async function sealBackup(content: BackupContent, password: string, random: RandomBytes): Promise<string> {
  const salt = random(16);
  const nonce = random(24);
  const key = await keyFrom(password, salt, KDF);
  const data = xchacha20poly1305(key, nonce).encrypt(utf8ToBytes(JSON.stringify(content)));
  return JSON.stringify({ app: APP, version: 1, kdf: 'scrypt', ...KDF, salt: bytesToHex(salt), nonce: bytesToHex(nonce), data: bytesToHex(data) });
}

export async function openBackup(text: string, password: string): Promise<BackupContent> {
  let salt: Uint8Array, nonce: Uint8Array, data: Uint8Array, k: typeof KDF;
  try {
    const f = JSON.parse(text);
    k = { N: f.N, r: f.r, p: f.p };
    // Limits stop a damaged or hostile file from freezing the phone.
    const sane = [2 ** 14, 2 ** 15, 2 ** 16, 2 ** 17].includes(k.N) && k.r === 8 && Number.isInteger(k.p) && k.p >= 1 && k.p <= 4;
    if (f.app !== APP || f.version !== 1 || f.kdf !== 'scrypt' || !sane) throw new Error();
    salt = hexToBytes(f.salt);
    nonce = hexToBytes(f.nonce);
    data = hexToBytes(f.data);
    if (salt.length !== 16 || nonce.length !== 24 || data.length < 16) throw new Error();
  } catch {
    throw new BackupError('not-a-backup');
  }
  const key = await keyFrom(password, salt, k);
  let plain: Uint8Array;
  try {
    plain = xchacha20poly1305(key, nonce).decrypt(data);
  } catch {
    throw new BackupError('wrong-password');
  }
  try {
    const c = JSON.parse(new TextDecoder().decode(plain));
    if (!Array.isArray(c.invoices)) throw new Error();
    return { profile: cleanProfile(c.profile), invoices: c.invoices.map(cleanInvoice).filter((i: Invoice | null): i is Invoice => !!i) };
  } catch {
    throw new BackupError('not-a-backup');
  }
}

const str = (v: unknown, max = 300) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '');
const country = (v: unknown): Country => (typeof v === 'string' && Object.hasOwn(COUNTRY, v) ? (v as Country) : 'OM');
const time = (v: unknown) => {
  const t = Date.parse(str(v));
  return Number.isNaN(t) ? new Date(0).toISOString() : new Date(t).toISOString();
};

function cleanProfile(p: any): Profile {
  return { country: country(p?.country), name: str(p?.name), addr: str(p?.addr), vat: str(p?.vat, 60), phone: str(p?.phone, 60), email: str(p?.email) };
}

function cleanInvoice(i: any): Invoice | null {
  if (!i || typeof i !== 'object' || !/^[a-z0-9]{4,40}$/.test(str(i.id)) || i.id === 'new' || typeof i.type !== 'string' || !Object.hasOwn(DOC, i.type) || !Array.isArray(i.items)) return null;
  const date = (v: unknown) => (isDate(str(v)) ? str(v) : '');
  return {
    id: i.id,
    type: i.type as DocType,
    no: str(i.no, 60),
    issue: date(i.issue),
    supply: date(i.supply),
    due: date(i.due),
    buyer: { name: str(i.buyer?.name), addr: str(i.buyer?.addr), vat: str(i.buyer?.vat, 60) },
    items: i.items.slice(0, 500).map(
      (it: any, n: number): Item => ({ id: str(it?.id, 40) || `r${n}`, d: str(it?.d, 500), q: str(it?.q, 20), p: str(it?.p, 20), r: (['5', '0', 'ex'].includes(it?.r) ? it.r : '5') as Rate }),
    ),
    notes: str(i.notes, 4000),
    country: country(i.country),
    createdAt: time(i.createdAt),
    updatedAt: time(i.updatedAt),
  };
}

/** Adds a backup to what is on the phone. The newer copy of an invoice wins, and a number is never used twice. */
export function mergeInvoices(mine: Invoice[], theirs: Invoice[]) {
  const byId = new Map(mine.map((i) => [i.id, i]));
  const owner = new Map(mine.map((i) => [i.no, i.id]));
  let added = 0;
  let same = 0;
  let clash = 0;
  for (const inv of theirs) {
    const have = byId.get(inv.id);
    if (have && have.updatedAt >= inv.updatedAt) same++;
    else if (inv.no && owner.has(inv.no) && owner.get(inv.no) !== inv.id) clash++;
    else {
      byId.set(inv.id, inv);
      owner.set(inv.no, inv.id);
      added++;
    }
  }
  return { invoices: [...byId.values()], added, same, clash };
}

export interface BackupState {
  changes: number;
  since: string; // date of the first change that is not in a backup, or ''
  snoozed: string; // date the reminder was put off
}
export const NO_CHANGES: BackupState = { changes: 0, since: '', snoozed: '' };

export function needsBackup(b: BackupState, today: string) {
  if (!b.changes || b.snoozed === today) return false;
  const age = b.since ? (Date.parse(today) - Date.parse(b.since)) / 86_400_000 : 0;
  return b.changes >= 5 || age >= 7;
}
