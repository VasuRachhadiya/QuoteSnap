# QuoteSnap

100% offline-first mobile quoting utility (`com.vasuar.quotesnap`) built with **Vite**, **React**, **TypeScript**, and **Tailwind CSS**, configured for **Capacitor v8+** targeting **Android API 36+ (Android 16)**.

## Features

- **100% Offline-First Storage** — All quotes, rate book items, business profile, compressed site photos (`maxWidth: 1024px`, JPEG `0.72`), signatures, and company logo live locally in **IndexedDB** (`quotesnap_db`) with lightweight UI settings in `localStorage`. Zero external APIs or login screens.
- **4 Bottom-Tab Industrial Screens**:
  1. **Dashboard** — Monthly quote volume, Approved value, Pending count, searchable list, status filters, 1-tap status updates, and `Share PDF` / `Download PDF` / `Convert to Invoice (INV-)`.
  2. **New Quote (+ FAB)** — 4-step wizard (`Client`, `Items`, `Photos`, `Sign`) with `QS-1001` auto-numbering, issue date & validity days, Material Cost / Labor Hours × Hourly Rate, optional Markup %, flat or `%` discount, private `Your Profit & Margin` bar (never printed), compressed site photos, and touch-friendly HTML5 Canvas e-signature pad.
  3. **Rate Book** — Searchable, categorized library of saved labor rates and material prices with favorites, full CRUD, and 1-tap **`+ Quote`** insertion.
  4. **Business Profile & Settings** — Company details, Tax/GST/VAT ID, currency presets, defaults, terms & conditions, compressed logo upload (Pro), Plan & Paywall (`Monthly`, `Yearly`, `Lifetime`, `Restore Purchases`), Local Mock Pro toggle, Privacy Policy viewer, JSON backup/restore, and **`Delete All Local Data`**.
- **Branded PDF & Native Share** — `jsPDF` (lazily loaded) generates executive A4 PDFs for `ESTIMATE / QUOTE` and `INVOICE` with a 2-column photo grid, signature + timestamp, Free watermark / Pro logo branding, and `@capacitor/filesystem` + `@capacitor/share` native sharing (with desktop download fallback).
- **Monetization & AdMob** — Centralized `src/services/entitlementService.ts` (Play Billing adapter + local mock) enforces Free limits (`5` quotes, `10` Rate Book items, `1` photo/quote, PDF watermark, locked Invoice conversion & logo). `src/services/adMobService.ts` integrates `@capacitor-community/admob` using Google's official test Ad Unit IDs in `src/config.ts` (strictly disabled for Pro).

## Commands

```bash
npm install
npm run dev      # Local development server
npm run build    # Type-check and build production dist/
npm run lint     # Run oxlint
```

## Wrapping with Capacitor v8 for Android API 36+

1. Build the web bundle:
   ```bash
   npm run build
   ```
2. Add the Android platform (requires Node 22+, JDK 21, and Android Studio with SDK 36):
   ```bash
   npm install @capacitor/android@^8
   npx cap add android
   npx cap sync android
   ```
3. Verify `android/variables.gradle` targets API 36:
   ```gradle
   ext {
       minSdkVersion = 24
       compileSdkVersion = 36
       targetSdkVersion = 36
   }
   ```
4. Minimal permissions & AdMob App ID in `android/app/src/main/AndroidManifest.xml`:
   ```xml
   <!-- Camera is optional; Android Photo Picker handles gallery access on API 33–36 with NO broad storage permissions -->
   <uses-feature android:name="android.hardware.camera" android:required="false" />

   <!-- Replace with your real AdMob App ID before production release -->
   <meta-data
       android:name="com.google.android.gms.ads.APPLICATION_ID"
       android:value="ca-app-pub-3940256099942544~3347511713" />
   ```
5. **Pre-release swap checklist**:
   - Replace test Ad Unit IDs and set `isTesting: false` in [src/config.ts](src/config.ts).
   - Swap `MockPlayBillingAdapter` inside [src/services/entitlementService.ts](src/services/entitlementService.ts) with your Google Play Billing Capacitor plugin.
   - Update `privacyContactEmail` in [src/config.ts](src/config.ts) to your support email.
6. Open in Android Studio to build APK / AAB:
   ```bash
   npx cap open android
   ```

> **Note:** `capacitor.config.ts` uses `appId: "com.vasuar.quotesnap"` and `plugins.SystemBars.insetsHandling = "css"` so Android 15/16 edge-to-edge bars align cleanly with `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.
