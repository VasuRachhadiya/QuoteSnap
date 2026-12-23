import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import {
  LEGAL_ROUTES,
  type LegalRoutePath,
} from './compliance/compliance.config.ts'
import { ConsentNotice } from './compliance/ConsentNotice.tsx'
import { getAdConsentMode } from './compliance/consentService.ts'
import { LegalPageView } from './compliance/LegalPages.tsx'
import { AdBannerSlot } from './components/AdBannerSlot.tsx'
import { BottomNav } from './components/BottomNav.tsx'
import { PaywallModal } from './components/PaywallModal.tsx'
import { Toast } from './components/Toast.tsx'
import { DashboardScreen } from './screens/DashboardScreen.tsx'
import { ProfileScreen } from './screens/ProfileScreen.tsx'
import { QuoteBuilderScreen } from './screens/QuoteBuilderScreen.tsx'
import { RateBookScreen } from './screens/RateBookScreen.tsx'
import { AppProvider, useApp } from './state/AppContext.tsx'

function readLegalRouteFromLocation(): LegalRoutePath | null {
  if (typeof window === 'undefined') return null
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/'
  const hashPath = window.location.hash.replace(/^#/, '').replace(/\/+$/, '')
  const candidate = (hashPath || pathname) as LegalRoutePath
  return LEGAL_ROUTES.some((r) => r.path === candidate) ? candidate : null
}

function AppShell() {
  const {
    ready,
    loadError,
    activeTab,
    setActiveTab,
    hasActiveDraft,
    openNewQuote,
    consent,
    entitlement,
    paywallOpen,
    paywallReason,
    openPaywall,
    closePaywall,
    purchaseProPlan,
    restoreProPurchases,
    setMockProEnabled,
    toast,
    dismissToast,
  } = useApp()

  const [legalRoute, setLegalRoute] = useState<LegalRoutePath | null>(() =>
    readLegalRouteFromLocation(),
  )
  const [consentSettingsOpen, setConsentSettingsOpen] = useState(false)

  useEffect(() => {
    const sync = () => setLegalRoute(readLegalRouteFromLocation())
    window.addEventListener('popstate', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [])

  const navigateToLegal = useCallback((path: LegalRoutePath) => {
    try {
      window.history.pushState({}, '', path)
    } catch {
      window.location.hash = `#${path}`
    }
    setLegalRoute(path)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [])

  const closeLegalRoute = useCallback(() => {
    try {
      window.history.pushState({}, '', '/')
    } catch {
      window.location.hash = ''
    }
    setLegalRoute(null)
  }, [])

  // Expose lightweight global callbacks for Profile footer links without extra Context churn
  useEffect(() => {
    const w = window as Window & {
      __qsOpenLegal?: (p: LegalRoutePath) => void
      __qsOpenConsent?: () => void
    }
    w.__qsOpenLegal = navigateToLegal
    w.__qsOpenConsent = () => setConsentSettingsOpen(true)
    return () => {
      delete w.__qsOpenLegal
      delete w.__qsOpenConsent
    }
  }, [navigateToLegal])

  // Legal routes are ALWAYS accessible without login or consent-modal obstruction
  if (legalRoute) {
    return (
      <>
        <LegalPageView
          path={legalRoute}
          onBack={closeLegalRoute}
          onNavigate={navigateToLegal}
          onOpenConsentSettings={() => setConsentSettingsOpen(true)}
        />
        <ConsentNotice
          record={consent}
          settingsOpen={consentSettingsOpen}
          onCloseSettings={() => setConsentSettingsOpen(false)}
          onNavigateLegal={navigateToLegal}
        />
      </>
    )
  }

  if (!ready) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col items-center justify-center bg-slate-900 px-6 text-white">
        <Loader2 className="h-10 w-10 animate-spin text-emerald-400" />
        <p className="mt-4 text-base font-extrabold tracking-tight">QuoteSnap</p>
        <p className="mt-1 text-xs text-slate-400">
          Opening offline IndexedDB workspace…
        </p>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col items-center justify-center bg-slate-100 px-6 text-center dark:bg-slate-950">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-red-700">
          <AlertTriangle className="h-8 w-8" />
        </div>
        <h1 className="mt-4 text-lg font-black text-slate-900 dark:text-white">
          Offline Storage Error
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          {loadError}
        </p>
      </div>
    )
  }

  const handleTapNewQuoteFab = () => {
    if (hasActiveDraft) {
      setActiveTab('builder')
    } else {
      openNewQuote()
    }
  }

  const adAllowed = getAdConsentMode(consent) !== 'blocked'
  const showBannerSlot =
    !entitlement.isPro &&
    adAllowed &&
    (activeTab === 'dashboard' || activeTab === 'ratebook')

  return (
    <div className="mx-auto min-h-screen w-full max-w-lg bg-slate-100 shadow-2xl shadow-slate-950/15 dark:bg-slate-950">
      <main>
        <div className={activeTab === 'dashboard' ? 'block' : 'hidden'}>
          <DashboardScreen />
        </div>
        <div className={activeTab === 'builder' ? 'block' : 'hidden'}>
          <QuoteBuilderScreen />
        </div>
        <div className={activeTab === 'ratebook' ? 'block' : 'hidden'}>
          <RateBookScreen />
        </div>
        <div className={activeTab === 'profile' ? 'block' : 'hidden'}>
          <ProfileScreen />
        </div>
      </main>

      <Toast toast={toast} onDismiss={dismissToast} />

      <AdBannerSlot
        visible={showBannerSlot}
        onRemoveAds={() => openPaywall('Go Ad-Free with QuoteSnap Pro')}
      />

      <BottomNav
        activeTab={activeTab}
        hasActiveDraft={hasActiveDraft}
        onSelectTab={setActiveTab}
        onTapNewQuoteFab={handleTapNewQuoteFab}
      />

      <PaywallModal
        open={paywallOpen}
        reason={paywallReason}
        entitlement={entitlement}
        onPurchase={purchaseProPlan}
        onRestore={restoreProPurchases}
        onDisableMockPro={() => setMockProEnabled(false)}
        onClose={closePaywall}
      />

      <ConsentNotice
        record={consent}
        settingsOpen={consentSettingsOpen}
        onCloseSettings={() => setConsentSettingsOpen(false)}
        onNavigateLegal={navigateToLegal}
      />
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  )
}
