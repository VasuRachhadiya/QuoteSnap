# Google Play Console — Data Safety & App Content Guide

Prepared strictly from the auto-discovery audit of **QuoteSnap** (`com.vasuar.quotesnap`, Capacitor v8, Android API 36+).

---

## 1. Detected Feature Profile

- **User Accounts / Login:** `No` (`hasUserAccounts = false`)
- **Developer Backend / Cloud Database:** `No` (`hasBackendOrDatabase = false` — all user quotes/photos/signatures remain in on-device IndexedDB)
- **Contains Ads:** `Yes` (`@capacitor-community/admob`, Free tier only, gated behind consent / NPA fallback)
- **In-App Purchases / Subscriptions:** `Yes` (Monthly, Yearly, Lifetime via Google Play Billing adapter)
- **AI Features:** `No`

---

## 2. Play Console URLs to Submit

| Field | Value |
| --- | --- |
| **Privacy Policy URL** | `https://<YOUR_DOMAIN>/privacy-policy` |
| **Account Deletion URL** | Not required (no user accounts created). Users delete all local data in-app via `Profile → Delete All Local Data` or uninstall. |
| **Support Email** | Replace `TODO_SUPPORT_EMAIL@example.com` in Play Console & `compliance.config.ts` |

---

## 3. Data Safety Form Answers

Because **QuoteSnap itself collects ZERO data on developer servers**, every app-created business item (`quotes`, `photos`, `rateBook`, `profile`, `signatures`, `logo`) stays strictly on-device. Only **Google AdMob SDK** (on Free tier Android builds) may collect/share technical identifiers:

| Data Type | Collected? | Shared? | Ephemeral? | Required or Optional? | Purpose |
| --- | --- | --- | --- | --- | --- |
| **Device or other IDs (Advertising ID)** | Yes *(via Google AdMob on Free tier)* | Yes *(Google AdMob)* | No | Optional *(consent-gated; off for Pro)* | Advertising or marketing, Fraud prevention |
| **App interactions / Diagnostics (AdMob SDK)** | Yes *(via Google AdMob on Free tier)* | Yes *(Google AdMob)* | No | Optional *(consent-gated; off for Pro)* | Advertising, Analytics (ad performance) |
| **Approximate location (IP-derived by AdMob)** | Yes *(via Google AdMob on Free tier)* | Yes *(Google AdMob)* | No | Optional *(consent-gated; off for Pro)* | Advertising, Fraud prevention |
| **Purchase history** | Handled by Google Play Billing | No | N/A | Optional | App functionality (Pro unlock) |
| **Client Name / Phone / Email / Photos / Signatures** | **No** *(local on-device only)* | **No** | N/A | N/A | Stored strictly in IndexedDB on user's device |

- **Data encrypted in transit:** `Yes` (HTTPS for AdMob / Play Billing SDKs; `androidScheme: 'https'`).
- **Can users request data deletion?** `Yes` — instant in-app **`Delete All Local Data`** wipes IndexedDB + localStorage; AdMob advertising ID resettable via Android system settings.
- **Independent security review:** `No` (update if completed later).

---

## 4. App Content Declarations

- **Ads:** Select **"Yes, my app contains ads"** (Free tier includes AdMob banners & post-export interstitials; Pro disables ads).
- **Target Audience & Content:** Select **18 and over** (commercial contractor utility; no children targeted).
- **Financial Features / News / COVID / Health:** None apply.
- **Data Access / Login Credentials:** Select **"All functionality is available without special access"**.

---

## 5. Android Manifest Permissions (API 36+)

Keep `android/app/src/main/AndroidManifest.xml` minimal:

```xml
<!-- Optional camera feature for site photos; no forced hardware requirement -->
<uses-feature android:name="android.hardware.camera" android:required="false" />

<!-- Replace with live AdMob App ID before release -->
<meta-data
    android:name="com.google.android.gms.ads.APPLICATION_ID"
    android:value="ca-app-pub-3940256099942544~3347511713" />
```

- **Do NOT declare** `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, or `READ_MEDIA_IMAGES` — the Android System Photo Picker (`<input type="file" accept="image/*">`) covers gallery & logo selection on API 33–36 with zero broad storage permissions.
- Verify `AD_ID` permission declaration in Play Console matches Google AdMob's manifest merge on Free-tier builds.
