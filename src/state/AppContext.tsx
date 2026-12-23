import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  clearConsentStorage,
  getAdConsentMode,
  loadConsentRecord,
  subscribeConsent,
  type ConsentRecord,
} from '../compliance/consentService.ts'
import { FREE_TIER_LIMITS, type ProPlanId } from '../config.ts'
import { idbPutMany } from '../db/indexedDb.ts'
import {
  clearAllWorkspaceData,
  deleteQuote as repoDeleteQuote,
  deleteRateBookItem as repoDeleteRateBookItem,
  exportFullBackup,
  importFullBackup,
  listPhotosForQuote,
  listQuotes,
  listRateBookItems,
  loadBusinessProfile,
  saveBusinessProfile as repoSaveBusinessProfile,
  saveQuote as repoSaveQuote,
  saveRateBookItem as repoSaveRateBookItem,
  saveRateBookItems as repoSaveRateBookItems,
} from '../db/repositories.ts'
import { createSeedQuotes, createSeedRateBook } from '../db/seedData.ts'
import {
  consumeInvoiceNumber,
  consumeQuoteNumber,
  INITIAL_INVOICE_SEQUENCE,
  INITIAL_QUOTE_SEQUENCE,
  loadSettings,
  previewNextQuoteNumber,
  saveSettings,
} from '../db/settingsStorage.ts'
import {
  hideBottomBanner,
  initializeAdMob,
  showBottomBanner,
} from '../services/adMobService.ts'
import {
  entitlementService,
  type EntitlementState,
} from '../services/entitlementService.ts'
import type {
  AppSettings,
  BackupPayload,
  BusinessProfile,
  LineItem,
  LogoAsset,
  PhotoAttachment,
  Quote,
  QuoteStatus,
  RateBookItem,
  TabId,
} from '../types/models.ts'
import { DEFAULT_BUSINESS_PROFILE } from '../types/models.ts'
import {
  calculateClientPrice,
  calculateQuoteTotals,
  computeValidUntilIso,
  formatDateInput,
  generateId,
  todayDateInput,
} from '../utils/format.ts'

export interface ToastMessage {
  id: string
  message: string
  tone: 'success' | 'info' | 'error'
  actionLabel?: string
  onAction?: () => void
}

export interface BuilderDraftSeed {
  mode: 'new' | 'edit'
  quoteId?: string
  initialItems?: LineItem[]
  key: number
}

interface AppContextValue {
  ready: boolean
  loadError: string | null
  activeTab: TabId
  setActiveTab: (tab: TabId) => void

  quotes: Quote[]
  rateBook: RateBookItem[]
  profile: BusinessProfile
  logoAsset: LogoAsset | null
  settings: AppSettings
  consent: ConsentRecord
  entitlement: EntitlementState
  paywallOpen: boolean
  paywallReason: string | undefined
  openPaywall: (reason?: string) => void
  closePaywall: () => void
  purchaseProPlan: (plan: ProPlanId) => Promise<void>
  restoreProPurchases: () => Promise<void>
  setMockProEnabled: (enabled: boolean, plan?: ProPlanId) => void

  builderSeed: BuilderDraftSeed
  pendingRateItems: RateBookItem[]
  consumePendingRateItems: () => RateBookItem[]
  openNewQuote: (initialRateItem?: RateBookItem) => void
  openEditQuote: (quoteId: string) => void
  quickAddRateItemToQuote: (item: RateBookItem) => void
  hasActiveDraft: boolean
  setHasActiveDraft: (active: boolean) => void
  builderDraftLabel: string
  setBuilderDraftLabel: (label: string) => void

  nextQuoteNumberPreview: string
  allocateQuoteNumber: () => string
  saveQuote: (
    quote: Quote,
    photosToSave?: PhotoAttachment[],
    removedPhotoIds?: string[],
  ) => Promise<Quote>
  updateQuoteStatus: (quoteId: string, status: QuoteStatus) => Promise<void>
  convertQuoteToInvoice: (quoteId: string) => Promise<Quote | null>
  duplicateQuote: (quoteId: string) => Promise<Quote | null>
  deleteQuote: (quoteId: string) => Promise<void>

  saveRateBookItem: (item: RateBookItem) => Promise<RateBookItem>
  deleteRateBookItem: (id: string) => Promise<void>
  addLineItemToRateBook: (item: LineItem, category?: string) => Promise<RateBookItem>

  saveProfile: (
    nextProfile: BusinessProfile,
    logo?: LogoAsset | null,
  ) => Promise<void>
  updateSettings: (patch: Partial<AppSettings>) => void

  exportBackup: () => Promise<BackupPayload>
  importBackup: (payload: unknown) => Promise<{
    quotesCount: number
    rateBookCount: number
    photosCount: number
  }>
  clearAllData: () => Promise<void>

  toast: ToastMessage | null
  showToast: (
    message: string,
    tone?: ToastMessage['tone'],
    action?: { label: string; onAction: () => void },
  ) => void
  dismissToast: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function rateItemToLineItem(item: RateBookItem): LineItem {
  return {
    id: generateId('li'),
    type: item.type,
    name: item.name,
    description: item.notes,
    unit: item.type === 'labor' ? item.unit || 'hr' : item.unit || 'ea',
    qty: item.defaultQty > 0 ? item.defaultQty : 1,
    unitCost: item.unitCost,
    markupPercent: item.markupPercent,
    clientPrice: calculateClientPrice(item.unitCost, item.markupPercent),
    rateBookItemId: item.id,
  }
}

/** Backfill any quotes saved before issueDate / validityDays / discountType existed */
function normalizeLegacyQuote(q: Quote): Quote {
  const issueDate = q.issueDate
    ? formatDateInput(q.issueDate)
    : formatDateInput(q.createdAt)
  const validityDays =
    typeof q.validityDays === 'number' && Number.isFinite(q.validityDays)
      ? q.validityDays
      : 30
  const discountType = q.discountType === 'percent' ? 'percent' : 'flat'
  const discountValue =
    typeof q.discountValue === 'number' && Number.isFinite(q.discountValue)
      ? q.discountValue
      : q.discountAmount || 0
  return {
    ...q,
    documentMode:
      q.documentMode ?? (q.quoteNumber?.startsWith('INV-') ? 'invoice' : 'quote'),
    issueDate,
    validityDays,
    discountType,
    discountValue,
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<TabId>('dashboard')

  const [quotes, setQuotes] = useState<Quote[]>([])
  const [rateBook, setRateBook] = useState<RateBookItem[]>([])
  const [profile, setProfile] = useState<BusinessProfile>({
    ...DEFAULT_BUSINESS_PROFILE,
  })
  const [logoAsset, setLogoAsset] = useState<LogoAsset | null>(null)
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  const settingsRef = useRef<AppSettings>(settings)
  const [consent, setConsent] = useState<ConsentRecord>(() => loadConsentRecord())
  const [entitlement, setEntitlement] = useState<EntitlementState>(() =>
    entitlementService.getState(),
  )

  useEffect(() => {
    return subscribeConsent((next) => {
      setConsent(next)
      if (getAdConsentMode(next) === 'blocked') {
        void hideBottomBanner()
      }
    })
  }, [])
  const [paywallState, setPaywallState] = useState<{
    open: boolean
    reason?: string
  }>({ open: false })

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  const [builderSeed, setBuilderSeed] = useState<BuilderDraftSeed>({
    mode: 'new',
    key: 1,
  })
  const [pendingRateItems, setPendingRateItems] = useState<RateBookItem[]>([])
  const [hasActiveDraft, setHasActiveDraft] = useState(false)
  const [builderDraftLabel, setBuilderDraftLabel] = useState('')
  const [toast, setToast] = useState<ToastMessage | null>(null)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', settings.theme === 'dark')
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        settings.theme === 'dark' ? '#09101f' : '#0f172a',
      )
    }
  }, [settings.theme])

  const dismissToast = useCallback(() => setToast(null), [])

  const showToast = useCallback(
    (
      message: string,
      tone: ToastMessage['tone'] = 'success',
      action?: { label: string; onAction: () => void },
    ) => {
      const id = generateId('toast')
      setToast({
        id,
        message,
        tone,
        actionLabel: action?.label,
        onAction: action?.onAction,
      })
    },
    [],
  )

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => {
      setToast((curr) => (curr?.id === toast.id ? null : curr))
    }, toast.actionLabel ? 4200 : 2800)
    return () => window.clearTimeout(timer)
  }, [toast])

  const openPaywall = useCallback((reason?: string) => {
    setPaywallState({ open: true, reason })
  }, [])

  const closePaywall = useCallback(() => {
    setPaywallState({ open: false, reason: undefined })
  }, [])

  const applyEntitlement = useCallback((nextEnt: EntitlementState) => {
    setEntitlement(nextEnt)
    const nextSettings = saveSettings({
      ...settingsRef.current,
      isPro: nextEnt.isPro,
    })
    settingsRef.current = nextSettings
    setSettings(nextSettings)
    if (nextEnt.isPro) {
      void hideBottomBanner()
    }
  }, [])

  const purchaseProPlan = useCallback(
    async (plan: ProPlanId) => {
      const result = await entitlementService.purchase(plan)
      applyEntitlement(result.state)
      showToast(result.message, result.success ? 'success' : 'error')
    },
    [applyEntitlement, showToast],
  )

  const restoreProPurchases = useCallback(async () => {
    const result = await entitlementService.restore()
    applyEntitlement(result.state)
    showToast(result.message, result.success ? 'success' : 'info')
  }, [applyEntitlement, showToast])

  const setMockProEnabled = useCallback(
    (enabled: boolean, plan: ProPlanId = 'yearly') => {
      const next = entitlementService.setMockProStatus(enabled, plan)
      applyEntitlement(next)
      showToast(
        enabled
          ? `Pro enabled (${plan}) — ads, watermark & limits removed`
          : 'Switched to Free Tier — limits & watermark active',
        'info',
      )
    },
    [applyEntitlement, showToast],
  )

  const hydrateFromDb = useCallback(async () => {
    try {
      const loadedSettings = loadSettings()
      const syncedEntitlement = await entitlementService.syncWithStore()
      const reconciledSettings =
        loadedSettings.isPro === syncedEntitlement.isPro
          ? loadedSettings
          : saveSettings({ ...loadedSettings, isPro: syncedEntitlement.isPro })
      const [existingQuotes, existingRates, profileBundle] = await Promise.all([
        listQuotes(),
        listRateBookItems(),
        loadBusinessProfile(),
      ])

      let finalQuotes = existingQuotes.map(normalizeLegacyQuote)
      let finalRates = existingRates
      let finalProfile = profileBundle.profile
      let finalSettings = reconciledSettings

      if (
        !reconciledSettings.hasSeededSampleData &&
        existingQuotes.length === 0 &&
        existingRates.length === 0
      ) {
        const seedRates = createSeedRateBook()
        const seedQuotes = createSeedQuotes(profileBundle.profile.defaultTaxPercent)
        await Promise.all([
          repoSaveRateBookItems(seedRates),
          idbPutMany('quotes', seedQuotes),
          repoSaveBusinessProfile(profileBundle.profile),
        ])
        finalRates = await listRateBookItems()
        finalQuotes = (await listQuotes()).map(normalizeLegacyQuote)
        finalProfile = profileBundle.profile
        finalSettings = saveSettings({
          ...reconciledSettings,
          hasSeededSampleData: true,
          quoteSequence: INITIAL_QUOTE_SEQUENCE + seedQuotes.length,
          invoiceSequence: INITIAL_INVOICE_SEQUENCE + 1,
        })
      }

      setQuotes(finalQuotes)
      setRateBook(finalRates)
      setProfile(finalProfile)
      setLogoAsset(profileBundle.logoAsset)
      setEntitlement(syncedEntitlement)
      settingsRef.current = finalSettings
      setSettings(finalSettings)
      setLoadError(null)
      void initializeAdMob(syncedEntitlement.isPro)
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Could not load offline database.',
      )
    } finally {
      setReady(true)
    }
  }, [])

  // Show bottom AdMob banner strictly on Dashboard & Rate Book when Free tier + consent granted
  useEffect(() => {
    if (!ready) return
    const showOnTab = activeTab === 'dashboard' || activeTab === 'ratebook'
    const adMode = getAdConsentMode(consent)
    if (showOnTab && !entitlement.isPro && adMode !== 'blocked') {
      void showBottomBanner(false)
    } else {
      void hideBottomBanner()
    }
  }, [activeTab, consent, entitlement.isPro, ready])

  useEffect(() => {
    void hydrateFromDb()
  }, [hydrateFromDb])

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    const next = saveSettings({ ...settingsRef.current, ...patch })
    settingsRef.current = next
    setSettings(next)
  }, [])

  const allocateQuoteNumber = useCallback((): string => {
    const result = consumeQuoteNumber(profile.quotePrefix, settingsRef.current)
    settingsRef.current = result.nextSettings
    setSettings(result.nextSettings)
    return result.quoteNumber
  }, [profile.quotePrefix])

  const nextQuoteNumberPreview = useMemo(
    () => previewNextQuoteNumber(profile.quotePrefix, settings),
    [profile.quotePrefix, settings],
  )

  const openNewQuote = useCallback(
    (initialRateItem?: RateBookItem) => {
      if (!entitlementService.canCreateQuote(quotes.length)) {
        openPaywall(
          `Free plan limit reached (${FREE_TIER_LIMITS.MAX_QUOTES} saved quotes)`,
        )
        return
      }
      setBuilderSeed((prev) => ({
        mode: 'new',
        initialItems: initialRateItem ? [rateItemToLineItem(initialRateItem)] : undefined,
        key: prev.key + 1,
      }))
      setPendingRateItems([])
      setActiveTab('builder')
    },
    [openPaywall, quotes.length],
  )

  const openEditQuote = useCallback((quoteId: string) => {
    setBuilderSeed((prev) => ({
      mode: 'edit',
      quoteId,
      key: prev.key + 1,
    }))
    setPendingRateItems([])
    setActiveTab('builder')
  }, [])

  const consumePendingRateItems = useCallback(() => {
    const snapshot = [...pendingRateItems]
    setPendingRateItems([])
    return snapshot
  }, [pendingRateItems])

  const quickAddRateItemToQuote = useCallback(
    (item: RateBookItem) => {
      if (hasActiveDraft) {
        setPendingRateItems((prev) => [...prev, item])
        showToast(
          `Added "${item.name}" to ${builderDraftLabel || 'current draft'}`,
          'success',
          {
            label: 'Open Quote',
            onAction: () => setActiveTab('builder'),
          },
        )
      } else {
        if (!entitlementService.canCreateQuote(quotes.length)) {
          openPaywall(
            `Free plan limit reached (${FREE_TIER_LIMITS.MAX_QUOTES} saved quotes)`,
          )
          return
        }
        setBuilderSeed((prev) => ({
          mode: 'new',
          initialItems: [rateItemToLineItem(item)],
          key: prev.key + 1,
        }))
        setHasActiveDraft(true)
        setBuilderDraftLabel(
          previewNextQuoteNumber(profile.quotePrefix, settingsRef.current),
        )
        showToast(`Started new quote with "${item.name}"`, 'success', {
          label: 'View',
          onAction: () => setActiveTab('builder'),
        })
      }
    },
    [builderDraftLabel, hasActiveDraft, openPaywall, profile.quotePrefix, quotes.length, showToast],
  )

  const saveQuote = useCallback(
    async (
      quote: Quote,
      photosToSave?: PhotoAttachment[],
      removedPhotoIds?: string[],
    ) => {
      const totals = calculateQuoteTotals(
        quote.lineItems,
        quote.taxPercent,
        quote.discountValue,
        quote.discountType,
      )
      const normalized: Quote = {
        ...quote,
        issueDate: quote.issueDate || todayDateInput(),
        validityDays: quote.validityDays >= 0 ? quote.validityDays : 30,
        validUntil: computeValidUntilIso(
          quote.issueDate || todayDateInput(),
          quote.validityDays >= 0 ? quote.validityDays : 30,
        ),
        discountType: totals.discountType,
        discountValue: totals.discountValue,
        discountAmount: totals.discountAmount,
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        total: totals.total,
        totalCost: totals.totalCost,
        estimatedProfit: totals.estimatedProfit,
      }
      const saved = await repoSaveQuote(normalized, photosToSave, removedPhotoIds)
      setQuotes((prev) => {
        const filtered = prev.filter((q) => q.id !== saved.id)
        return [saved, ...filtered].sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        )
      })
      return saved
    },
    [],
  )

  const updateQuoteStatus = useCallback(
    async (quoteId: string, status: QuoteStatus) => {
      const target = quotes.find((q) => q.id === quoteId)
      if (!target) return
      const updated = await repoSaveQuote({ ...target, status })
      setQuotes((prev) =>
        prev
          .map((q) => (q.id === updated.id ? updated : q))
          .sort(
            (a, b) =>
              new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
          ),
      )
      showToast(`${target.quoteNumber} marked ${status}`, 'success')
    },
    [quotes, showToast],
  )

  const convertQuoteToInvoice = useCallback(
    async (quoteId: string): Promise<Quote | null> => {
      if (!entitlementService.canConvertToInvoice()) {
        openPaywall('Convert Approved Quotes to Invoices')
        return null
      }
      const source = quotes.find((q) => q.id === quoteId)
      if (!source) return null
      if (source.documentMode === 'invoice') return source

      const { invoiceNumber, nextSettings } = consumeInvoiceNumber(settingsRef.current)
      settingsRef.current = nextSettings
      setSettings(nextSettings)

      const now = new Date().toISOString()
      const issueDate = todayDateInput()
      const validityDays = 14 // Standard Net-14 invoice due window
      const newId = generateId('inv')

      // Clone attached site photos so the invoice stays self-contained in IndexedDB
      const sourcePhotos = await listPhotosForQuote(source.id)
      const clonedPhotos: PhotoAttachment[] = sourcePhotos.map((p) => ({
        ...p,
        id: generateId('ph'),
        quoteId: newId,
      }))

      const invoice: Quote = {
        ...source,
        id: newId,
        quoteNumber: invoiceNumber,
        documentMode: 'invoice',
        sourceQuoteNumber: source.quoteNumber,
        convertedAt: now,
        status: 'Invoiced',
        lineItems: source.lineItems.map((item) => ({ ...item, id: generateId('li') })),
        photoIds: clonedPhotos.map((p) => p.id),
        issueDate,
        validityDays,
        validUntil: computeValidUntilIso(issueDate, validityDays),
        createdAt: now,
        updatedAt: now,
      }

      const saved = await repoSaveQuote(invoice, clonedPhotos)
      setQuotes((prev) => [saved, ...prev])
      showToast(`Converted ${source.quoteNumber} → ${saved.quoteNumber}`, 'success')
      return saved
    },
    [openPaywall, quotes, showToast],
  )

  const duplicateQuote = useCallback(
    async (quoteId: string): Promise<Quote | null> => {
      if (!entitlementService.canCreateQuote(quotes.length)) {
        openPaywall(
          `Free plan limit reached (${FREE_TIER_LIMITS.MAX_QUOTES} saved quotes)`,
        )
        return null
      }
      const source = quotes.find((q) => q.id === quoteId)
      if (!source) return null
      const { quoteNumber, nextSettings } = consumeQuoteNumber(
        profile.quotePrefix,
        settingsRef.current,
      )
      settingsRef.current = nextSettings
      setSettings(nextSettings)

      const now = new Date().toISOString()
      const issueDate = todayDateInput()
      const validityDays = profile.defaultValidityDays || 30
      const clone: Quote = {
        ...source,
        id: generateId('q'),
        quoteNumber,
        documentMode: 'quote',
        sourceQuoteNumber: undefined,
        convertedAt: undefined,
        status: 'Draft',
        title: `${source.title} (Copy)`,
        lineItems: source.lineItems.map((item) => ({ ...item, id: generateId('li') })),
        photoIds: [],
        signature: undefined,
        issueDate,
        validityDays,
        validUntil: computeValidUntilIso(issueDate, validityDays),
        createdAt: now,
        updatedAt: now,
      }
      const saved = await repoSaveQuote(clone)
      setQuotes((prev) => [saved, ...prev])
      showToast(`Duplicated as ${saved.quoteNumber}`, 'success')
      return saved
    },
    [openPaywall, profile.defaultValidityDays, profile.quotePrefix, quotes, showToast],
  )

  const deleteQuote = useCallback(
    async (quoteId: string) => {
      await repoDeleteQuote(quoteId)
      setQuotes((prev) => prev.filter((q) => q.id !== quoteId))
      showToast('Quote deleted', 'info')
    },
    [showToast],
  )

  const saveRateBookItem = useCallback(async (item: RateBookItem) => {
    const saved = await repoSaveRateBookItem(item)
    setRateBook((prev) => {
      const next = [...prev.filter((r) => r.id !== saved.id), saved]
      return next.sort((a, b) => {
        if (Boolean(b.isFavorite) !== Boolean(a.isFavorite)) {
          return Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite))
        }
        return a.name.localeCompare(b.name)
      })
    })
    return saved
  }, [])

  const deleteRateBookItem = useCallback(
    async (id: string) => {
      await repoDeleteRateBookItem(id)
      setRateBook((prev) => prev.filter((r) => r.id !== id))
      showToast('Rate book item removed', 'info')
    },
    [showToast],
  )

  const addLineItemToRateBook = useCallback(
    async (item: LineItem, category = 'Custom'): Promise<RateBookItem> => {
      if (!entitlementService.canAddRateBookItem(rateBook.length)) {
        openPaywall(
          `Free plan limit reached (${FREE_TIER_LIMITS.MAX_RATE_BOOK_ITEMS} Rate Book items)`,
        )
        throw new Error('Free Rate Book limit reached')
      }
      const now = new Date().toISOString()
      const newRate: RateBookItem = {
        id: generateId('rb'),
        type: item.type,
        name: item.name.trim() || 'Untitled Item',
        category,
        unit: item.unit || (item.type === 'labor' ? 'hr' : 'ea'),
        unitCost: item.unitCost,
        markupPercent: item.markupPercent,
        defaultQty: item.qty > 0 ? item.qty : 1,
        notes: item.description,
        isFavorite: false,
        createdAt: now,
        updatedAt: now,
      }
      const saved = await saveRateBookItem(newRate)
      showToast(`Saved "${saved.name}" to Rate Book`, 'success')
      return saved
    },
    [openPaywall, rateBook.length, saveRateBookItem, showToast],
  )

  const saveProfile = useCallback(
    async (nextProfile: BusinessProfile, logo?: LogoAsset | null) => {
      const result = await repoSaveBusinessProfile(nextProfile, logo)
      setProfile(result.profile)
      setLogoAsset(result.logoAsset)
      showToast('Business profile saved offline', 'success')
    },
    [showToast],
  )

  const exportBackup = useCallback(async () => exportFullBackup(), [])

  const importBackup = useCallback(
    async (payload: unknown) => {
      const summary = await importFullBackup(payload)
      await hydrateFromDb()
      showToast(
        `Restored ${summary.quotesCount} quotes & ${summary.rateBookCount} rates`,
        'success',
      )
      return summary
    },
    [hydrateFromDb, showToast],
  )

  const clearAllData = useCallback(async () => {
    await clearAllWorkspaceData()
    clearConsentStorage()
    try {
      localStorage.removeItem('quotesnap_grievance_tickets_v1')
    } catch {
      // Ignore
    }
    setConsent(loadConsentRecord())
    const freshProfile: BusinessProfile = {
      ...DEFAULT_BUSINESS_PROFILE,
      companyName: '',
      phone: '',
      email: '',
      address: '',
      taxId: '',
      updatedAt: new Date().toISOString(),
    }
    await repoSaveBusinessProfile(freshProfile, null)
    const freshSettings = saveSettings({
      theme: settingsRef.current.theme,
      showInternalMargin: settingsRef.current.showInternalMargin,
      quoteSequence: INITIAL_QUOTE_SEQUENCE,
      invoiceSequence: INITIAL_INVOICE_SEQUENCE,
      isPro: settingsRef.current.isPro,
      hasSeededSampleData: true,
    })
    settingsRef.current = freshSettings
    setQuotes([])
    setRateBook([])
    setProfile(freshProfile)
    setLogoAsset(null)
    setSettings(freshSettings)
    setHasActiveDraft(false)
    setPendingRateItems([])
    setBuilderSeed((prev) => ({ mode: 'new', key: prev.key + 1 }))
    showToast('All local data cleared', 'info')
  }, [showToast])

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      loadError,
      activeTab,
      setActiveTab,
      quotes,
      rateBook,
      profile,
      logoAsset,
      settings,
      consent,
      entitlement,
      paywallOpen: paywallState.open,
      paywallReason: paywallState.reason,
      openPaywall,
      closePaywall,
      purchaseProPlan,
      restoreProPurchases,
      setMockProEnabled,
      builderSeed,
      pendingRateItems,
      consumePendingRateItems,
      openNewQuote,
      openEditQuote,
      quickAddRateItemToQuote,
      hasActiveDraft,
      setHasActiveDraft,
      builderDraftLabel,
      setBuilderDraftLabel,
      nextQuoteNumberPreview,
      allocateQuoteNumber,
      saveQuote,
      updateQuoteStatus,
      convertQuoteToInvoice,
      duplicateQuote,
      deleteQuote,
      saveRateBookItem,
      deleteRateBookItem,
      addLineItemToRateBook,
      saveProfile,
      updateSettings,
      exportBackup,
      importBackup,
      clearAllData,
      toast,
      showToast,
      dismissToast,
    }),
    [
      ready,
      loadError,
      activeTab,
      quotes,
      rateBook,
      profile,
      logoAsset,
      settings,
      consent,
      entitlement,
      paywallState,
      openPaywall,
      closePaywall,
      purchaseProPlan,
      restoreProPurchases,
      setMockProEnabled,
      builderSeed,
      pendingRateItems,
      consumePendingRateItems,
      openNewQuote,
      openEditQuote,
      quickAddRateItemToQuote,
      hasActiveDraft,
      builderDraftLabel,
      nextQuoteNumberPreview,
      allocateQuoteNumber,
      saveQuote,
      updateQuoteStatus,
      convertQuoteToInvoice,
      duplicateQuote,
      deleteQuote,
      saveRateBookItem,
      deleteRateBookItem,
      addLineItemToRateBook,
      saveProfile,
      updateSettings,
      exportBackup,
      importBackup,
      clearAllData,
      toast,
      showToast,
      dismissToast,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
