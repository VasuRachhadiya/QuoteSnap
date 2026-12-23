/**
 * Centralized production configuration for QuoteSnap.
 * Swap test AdMob IDs and Play Billing SKUs before publishing to Google Play.
 */

export const APP_CONFIG = {
  appId: 'com.vasuar.quotesnap',
  appName: 'QuoteSnap',
  privacyContactEmail: 'privacy@vasuar.com',
  privacyLastUpdated: 'December 23, 2026',
} as const

export const FREE_TIER_LIMITS = {
  MAX_QUOTES: 5,
  MAX_RATE_BOOK_ITEMS: 10,
  MAX_PHOTOS_PER_QUOTE: 1,
} as const

export const PRO_PRODUCTS = {
  monthly: {
    id: 'quotesnap_pro_monthly',
    label: 'Monthly',
    priceDisplay: '$4.99',
    cadence: '/month',
    sublabel: 'Flexible, cancel anytime',
  },
  yearly: {
    id: 'quotesnap_pro_yearly',
    label: 'Yearly',
    priceDisplay: '$39.99',
    cadence: '/year',
    sublabel: 'Save 33% • $3.33/mo',
    badge: 'Best Value',
  },
  lifetime: {
    id: 'quotesnap_pro_lifetime',
    label: 'Lifetime Unlock',
    priceDisplay: '$79.99',
    cadence: 'one-time',
    sublabel: 'Pay once, own Pro forever',
  },
} as const

export type ProPlanId = keyof typeof PRO_PRODUCTS

/**
 * GOOGLE OFFICIAL ADMOB TEST AD UNIT IDs
 * -------------------------------------------------------------------------
 * TODO: Replace all test IDs below with your real AdMob IDs before release.
 * AndroidManifest.xml test App ID: ca-app-pub-3940256099942544~3347511713
 * Docs: https://developers.google.com/admob/android/test-ads
 */
export const ADMOB_CONFIG = {
  /** Set to false only after swapping in live Ad Unit IDs for release builds */
  isTesting: true,
  /** Replace with your real Android Banner Ad Unit ID before release */
  androidBannerId: 'ca-app-pub-3940256099942544/6300978111',
  /** Replace with your real Android Interstitial Ad Unit ID before release */
  androidInterstitialId: 'ca-app-pub-3940256099942544/1033173712',
  /** Replace with your real Android AdMob App ID in AndroidManifest.xml */
  androidAppId: 'ca-app-pub-3940256099942544~3347511713',
  /** Bottom margin (dp/px) so the banner sits cleanly above the bottom tab bar */
  bannerBottomMarginPx: 74,
} as const
