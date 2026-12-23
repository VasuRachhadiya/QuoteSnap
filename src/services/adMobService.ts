import { Capacitor } from '@capacitor/core'
import { ADMOB_CONFIG } from '../config.ts'
import { getAdConsentMode, loadConsentRecord } from '../compliance/consentService.ts'

let initialized = false
let bannerShowing = false
let interstitialReady = false

async function loadAdMob() {
  return import('@capacitor-community/admob')
}

/**
 * Checks user consent (DPDP / GDPR / CCPA GPC) before initializing AdMob.
 * Defaults strictly to Non-Personalized Ads (npa: true) when personalized
 * consent is not granted, and blocks ads entirely when consent is denied.
 */
function resolveAdMode(isPro: boolean): 'blocked' | 'npa' | 'personalized' {
  if (isPro) return 'blocked'
  return getAdConsentMode(loadConsentRecord())
}

export async function initializeAdMob(isPro: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  const mode = resolveAdMode(isPro)
  if (mode === 'blocked') {
    await hideBottomBanner()
    return
  }
  if (initialized) return

  try {
    const { AdMob, AdmobConsentStatus } = await loadAdMob()
    await AdMob.initialize({
      initializeForTesting: ADMOB_CONFIG.isTesting,
    })

    // Attempt Google UMP consent form where available on native Android/iOS
    try {
      const consentInfo = await AdMob.requestConsentInfo()
      if (
        consentInfo.isConsentFormAvailable &&
        consentInfo.status === AdmobConsentStatus.REQUIRED &&
        mode === 'personalized'
      ) {
        await AdMob.showConsentForm()
      }
    } catch {
      // Offline / UMP unavailable — continue with explicit local consent mode (NPA safe default)
    }

    initialized = true
    await preloadInterstitial(isPro)
  } catch {
    // Non-fatal: app stays fully functional offline even if AdMob cannot initialize
  }
}

export async function showBottomBanner(isPro: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  const mode = resolveAdMode(isPro)
  if (mode === 'blocked') {
    await hideBottomBanner()
    return
  }
  if (!initialized) {
    await initializeAdMob(isPro)
    if (!initialized) return
  }
  if (bannerShowing) return

  try {
    const { AdMob, BannerAdPosition, BannerAdSize } = await loadAdMob()
    await AdMob.showBanner({
      adId: ADMOB_CONFIG.androidBannerId,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: ADMOB_CONFIG.bannerBottomMarginPx,
      isTesting: ADMOB_CONFIG.isTesting,
      npa: mode !== 'personalized',
    })
    bannerShowing = true
  } catch {
    bannerShowing = false
  }
}

export async function hideBottomBanner(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  if (!bannerShowing && !initialized) return

  try {
    const { AdMob } = await loadAdMob()
    await AdMob.removeBanner()
  } catch {
    // Ignore if no banner is currently mounted
  } finally {
    bannerShowing = false
  }
}

export async function preloadInterstitial(isPro: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  const mode = resolveAdMode(isPro)
  if (mode === 'blocked' || !initialized) return

  try {
    const { AdMob } = await loadAdMob()
    await AdMob.prepareInterstitial({
      adId: ADMOB_CONFIG.androidInterstitialId,
      isTesting: ADMOB_CONFIG.isTesting,
      npa: mode !== 'personalized',
    })
    interstitialReady = true
  } catch {
    interstitialReady = false
  }
}

/**
 * Shows an interstitial ad after PDF export/share on Free tier with consent only.
 * Strictly disabled when Pro is active, consent is denied, or on web browsers.
 */
export async function showInterstitialAfterPdfExport(
  isPro: boolean,
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  const mode = resolveAdMode(isPro)
  if (mode === 'blocked') return
  if (!initialized) {
    await initializeAdMob(isPro)
    if (!initialized) return
  }

  try {
    const { AdMob } = await loadAdMob()
    if (!interstitialReady) {
      await AdMob.prepareInterstitial({
        adId: ADMOB_CONFIG.androidInterstitialId,
        isTesting: ADMOB_CONFIG.isTesting,
        npa: mode !== 'personalized',
      })
    }
    await AdMob.showInterstitial()
  } catch {
    // Never interrupt PDF sharing flow if ad fails to load offline
  } finally {
    interstitialReady = false
    void preloadInterstitial(isPro)
  }
}
