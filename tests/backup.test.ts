import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';

import { BackupError, mergeInvoices, needsBackup, NO_CHANGES, openBackup, sealBackup } from '../src/backup';
import { Invoice, Profile } from '../src/invoice';

const random = (n: number) => new Uint8Array(randomBytes(n));
const profile: Profile = { country: 'OM', name: 'مؤسسة Test LLC', addr: 'Muscat', vat: 'OM1100000000', phone: '+968 9000 0000', email: 'a@b.om' };
const inv = (over: Partial<Invoice> = {}): Invoice => ({
  id: 'abc123', type: 'tax', no: 'INV-1', issue: '2026-12-01', supply: '', due: '', buyer: { name: 'Buyer', addr: '', vat: '' },
  items: [{ id: 'r1', d: 'Work', q: '1', p: '10.500', r: '5' }], notes: '', country: 'OM',
  createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', ...over,
});
const problem = (p: string) => (e: unknown) => e instanceof BackupError && e.problem === p;

test('a backup opens with its password and gives the same data', async () => {
  const text = await sealBackup({ profile, invoices: [inv()] }, 'correct horse', random);
  assert.ok(!text.includes('Buyer') && !text.includes('INV-1'));
  assert.deepEqual(await openBackup(text, 'correct horse'), { profile, invoices: [inv()] });
});

test('a wrong password or a changed file is refused', async () => {
  const text = await sealBackup({ profile, invoices: [inv()] }, 'correct horse', random);
  await assert.rejects(openBackup(text, 'correct horsf'), problem('wrong-password'));
  const f = JSON.parse(text);
  f.data = (f.data[0] === '0' ? '1' : '0') + f.data.slice(1);
  await assert.rejects(openBackup(JSON.stringify(f), 'correct horse'), problem('wrong-password'));
});

test('other files and extreme settings are refused before any heavy work', async () => {
  const good = JSON.parse(await sealBackup({ profile, invoices: [] }, 'correct horse', random));
  for (const bad of ['', 'hello', '[]', 'null', '{}', JSON.stringify({ ...good, N: 2 ** 30 }), JSON.stringify({ ...good, p: 9999 }), JSON.stringify({ ...good, salt: 'zz' })])
    await assert.rejects(openBackup(bad, 'x'), problem('not-a-backup'));
});

test('bad invoices inside a backup are dropped or cleaned', async () => {
  const bad = [inv({ id: '../x' }), inv({ id: 'new' }), inv({ id: 'okid1', type: 'constructor' as any }), inv({ id: 'okid2', issue: '2026-99-99', country: 'toString' as any, updatedAt: 'junk' }), null as any];
  const { invoices } = await openBackup(await sealBackup({ profile, invoices: bad }, 'correct horse', random), 'correct horse');
  assert.equal(invoices.length, 1);
  assert.equal(invoices[0].issue, '');
  assert.equal(invoices[0].country, 'OM');
});

test('restore keeps the newer copy and never uses a number twice', () => {
  const later = '2026-12-05T00:00:00.000Z';
  const r = mergeInvoices(
    [inv({ id: 'aaaa', no: 'INV-1', updatedAt: later }), inv({ id: 'bbbb', no: 'INV-2' })],
    [inv({ id: 'aaaa', no: 'INV-1', notes: 'old' }), inv({ id: 'bbbb', no: 'INV-2', notes: 'newer', updatedAt: later }), inv({ id: 'cccc', no: 'INV-1' }), inv({ id: 'dddd', no: 'INV-3' })],
  );
  assert.deepEqual([r.added, r.same, r.clash], [2, 1, 1]);
  assert.equal(r.invoices.find((i) => i.id === 'aaaa')?.notes, '');
  assert.equal(r.invoices.find((i) => i.id === 'bbbb')?.notes, 'newer');
});

test('the reminder shows after 5 changes or 7 days, and can wait a day', () => {
  const since = '2026-12-01';
  assert.equal(needsBackup(NO_CHANGES, since), false);
  assert.equal(needsBackup({ changes: 4, since, snoozed: '' }, '2026-12-07'), false);
  assert.equal(needsBackup({ changes: 5, since, snoozed: '' }, since), true);
  assert.equal(needsBackup({ changes: 1, since, snoozed: '' }, '2026-12-08'), true);
  assert.equal(needsBackup({ changes: 9, since, snoozed: '2026-12-08' }, '2026-12-08'), false);
});
