import { FREE_TIER_LIMITS, PRO_PRODUCTS, type ProPlanId } from '../config.ts'

export type EntitlementSource = 'none' | 'play_billing' | 'mock_local'

export interface EntitlementState {
  isPro: boolean
  activePlan: 'free' | ProPlanId
  purchasedAt?: string
  source: EntitlementSource
}

export interface PurchaseResult {
  success: boolean
  state: EntitlementState
  message: string
}

/**
 * Abstraction layer for Google Play Billing.
 * Swap `createMockPlayBillingAdapter()` for a native Capacitor Billing plugin
 * (e.g., RevenueCat, capacitor-billing, or a custom Kotlin BillingClient plugin)
 * without changing any UI or feature-gate code.
 */
export interface PlayBillingAdapter {
  queryEntitlements(): Promise<EntitlementState | null>
  purchasePlan(plan: ProPlanId): Promise<PurchaseResult>
  restorePurchases(): Promise<PurchaseResult>
}

const ENTITLEMENT_STORAGE_KEY = 'quotesnap_entitlement_v1'

export function getFreeEntitlementState(): EntitlementState {
  return {
    isPro: false,
    activePlan: 'free',
    source: 'none',
  }
}

export function loadLocalEntitlement(): EntitlementState {
  try {
    const raw = localStorage.getItem(ENTITLEMENT_STORAGE_KEY)
    if (!raw) return getFreeEntitlementState()
    const parsed = JSON.parse(raw) as Partial<EntitlementState>
    const isPro = Boolean(parsed.isPro)
    const activePlan =
      isPro &&
      (parsed.activePlan === 'monthly' ||
        parsed.activePlan === 'yearly' ||
        parsed.activePlan === 'lifetime')
        ? parsed.activePlan
        : isPro
          ? 'yearly'
          : 'free'
    const source: EntitlementSource =
      parsed.source === 'play_billing' || parsed.source === 'mock_local'
        ? parsed.source
        : isPro
          ? 'mock_local'
          : 'none'
    return {
      isPro,
      activePlan,
      purchasedAt: typeof parsed.purchasedAt === 'string' ? parsed.purchasedAt : undefined,
      source,
    }
  } catch {
    return getFreeEntitlementState()
  }
}

export function persistLocalEntitlement(state: EntitlementState): EntitlementState {
  try {
    localStorage.setItem(ENTITLEMENT_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota or restricted WebView contexts
  }
  return state
}

/**
 * Default local mock billing adapter for offline dev/testing.
 */
class MockPlayBillingAdapter implements PlayBillingAdapter {
  async queryEntitlements(): Promise<EntitlementState | null> {
    return loadLocalEntitlement()
  }

  async purchasePlan(plan: ProPlanId): Promise<PurchaseResult> {
    const product = PRO_PRODUCTS[plan]
    const next: EntitlementState = {
      isPro: true,
      activePlan: plan,
      purchasedAt: new Date().toISOString(),
      source: 'mock_local',
    }
    persistLocalEntitlement(next)
    return {
      success: true,
      state: next,
      message: `Pro (${product.label}) activated locally for testing.`,
    }
  }

  async restorePurchases(): Promise<PurchaseResult> {
    const current = loadLocalEntitlement()
    if (current.isPro) {
      return {
        success: true,
        state: current,
        message: `Restored Pro (${current.activePlan}) entitlement.`,
      }
    }
    return {
      success: false,
      state: current,
      message: 'No active Google Play purchases found for this device.',
    }
  }
}

class EntitlementService {
  private adapter: PlayBillingAdapter = new MockPlayBillingAdapter()
  private state: EntitlementState = loadLocalEntitlement()

  /** Plug in a real Google Play Billing adapter before production release */
  setBillingAdapter(adapter: PlayBillingAdapter): void {
    this.adapter = adapter
  }

  getState(): EntitlementState {
    return this.state
  }

  isPro(): boolean {
    return this.state.isPro
  }

  async syncWithStore(): Promise<EntitlementState> {
    const local = loadLocalEntitlement()
    this.state = local
    try {
      const storeState = await this.adapter.queryEntitlements()
      if (storeState) {
        this.state = persistLocalEntitlement(storeState)
      }
    } catch {
      // Remain offline-resilient using last locally persisted entitlement
    }
    return this.state
  }

  async purchase(plan: ProPlanId): Promise<PurchaseResult> {
    const result = await this.adapter.purchasePlan(plan)
    if (result.success) {
      this.state = persistLocalEntitlement(result.state)
    }
    return result
  }

  async restore(): Promise<PurchaseResult> {
    const result = await this.adapter.restorePurchases()
    if (result.success) {
      this.state = persistLocalEntitlement(result.state)
    }
    return result
  }

  /** Clean local toggle for QA / testing Free vs. Pro limits */
  setMockProStatus(enabled: boolean, plan: ProPlanId = 'yearly'): EntitlementState {
    const next: EntitlementState = enabled
      ? {
          isPro: true,
          activePlan: plan,
          purchasedAt: new Date().toISOString(),
          source: 'mock_local',
        }
      : getFreeEntitlementState()
    this.state = persistLocalEntitlement(next)
    return this.state
  }

  // ---- Centralized Feature Gate Helpers ----

  canCreateQuote(currentQuoteCount: number): boolean {
    return this.state.isPro || currentQuoteCount < FREE_TIER_LIMITS.MAX_QUOTES
  }

  canAddRateBookItem(currentRateCount: number): boolean {
    return this.state.isPro || currentRateCount < FREE_TIER_LIMITS.MAX_RATE_BOOK_ITEMS
  }

  canAddPhotoToQuote(currentPhotoCount: number): boolean {
    return this.state.isPro || currentPhotoCount < FREE_TIER_LIMITS.MAX_PHOTOS_PER_QUOTE
  }

  canConvertToInvoice(): boolean {
    return this.state.isPro
  }

  canUseCustomLogo(): boolean {
    return this.state.isPro
  }

  shouldShowPdfWatermark(): boolean {
    return !this.state.isPro
  }

  shouldShowAds(): boolean {
    return !this.state.isPro
  }
}

export const entitlementService = new EntitlementService()
