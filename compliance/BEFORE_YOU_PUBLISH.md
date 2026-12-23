# Before You Publish — QuoteSnap (`com.vasuar.quotesnap`)

This checklist covers every unpublished field and manual non-code step required before launching **QuoteSnap** on the web or Google Play Store.

> **Disclaimer:** Engineering compliance scaffold only — have qualified legal counsel review policies and disclosures before commercial launch.

---

## 1. Replace `TODO_*` Values in Central Config

Edit **[`src/compliance/compliance.config.ts`](../src/compliance/compliance.config.ts)** and replace:

| Field | Current Placeholder | Replace With |
| --- | --- | --- |
| `legalEntityName` | `TODO_LEGAL_NAME` | Registered company / sole-proprietorship name |
| `registeredLocation` | `TODO_CITY_STATE_INDIA` | City, State, India |
| `supportEmail` | `TODO_SUPPORT_EMAIL@example.com` | Active monitored support mailbox |
| `grievanceOfficerName` | `TODO_GRIEVANCE_OFFICER_NAME` | Designated Grievance Officer name (India DPDP / Consumer Rules) |
| `grievanceOfficerEmail` | `TODO_GRIEVANCE_EMAIL@example.com` | Monitored grievance mailbox (48h acknowledgment SLA) |
| `accessibilityEmail` | `TODO_SUPPORT_EMAIL@example.com` | Accessibility feedback mailbox |

Also update **[`src/config.ts`](../src/config.ts)**:
- `privacyContactEmail` → match your support/privacy mailbox
- `ADMOB_CONFIG.isTesting` → set to `false` for release
- `ADMOB_CONFIG.androidBannerId` → replace test ID `ca-app-pub-3940256099942544/6300978111` with live Banner Ad Unit ID
- `ADMOB_CONFIG.androidInterstitialId` → replace test ID `ca-app-pub-3940256099942544/1033173712` with live Interstitial Ad Unit ID
- `ADMOB_CONFIG.androidAppId` → replace test ID `ca-app-pub-3940256099942544~3347511713` (and in `AndroidManifest.xml`)

And set **[`.env.local`](../.env.example)**:
- `VITE_PUBLIC_BASE_URL=https://your-real-domain.com`

---

## 2. Production Monetization Wiring

- Replace `MockPlayBillingAdapter` in [`src/services/entitlementService.ts`](../src/services/entitlementService.ts) with a live **Google Play Billing** Capacitor adapter (or RevenueCat) wired to SKUs:
  - `quotesnap_pro_monthly`
  - `quotesnap_pro_yearly`
  - `quotesnap_pro_lifetime`
- Remove or gate the `Local Test Mock Toggle (Free ↔ Pro)` button inside [`src/screens/ProfileScreen.tsx`](../src/screens/ProfileScreen.tsx) behind `!import.meta.env.PROD`.
- Configure Google AdMob **UMP (User Messaging Platform)** GDPR/US-state message inside the AdMob console before enabling personalized ads.

---

## 3. Hosting Legal Routes & HTTP Security Headers

Host the built `dist/` site on **HTTPS** with SPA fallback so direct links resolve cleanly without login:
- `https://<domain>/privacy-policy`
- `https://<domain>/terms`
- `https://<domain>/cookies`
- `https://<domain>/grievance`
- `https://<domain>/accessibility`
- `https://<domain>/licenses`

Apply these HTTP response headers on your static host (Vercel / Netlify / Cloudflare / Nginx):
```text
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(self), microphone=(), geolocation=()
Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```

---

## 4. Legal, Vendor & Tax Checklist

- [ ] Review Privacy Policy, Terms, and Grievance SLA with legal counsel (India DPDP Act 2023/Rules 2025, GDPR, CCPA/CPRA).
- [ ] Review and accept **Google AdMob** Data Processing / Controller terms & **Google Play Billing** agreements.
- [ ] Register **GST / business tax** details as applicable for digital subscription/in-app revenue in India and verify Google Play merchant tax profile.
- [ ] Set up a real forwarding/ticketing inbox for Grievance Officer emails (48-hour ack, 30-day Consumer Rules, 90-day DPDP maximum).
- [ ] Complete Google Play Console **Data Safety**, **Ads Declaration**, **App Content**, and **Target Audience (18+)** forms using [`PLAY_STORE_DATA_SAFETY.md`](./PLAY_STORE_DATA_SAFETY.md).
- [ ] Run `npx cap add android && npx cap sync android`, verify `compileSdkVersion = 36` / `targetSdkVersion = 36` in `android/variables.gradle`, and test edge-to-edge safe areas + camera + photo picker + AdMob test ads on a physical Android 16 device.
