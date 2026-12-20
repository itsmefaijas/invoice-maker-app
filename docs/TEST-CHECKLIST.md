# Step 4 · Test checklist (Expo Go)

Run `npx expo start`, scan the QR code with **Expo Go** on Android (or the Camera app on iPhone), then go through this list.
Tick each line on a real phone before you give a build to anyone.

## First run
- [ ] App opens with "No invoices yet" and an **Open Settings** button
- [ ] Settings: fill in business name, address, VATIN, phone, email, then **Save**. The button changes to "Saved"
- [ ] Close the app fully and open it again: the details are still there

## Create
- [ ] **New invoice** opens with today's date and number `INV-<year>-0001`
- [ ] Add 2 items: `2 × 180` at 5% and `1 × 45` at 5%. The total shows **OMR 425.250** (VAT 20.250)
- [ ] Change one item to **0%** and then **Exempt**: VAT changes and the total updates at once
- [ ] Switch country to **UAE**: currency shows AED with 2 decimals, and the field is called TRN
- [ ] Switch type to **Quotation**: number becomes `QUO-…`, "Due date" becomes "Valid until"
- [ ] Tax invoice with no customer name: a check warns about it
- [ ] Type a wrong date (e.g. `2026-13-40`): it is flagged
- [ ] Save: you land on the invoice preview

## Share
- [ ] **Share PDF** opens the share sheet; send to yourself on WhatsApp. The PDF opens and shows the Arabic title correctly
- [ ] **Print** opens the print dialog
- [ ] **Share text** sends a readable text summary

## Manage
- [ ] The list shows the invoice and the "Invoiced this month" card
- [ ] Search by customer name and by number
- [ ] Filters: Invoices / Quotes / Overdue (set a due date in the past to test Overdue)
- [ ] **Duplicate** makes a new number with the same items
- [ ] **Edit** keeps the same number; changes are saved
- [ ] **Delete** asks first, then removes it

## Look and feel
- [ ] Phone in dark mode: every screen is readable
- [ ] Settings → Theme: Light / Dark / System all work
- [ ] Big system font size (Accessibility settings): text wraps, nothing is cut off
- [ ] Keyboard never covers the field you are typing in
- [ ] Android back button goes back one screen

## Checks run on the code (2026-12-20)
- `npx tsc --noEmit`: no errors
- `npx expo lint`: no errors
- `npx expo export --platform android`: bundle builds
- Web build driven with Playwright at 390px wide: settings saved, invoice created (OMR 425.250 correct), list and dark mode render, no console errors, no horizontal scroll
