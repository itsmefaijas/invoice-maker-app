# Step 5 · Security audit

Audit date: 2026-12-20 · Version 1.0.0

## Summary
The app has **no server, no login, no API keys and makes no network requests**. All data stays on the phone. The main risks are losing data and leaking it when sharing, not hacking.

## Checked

| Area | Result |
|---|---|
| Secrets in code | None. `grep` for keys, tokens and `http://` found nothing. `.env`, keystores, `credentials.json`, `*.apk` and `*.aab` are in `.gitignore` |
| Network | No `fetch` or other network calls. Works in airplane mode |
| Storage | AsyncStorage on the device. It is not encrypted, but it is private to the app. Invoices hold business data, not passwords or card numbers |
| PDF / HTML | Every value typed by the user is HTML-escaped (`& < > " '`) before it goes into the PDF, so a customer name can't inject markup |
| Input | Numbers are parsed safely: text that is not a number counts as 0, so totals never show "NaN". Negative amounts are flagged. Dates are checked as real calendar dates |
| Corrupt data | If saved data can't be read, the app shows an error with **Try again** instead of crashing or wiping the data |
| Permissions | No camera, location, contacts or microphone. Sharing uses the system share sheet |
| Debug output | No `console.log` left in the app |
| Dependencies | `npm audit --omit=dev`: 3 *moderate* findings, all in `minimatch` inside Expo's build tool `@expo/fingerprint`. That code runs on the developer's computer while building and is **not shipped in the app**. npm's only offered fix downgrades to Expo 52, so it is left until Expo updates it |

## Known limits
- **Uninstalling deletes all invoices.** Users should share or save the PDF of anything they must keep. Backup and restore is on the roadmap.
- Anyone who can unlock the phone can open the app. A PIN lock could be added later.
- A PDF sent on WhatsApp is out of the app's control once sent.

## Before each release
```bash
npx tsc --noEmit
npx expo lint
npm audit --omit=dev
grep -rnE "console\.|apiKey|secret|token|http://" src
```
