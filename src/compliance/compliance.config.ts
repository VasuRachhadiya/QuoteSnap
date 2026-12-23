/**
 * CENTRAL COMPLIANCE & LEGAL CONFIGURATION (SINGLE SOURCE OF TRUTH)
 * -------------------------------------------------------------------------
 * NOTE: Legal templates generated in src/compliance/ are engineering
 * scaffolds aligned to India DPDP Act 2023 / Rules 2025, EU GDPR/ePrivacy,
 * US CCPA/CPRA, and Google Play policies. Have qualified legal counsel
 * review and finalize all text and TODO_* fields before commercial launch.
 */

export interface OpenSourceLicenseEntry {
  name: string
  version: string
  license: string
  repository: string
}

export interface StorageInventoryEntry {
  key: string
  mechanism: 'IndexedDB' | 'localStorage' | 'Third-Party SDK'
  category: 'Essential' | 'Preferences' | 'Advertising'
  purpose: string
  retention: string
}

function resolvePublicBaseUrl(): string {
  const envUrl = import.meta.env?.VITE_PUBLIC_BASE_URL as string | undefined
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/$/, '')
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin
  }
  return 'http://localhost'
}

export const COMPLIANCE_CONFIG = {
  // Auto-detected app identity
  appName: 'QuoteSnap',
  appId: 'com.vasuar.quotesnap',
  platform: 'Web + Android (Capacitor v8, API 36+)',

  // Unpublished legal details — replace every TODO_* before launch
  legalEntityName: 'TODO_LEGAL_NAME',
  registeredLocation: 'TODO_CITY_STATE_INDIA',
  supportEmail: 'TODO_SUPPORT_EMAIL@example.com',
  grievanceOfficerName: 'TODO_GRIEVANCE_OFFICER_NAME',
  grievanceOfficerEmail: 'TODO_GRIEVANCE_EMAIL@example.com',
  accessibilityEmail: 'TODO_SUPPORT_EMAIL@example.com',

  // Dynamic public URL (reads VITE_PUBLIC_BASE_URL, falls back cleanly in dev)
  get publicBaseUrl(): string {
    return resolvePublicBaseUrl()
  },

  policyVersion: '1.0.0',
  effectiveDate: '2026-12-23',

  // Auto-detected feature flags from Step 1 audit
  features: {
    hasUserAccounts: false,
    hasBackendOrDatabase: false,
    hasAnalyticsOrAds: true, // @capacitor-community/admob
    hasPaymentsOrSubscriptions: true, // Pro plans + PlayBillingAdapter
    hasAiFeatures: false,
    isAndroidOrPlayStore: true, // Capacitor v8 targeting Android API 36+
  },

  // Actual storage keys, databases, and third-party SDKs detected in codebase
  cookiesAndStorage: [
    {
      key: 'quotesnap_db (IndexedDB)',
      mechanism: 'IndexedDB',
      category: 'Essential',
      purpose:
        'Stores quotes, invoices, client contacts, site photos, signatures, rate book items, business profile, and company logo locally on-device.',
      retention: 'Until deleted by user or app uninstall',
    },
    {
      key: 'quotesnap_settings_v1',
      mechanism: 'localStorage',
      category: 'Preferences',
      purpose:
        'Stores UI theme (light/dark), internal profit margin visibility toggle, quote/invoice sequence counters, and local Pro status cache.',
      retention: 'Until deleted by user or app uninstall',
    },
    {
      key: 'quotesnap_entitlement_v1',
      mechanism: 'localStorage',
      category: 'Essential',
      purpose:
        'Caches Free vs. Pro entitlement plan state offline between store checks.',
      retention: 'Until deleted by user or app uninstall',
    },
    {
      key: 'quotesnap_consent_v1',
      mechanism: 'localStorage',
      category: 'Essential',
      purpose:
        'Records your privacy consent choices, policy version, timestamp, and Global Privacy Control detection.',
      retention: 'Until withdrawn, reset, or app uninstall',
    },
    {
      key: 'quotesnap_grievance_tickets_v1',
      mechanism: 'localStorage',
      category: 'Essential',
      purpose:
        'Stores local grievance reference receipts created inside the offline Grievance form.',
      retention: 'Until deleted by user or app uninstall',
    },
    {
      key: 'Google AdMob SDK (Android Free Tier)',
      mechanism: 'Third-Party SDK',
      category: 'Advertising',
      purpose:
        'Displays banner and post-export interstitial ads on the Free tier only. Disabled completely for Pro users. Uses Non-Personalized Ads (NPA) when personalized ad consent is denied or GPC is active.',
      retention: 'Controlled by Google Privacy Policy',
    },
  ] as readonly StorageInventoryEntry[],

  // Actual first-party cookies set by QuoteSnap
  firstPartyCookiesCount: 0,

  // Actual Android permissions used
  androidPermissions: [
    {
      name: 'Camera (Optional Feature)',
      required: false,
      purpose:
        'Captures site photos directly inside the Quote Builder only when you tap "Take Photo".',
    },
    {
      name: 'System Photo Picker (Gallery)',
      required: false,
      purpose:
        'Selects existing photos or business logos without broad storage permissions on Android API 33–36.',
    },
    {
      name: 'Internet & Advertising ID (AdMob Free Tier)',
      required: false,
      purpose:
        'Added automatically by Google AdMob SDK on Free-tier Android builds to serve banner/interstitial ads. Not used for Pro accounts.',
    },
  ] as const,

  // Exact installed dependencies & SPDX licenses from package.json / node_modules
  openSourceLicenses: [
    { name: '@capacitor-community/admob', version: '8.5.1', license: 'MIT', repository: 'https://github.com/capacitor-community/admob' },
    { name: '@capacitor/cli', version: '8.7.2', license: 'MIT', repository: 'https://github.com/ionic-team/capacitor' },
    { name: '@capacitor/core', version: '8.7.2', license: 'MIT', repository: 'https://github.com/ionic-team/capacitor' },
    { name: '@capacitor/filesystem', version: '8.1.7', license: 'MIT', repository: 'https://github.com/ionic-team/capacitor-filesystem' },
    { name: '@capacitor/share', version: '8.0.4', license: 'MIT', repository: 'https://github.com/ionic-team/capacitor-plugins' },
    { name: '@tailwindcss/vite', version: '4.3.5', license: 'MIT', repository: 'https://github.com/tailwindlabs/tailwindcss' },
    { name: '@types/node', version: '26.6.12', license: 'MIT', repository: 'https://github.com/DefinitelyTyped/DefinitelyTyped' },
    { name: '@types/react', version: '19.3.4', license: 'MIT', repository: 'https://github.com/DefinitelyTyped/DefinitelyTyped' },
    { name: '@types/react-dom', version: '19.3.0', license: 'MIT', repository: 'https://github.com/DefinitelyTyped/DefinitelyTyped' },
    { name: '@vitejs/plugin-react', version: '6.4.0', license: 'MIT', repository: 'https://github.com/vitejs/vite-plugin-react' },
    { name: 'jspdf', version: '4.2.1', license: 'MIT', repository: 'https://github.com/parallax/jsPDF' },
    { name: 'lucide-react', version: '1.96.0', license: 'ISC', repository: 'https://github.com/lucide-icons/lucide' },
    { name: 'oxlint', version: '1.99.0', license: 'MIT', repository: 'https://github.com/oxc-project/oxc' },
    { name: 'react', version: '19.3.1', license: 'MIT', repository: 'https://github.com/react/react' },
    { name: 'react-dom', version: '19.3.1', license: 'MIT', repository: 'https://github.com/react/react' },
    { name: 'tailwindcss', version: '4.3.5', license: 'MIT', repository: 'https://github.com/tailwindlabs/tailwindcss' },
    { name: 'typescript', version: '7.1.2', license: 'Apache-2.0', repository: 'https://github.com/microsoft/TypeScript' },
    { name: 'vite', version: '8.4.5', license: 'MIT', repository: 'https://github.com/vitejs/vite' },
  ] as readonly OpenSourceLicenseEntry[],

  // Google Play Subscription Management URL
  playSubscriptionsUrl:
    'https://play.google.com/store/account/subscriptions?package=com.vasuar.quotesnap',
} as const

export type LegalRoutePath =
  | '/privacy-policy'
  | '/terms'
  | '/cookies'
  | '/grievance'
  | '/accessibility'
  | '/licenses'

export const LEGAL_ROUTES: readonly { path: LegalRoutePath; label: string }[] = [
  { path: '/privacy-policy', label: 'Privacy Policy' },
  { path: '/terms', label: 'Terms of Service' },
  { path: '/cookies', label: 'Cookies & Storage' },
  { path: '/grievance', label: 'Grievance Redressal' },
  { path: '/accessibility', label: 'Accessibility' },
  { path: '/licenses', label: 'Open-Source Licenses' },
]
