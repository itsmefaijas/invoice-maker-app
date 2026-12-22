// Invoice data, VAT maths and the printable HTML. No React here, so it is easy to test.

export type Country = 'OM' | 'AE';
export type DocType = 'tax' | 'simple' | 'quote';
export type Rate = '5' | '0' | 'ex';

export interface Item {
  id: string;
  d: string; // description
  q: string; // quantity, kept as typed
  p: string; // unit price, kept as typed
  r: Rate;
}

export interface Party {
  name: string;
  addr: string;
  vat: string;
}

export interface Invoice {
  id: string;
  type: DocType;
  no: string;
  issue: string; // YYYY-MM-DD
  supply: string;
  due: string;
  buyer: Party;
  items: Item[];
  notes: string;
  country: Country;
  createdAt: string;
  updatedAt: string;
}

export interface Profile {
  country: Country;
  name: string;
  addr: string;
  vat: string;
  phone: string;
  email: string;
}

export const COUNTRY: Record<Country, { cur: string; dec: number; vat: string; label: string }> = {
  OM: { cur: 'OMR', dec: 3, vat: 'VATIN', label: 'Oman' },
  AE: { cur: 'AED', dec: 2, vat: 'TRN', label: 'UAE' },
};

export const DOC: Record<DocType, { en: string; ar: string; prefix: string }> = {
  tax: { en: 'Tax invoice', ar: 'فاتورة ضريبية', prefix: 'INV' },
  simple: { en: 'Simplified tax invoice', ar: 'فاتورة ضريبية مبسطة', prefix: 'INV' },
  quote: { en: 'Quotation', ar: 'عرض سعر', prefix: 'QUO' },
};

export const NOT_FAWTARA =
  'This app makes PDF invoices. It is not a Fawtara e-invoicing service and does not send invoices to the Oman Tax Authority. When e-invoicing applies to your business, use an accredited provider.';

export const RATES: { value: Rate; label: string }[] = [
  { value: '5', label: '5%' },
  { value: '0', label: '0%' },
  { value: 'ex', label: 'Exempt' },
];

const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());
export const addDays = (s: string, n: number) => {
  const [y, m, d] = s.split('-').map(Number);
  return ymd(new Date(y, m - 1, d + n));
};
export const isDate = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(y, m - 1, d);
  return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d;
};
export const showDate = (s: string) => {
  if (!isDate(s)) return s;
  const [y, m, d] = s.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[m - 1]} ${y}`;
};

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const blankItem = (): Item => ({ id: newId(), d: '', q: '1', p: '', r: '5' });

export function blankInvoice(country: Country, type: DocType = 'tax'): Invoice {
  const t = today();
  return {
    id: '',
    type,
    no: '',
    issue: t,
    supply: t,
    due: addDays(t, 30),
    buyer: { name: '', addr: '', vat: '' },
    items: [blankItem()],
    notes: '',
    country,
    createdAt: '',
    updatedAt: '',
  };
}

export function nextNumber(all: Invoice[], type: DocType, year = new Date().getFullYear()): string {
  const prefix = `${DOC[type].prefix}-${year}-`;
  const used = all
    .map((i) => i.no)
    .filter((n) => n.startsWith(prefix))
    .map((n) => parseInt(n.slice(prefix.length), 10) || 0);
  return prefix + String((used.length ? Math.max(...used) : 0) + 1).padStart(4, '0');
}

const num = (s: string) => {
  const v = parseFloat(String(s).replace(/,/g, ''));
  return Number.isFinite(v) ? v : 0;
};

export function totals(inv: Invoice) {
  const dec = COUNTRY[inv.country].dec;
  const f = 10 ** dec;
  const round = (v: number) => Math.round((v + Number.EPSILON) * f) / f;
  const byRate: Partial<Record<Rate, { net: number; vat: number }>> = {};
  let sub = 0;
  let vat = 0;
  const lines = inv.items.map((it) => {
    const q = num(it.q);
    const p = num(it.p);
    const net = round(q * p);
    const v = round((net * (it.r === '5' ? 5 : 0)) / 100);
    sub += net;
    vat += v;
    const b = byRate[it.r] ?? { net: 0, vat: 0 };
    b.net += net;
    b.vat += v;
    byRate[it.r] = b;
    return { ...it, qn: q, pn: p, net, vat: v };
  });
  return { lines, sub: round(sub), vat: round(vat), total: round(sub + vat), byRate };
}

export function money(v: number, country: Country) {
  const { dec } = COUNTRY[country];
  const fixed = v.toFixed(dec);
  const [int, frac] = fixed.split('.');
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (frac ? '.' + frac : '');
}

export interface Check {
  ok: boolean;
  text: string;
}

export function checks(inv: Invoice, profile: Profile, all: Invoice[]): Check[] {
  const c = COUNTRY[inv.country];
  const quote = inv.type === 'quote';
  const t = totals(inv);
  return [
    { ok: !!profile.name.trim(), text: 'Your business name (Settings)' },
    { ok: quote || !!profile.vat.trim(), text: `Your ${c.vat}, required on a tax invoice (Settings)` },
    { ok: !!inv.no.trim(), text: 'A document number' },
    { ok: !all.some((o) => o.no === inv.no && o.id !== inv.id), text: 'Number not used by another saved document' },
    { ok: isDate(inv.issue), text: 'Issue date as YYYY-MM-DD' },
    { ok: !inv.due || isDate(inv.due), text: `${quote ? 'Valid-until' : 'Due'} date as YYYY-MM-DD` },
    { ok: quote || inv.type === 'simple' || !!inv.buyer.name.trim(), text: 'Customer name' },
    { ok: t.lines.some((l) => l.d.trim() && l.qn > 0), text: 'At least one item with a description and quantity' },
    { ok: !t.lines.some((l) => l.qn < 0 || l.pn < 0), text: 'No negative amounts' },
  ];
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string);

/** A self-contained A4 page for expo-print. Every user value is escaped. */
export function invoiceHtml(inv: Invoice, profile: Profile): string {
  const c = COUNTRY[inv.country];
  const d = DOC[inv.type];
  const t = totals(inv);
  const m = (v: number) => money(v, inv.country);
  const quote = inv.type === 'quote';
  const rateLabel = (r: Rate) => (r === '5' ? '5%' : r === '0' ? '0%' : 'Exempt');
  const rateRows = (Object.keys(t.byRate) as Rate[])
    .map((r) => {
      const b = t.byRate[r]!;
      const label = r === '5' ? `VAT 5% on ${m(b.net)}` : r === '0' ? `Zero-rated ${m(b.net)}` : `Exempt ${m(b.net)}`;
      return `<tr><td>${label}</td><td class="r">${m(b.vat)}</td></tr>`;
    })
    .join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
@page{size:A4;margin:16mm}
body{font-family:-apple-system,Roboto,"Segoe UI",Arial,sans-serif;color:#0F172A;font-size:12px;margin:0}
.top{display:flex;justify-content:space-between;gap:16px;border-bottom:3px solid #0F172A;padding-bottom:12px}
.seller b{font-size:18px;display:block;margin-bottom:2px}
.ttl{text-align:right}.ttl .en{font-size:24px;font-weight:700;color:#2563EB}.ttl .ar{font-size:16px;color:#2563EB;direction:rtl}
.meta{display:flex;gap:28px;margin:14px 0}.k{font-size:10px;color:#64748B}
table{width:100%;border-collapse:collapse;margin-top:10px}
th{font-size:10px;color:#64748B;text-align:left;border-bottom:1.5px solid #0F172A;padding:6px 4px;font-weight:600}
td{padding:7px 4px;border-bottom:1px solid #E2E8F0;vertical-align:top}
.r{text-align:right;white-space:nowrap}
.tot{width:300px;margin-left:auto;margin-top:12px}.tot td{border:0;padding:4px}
.tot .g td{border-top:2.5px solid #0F172A;font-weight:700;font-size:15px;padding-top:8px}
.foot{margin-top:18px;color:#64748B;white-space:pre-wrap}
</style></head><body>
<div class="top"><div class="seller"><b>${esc(profile.name || 'Your business')}</b>${esc(profile.addr)}<br>
${profile.vat ? `${c.vat}: ${esc(profile.vat)}<br>` : ''}${esc([profile.phone, profile.email].filter(Boolean).join(' · '))}</div>
<div class="ttl"><div class="en">${d.en}</div><div class="ar">${d.ar}</div></div></div>
<div class="meta">
<div><div class="k">${quote ? 'Quotation' : 'Invoice'} number</div><b>${esc(inv.no)}</b></div>
<div><div class="k">Date of issue</div>${esc(showDate(inv.issue))}</div>
${!quote && inv.supply ? `<div><div class="k">Date of supply</div>${esc(showDate(inv.supply))}</div>` : ''}
${inv.due ? `<div><div class="k">${quote ? 'Valid until' : 'Due date'}</div>${esc(showDate(inv.due))}</div>` : ''}
</div>
<div><div class="k">Bill to</div><b>${esc(inv.buyer.name || 'Customer')}</b><br>${esc(inv.buyer.addr)}${inv.buyer.vat ? `<br>${c.vat}: ${esc(inv.buyer.vat)}` : ''}</div>
<table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Unit price</th><th class="r">VAT</th><th class="r">VAT amount</th><th class="r">Amount (${c.cur})</th></tr></thead><tbody>
${t.lines.map((l) => `<tr><td>${esc(l.d)}</td><td class="r">${esc(l.qn)}</td><td class="r">${m(l.pn)}</td><td class="r">${rateLabel(l.r)}</td><td class="r">${m(l.vat)}</td><td class="r">${m(l.net)}</td></tr>`).join('')}
</tbody></table>
<table class="tot"><tr><td>Subtotal, excl. VAT</td><td class="r">${m(t.sub)}</td></tr>${rateRows}
<tr class="g"><td>Total ${c.cur}</td><td class="r">${m(t.total)}</td></tr></table>
${inv.notes ? `<div class="foot">${esc(inv.notes)}</div>` : ''}
</body></html>`;
}

export function invoiceText(inv: Invoice, profile: Profile): string {
  const c = COUNTRY[inv.country];
  const t = totals(inv);
  const m = (v: number) => money(v, inv.country);
  return [
    `${DOC[inv.type].en} ${inv.no}`,
    `${profile.name}${profile.vat ? ` (${c.vat} ${profile.vat})` : ''}`,
    `To: ${inv.buyer.name}`,
    `Date: ${showDate(inv.issue)}`,
    '',
    ...t.lines.map((l) => `${l.d}: ${l.qn} × ${m(l.pn)} = ${m(l.net)} + VAT ${m(l.vat)}`),
    '',
    `Subtotal: ${c.cur} ${m(t.sub)}`,
    `VAT: ${c.cur} ${m(t.vat)}`,
    `Total: ${c.cur} ${m(t.total)}`,
    inv.notes ? `\n${inv.notes}` : '',
  ].join('\n');
}
