# Step 5 · Security audit

Audit date: 2026-12-22 · Version 1.1.0

## Summary
The app has **no server, no login, no API keys and makes no network requests**. All data stays on the phone. The main risks are losing data and leaking it when sharing, not hacking.

## Checked

| Area | Result |
|---|---|
| Secrets in code | None. `grep` for keys, tokens and `http://` found nothing. `.env`, keystores, `credentials.json`, `*.apk` and `*.aab` are in `.gitignore` |
| Network | No `fetch` or other network calls. Works in airplane mode |
| Storage | AsyncStorage on the device. It is not encrypted, but it is private to the app. Invoices hold business data, not passwords or card numbers |
| Backup file | Encrypted with XChaCha20-Poly1305. The key is made from the user's password with scrypt (N=32768, r=8, p=1) and a random salt, so a changed file or a wrong password is refused. Libraries: `@noble/ciphers` and `@noble/hashes`. The temporary copy in the app's cache is deleted after sharing |
| Restore | Every field is checked and shortened before it is saved. The newer copy of an invoice wins, and an invoice number is never used twice |
| PIN lock | Only a salted hash is kept, in Android Keystore / iOS Keychain storage. After 5 wrong tries the app waits 30 seconds, doubling up to 1 hour, also after a restart |
| PDF / HTML | Every value typed by the user is HTML-escaped (`& < > " '`) before it goes into the PDF, so a customer name can't inject markup |
| Input | Numbers are parsed safely: text that is not a number counts as 0, so totals never show "NaN". Negative amounts are flagged. Dates are checked as real calendar dates |
| Corrupt data | If saved data can't be read, the app shows an error with **Try again** instead of crashing or wiping the data |
| Permissions | No camera, location, contacts or microphone. Sharing uses the system share sheet |
| Debug output | No `console.log` left in the app |
| Dependencies | `npm audit --omit=dev` on 2026-12-22: 14 findings (12 high, 2 moderate), all from two packages, `plist` and `minimatch`, inside Expo's build tools. They run on the developer's computer while building and are **not shipped in the app**. npm's only offered fix downgrades to Expo 52, so they are left until Expo updates them |

## Known limits
- **Uninstalling deletes all invoices.** The app reminds users to make a backup after 5 changes or 7 days.
- The PIN keeps other people who hold the unlocked phone out of the app. It does not encrypt the saved invoices, so it is not protection against someone with special tools or a rooted phone. A PIN is short; the phone's own screen lock matters more.
- If the phone's secure storage is reset (for example after moving to a new phone), the PIN is gone and the lock turns itself off, so the owner is never shut out.
- A forgotten PIN or backup password can't be recovered by anyone.
- The app can't tell whether a shared backup file arrived, so it asks the user to check.
- A PDF sent on WhatsApp is out of the app's control once sent.

## Before each release
```bash
npx tsc --noEmit
npx expo lint
npm test
npm audit --omit=dev
grep -rnE "console\.|apiKey|secret|token|http://" src
```
