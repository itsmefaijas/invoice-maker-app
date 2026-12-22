# Step 1 · Plan — Invoice Maker app

## Who it is for
Small shops, freelancers and service businesses in **Oman** and the **UAE** who need a proper VAT invoice or quotation on their phone, to send on WhatsApp in under a minute.

## Problem
Most small businesses make invoices in Word or by hand. Totals and VAT are worked out on a calculator, the VAT number is often missing, and nothing is saved in one place.

## What it does (v1)
1. Business profile: name, address, VATIN (Oman) or TRN (UAE), phone, email.
2. Create a **tax invoice**, **simplified invoice** or **quotation**, with English and Arabic titles.
3. Items with quantity, unit price and VAT per item (5%, 0% or exempt).
4. Totals worked out per line: OMR to 3 decimals, AED to 2.
5. Automatic numbering: `INV-2026-0001`, `QUO-2026-0001`.
6. Checks before sharing: missing VAT number, missing customer, empty items.
7. Share as a **PDF** (WhatsApp, email, Drive…), print, or share as plain text.
8. Invoice list with search, filters (invoices, quotes, overdue) and a "this month" total.
9. Edit, duplicate and delete invoices.
10. Light and dark mode.

## Screens
| Screen | Route | Purpose |
|---|---|---|
| Invoices | `/` | List, search, filters, month total, "New invoice" |
| Edit | `/invoice/[id]` | Create (`new`), edit, or duplicate (`new?copy=<id>`) |
| View | `/view/[id]` | Preview, share PDF, print, share text, edit, duplicate, delete |
| Settings | `/settings` | Business profile, theme, about |

## Data
Everything is stored **on the phone** with AsyncStorage under one key (`ats.invoiceMaker.v1`). No account, no server, no internet needed.

## Design
Theme B, Clean Minimal: white or slate background, blue `#2563EB` accent, Inter font, 16px card corners, 48px minimum touch targets.

## Added in 1.1
- Encrypted backup and restore as a file, with a reminder
- PIN lock
- Not-a-Fawtara-e-invoice notice

## Not yet (roadmap)
- Logo on the PDF
- Paid / unpaid status and payment reminders
- Customer address book
- Oman e-invoicing (Fawtara) fields once the format is final
