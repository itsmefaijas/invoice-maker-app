# Invoice Maker — phone app for Oman & UAE

Make a proper **VAT invoice or quotation on your phone** and send it as a PDF on WhatsApp in under a minute.
Built with Expo (React Native) for Android and iPhone. Works offline. No account, no server: invoices stay on the phone.

<p>
  <img src="docs/screens/5-list.jpg" width="200" alt="Invoice list with this month's total">
  <img src="docs/screens/3-edit.jpg" width="200" alt="Editing an invoice with items and VAT">
  <img src="docs/screens/4-view.jpg" width="200" alt="Invoice preview with Share PDF button">
  <img src="docs/screens/6-dark-empty.jpg" width="200" alt="Dark mode">
</p>

## Features
- **Tax invoice, simplified invoice and quotation**, with English and Arabic titles (فاتورة ضريبية)
- **Oman** (OMR, 3 decimals, VATIN) and **UAE** (AED, 2 decimals, TRN)
- VAT per item: **5%, 0% or exempt**, rounded per line
- Automatic numbering: `INV-2026-0001`, `QUO-2026-0001`
- Checks before you share: missing VAT number, customer, items, bad dates, duplicate numbers
- **Share PDF** to WhatsApp, email or Drive · **Print** · **Share as text**
- List with search, filters (invoices, quotes, overdue) and "invoiced this month"
- Edit, duplicate, delete
- **Encrypted backup and restore**: one password-protected file you keep in Google Drive, email or WhatsApp, with a reminder when changes are not backed up
- **PIN lock** (optional): asked when the app opens and after a minute in the background
- Light, dark or system theme · large touch targets · works with big system fonts

## Run it on your phone (Expo Go)
You need [Node.js](https://nodejs.org) 22.13 or newer (the current LTS is fine) and the **Expo Go** app on your phone.

```bash
git clone https://github.com/itsmefaijas/invoice-maker-app.git
cd invoice-maker-app
npm install
npx expo start
```
Scan the QR code: on Android with Expo Go, on iPhone with the Camera app. The phone and computer must be on the same Wi-Fi; if they are not, run `npx expo start --tunnel`.

## Build an APK (install without the Play Store)
```bash
npm install -g eas-cli
eas login                      # free Expo account
eas build -p android --profile preview
```
After about 10–20 minutes EAS gives a link to an `.apk`. Open it on an Android phone to install (allow "install unknown apps" once).
`eas build -p android --profile production` makes an `.aab` for the Play Store later.

## Checks
```bash
npm run typecheck       # TypeScript, strict
npm run lint            # ESLint (expo config)
npm test                # backup, restore and reminder rules
npx expo export --platform android   # confirms the app bundles
```
Full manual test list: [docs/TEST-CHECKLIST.md](docs/TEST-CHECKLIST.md)

## How it was built: the 7 steps
| Step | Where |
|---|---|
| 1. Plan | [docs/PLAN.md](docs/PLAN.md) |
| 2. Build in Expo | `src/`: Expo Router screens, AsyncStorage store, invoice maths in `src/invoice.ts` |
| 3. Design | Theme B, Clean Minimal: `src/theme.ts` (blue `#2563EB`, Inter font, light and dark) |
| 4. Test with Expo Go | [docs/TEST-CHECKLIST.md](docs/TEST-CHECKLIST.md) |
| 5. Security audit | [docs/SECURITY.md](docs/SECURITY.md) |
| 6. Fix errors | typecheck, lint, tests and Android export all clean |
| 7. Push to GitHub | this repo |

## Project layout
```
src/
  app/
    _layout.tsx        fonts, theme, navigation stack
    index.tsx          invoice list
    invoice/[id].tsx   create / edit / duplicate
    view/[id].tsx      preview, PDF, share, delete
    settings.tsx       business profile, theme
  components/ui.tsx    buttons, cards, fields, segmented control
  components/safety.tsx  backup and PIN sections in Settings
  components/lock.tsx  PIN screen
  backup.ts            encrypted backup, restore, reminder rules
  pin.ts               PIN check and waiting time
  invoice.ts           types, totals, VAT, numbering, PDF HTML
  store.tsx            saved data (AsyncStorage)
  theme.ts             colours, fonts, spacing
```

## Privacy and limits
- Data is saved only on the phone. **Uninstalling the app deletes your invoices**, so make a backup now and then, and keep its password safe: nobody can open the backup without it.
- **This is not a Fawtara e-invoice.** The app makes PDF invoices and does not send anything to the Oman Tax Authority. When e-invoicing applies to your business, use an accredited provider.
- This app helps you prepare invoices. Check your VAT obligations with the Oman Tax Authority or the UAE FTA.

## Credits
Made by **Faijas · [AutoTechServe](https://github.com/itsmefaijas)**: digital tools for small businesses in Oman and the UAE.

## License
[MIT](LICENSE) © 2026 Faijas Thacharakkal
