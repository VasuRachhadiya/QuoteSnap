import { useState } from 'react'
import {
  Check,
  CheckCircle2,
  Crown,
  FileCheck2,
  Image,
  Infinity as InfinityIcon,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { FREE_TIER_LIMITS, PRO_PRODUCTS, type ProPlanId } from '../config.ts'
import type { EntitlementState } from '../services/entitlementService.ts'

interface PaywallModalProps {
  open: boolean
  reason?: string
  entitlement: EntitlementState
  onPurchase: (plan: ProPlanId) => Promise<void>
  onRestore: () => Promise<void>
  onDisableMockPro?: () => void
  onClose: () => void
}

const PLAN_ORDER: readonly ProPlanId[] = ['monthly', 'yearly', 'lifetime']

export function PaywallModal({
  open,
  reason,
  entitlement,
  onPurchase,
  onRestore,
  onDisableMockPro,
  onClose,
}: PaywallModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<ProPlanId>('yearly')
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null)

  if (!open) return null

  const perks = [
    {
      icon: InfinityIcon,
      text: `Unlimited quotes & rate book items (Free: ${FREE_TIER_LIMITS.MAX_QUOTES} quotes / ${FREE_TIER_LIMITS.MAX_RATE_BOOK_ITEMS} rates)`,
    },
    {
      icon: Image,
      text: `Multi-photo site attachments & custom logo on PDFs (Free: ${FREE_TIER_LIMITS.MAX_PHOTOS_PER_QUOTE} photo)`,
    },
    {
      icon: FileCheck2,
      text: '1-Tap Convert Approved Quote → INV- Invoice',
    },
    {
      icon: Sparkles,
      text: 'Remove "Created with QuoteSnap" watermark & all ads',
    },
  ]

  const handleBuy = async () => {
    setBusy('buy')
    try {
      await onPurchase(selectedPlan)
      onClose()
    } finally {
      setBusy(null)
    }
  }

  const handleRestore = async () => {
    setBusy('restore')
    try {
      await onRestore()
    } finally {
      setBusy(null)
    }
  }

  return (
    <div
      className="print-hide animate-fade-in fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/75 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Upgrade to QuoteSnap Pro"
      onClick={onClose}
    >
      <div
        className="animate-slide-up max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-700 bg-white shadow-2xl sm:rounded-3xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative bg-slate-900 px-5 pb-5 pt-5 text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close paywall"
            className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-slate-300 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-amber-300">
            <Crown className="h-3.5 w-3.5" />
            QuoteSnap Pro
          </div>

          <h2 className="mt-2.5 text-xl font-black leading-tight">
            {reason ? reason : 'Unlock Unlimited Field Quoting'}
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Win more jobs with clean, ad-free branded quotes & instant invoices.
          </p>
        </div>

        <div className="safe-bottom space-y-4 p-5">
          {/* Perk list */}
          <ul className="space-y-2.5">
            {perks.map((perk) => {
              const Icon = perk.icon
              return (
                <li key={perk.text} className="flex items-start gap-2.5 text-xs">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="font-semibold leading-snug text-slate-700 dark:text-slate-200">
                    {perk.text}
                  </span>
                </li>
              )
            })}
          </ul>

          {entitlement.isPro ? (
            <div className="space-y-3 rounded-2xl border border-emerald-400/50 bg-emerald-50 p-4 text-center dark:bg-emerald-950/40">
              <div className="inline-flex items-center gap-1.5 text-sm font-black text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
                Pro Active ({entitlement.activePlan.toUpperCase()})
              </div>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-200/80">
                Source: {entitlement.source === 'play_billing' ? 'Google Play' : 'Local Test Mock'}
              </p>
              {onDisableMockPro && entitlement.source === 'mock_local' && (
                <button
                  type="button"
                  onClick={() => {
                    onDisableMockPro()
                    onClose()
                  }}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                >
                  Switch Back to Free Tier (Test)
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Plan Selector Cards */}
              <div className="space-y-2.5">
                {PLAN_ORDER.map((planId) => {
                  const plan = PRO_PRODUCTS[planId]
                  const selected = selectedPlan === planId
                  const hasBadge = 'badge' in plan && Boolean(plan.badge)
                  return (
                    <button
                      key={planId}
                      type="button"
                      onClick={() => setSelectedPlan(planId)}
                      className={`relative flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-left transition-all active:scale-[0.99] ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50/70 shadow-sm dark:border-emerald-500 dark:bg-emerald-950/40'
                          : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/70'
                      }`}
                    >
                      {hasBadge && (
                        <span className="absolute -top-2.5 right-3 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-slate-950 shadow-xs">
                          {'badge' in plan ? plan.badge : ''}
                        </span>
                      )}

                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                            selected
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-500'
                          }`}
                        >
                          {selected && <Check className="h-3 w-3" strokeWidth={3} />}
                        </span>
                        <div>
                          <p className="text-sm font-black text-slate-900 dark:text-white">
                            {plan.label}
                          </p>
                          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {plan.sublabel}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="tabular-nums text-base font-black text-slate-900 dark:text-white">
                          {plan.priceDisplay}
                        </p>
                        <p className="text-[10px] font-semibold text-slate-500">
                          {plan.cadence}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>

              {/* Primary CTA */}
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleBuy()}
                className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-black text-white shadow-md active:scale-[0.98] disabled:opacity-60"
              >
                {busy === 'buy' ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Crown className="h-5 w-5" />
                )}
                {busy === 'buy'
                  ? 'Processing…'
                  : `Unlock ${PRO_PRODUCTS[selectedPlan].label} • ${PRO_PRODUCTS[selectedPlan].priceDisplay}`}
              </button>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleRestore()}
                  className="inline-flex min-h-10 items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                >
                  {busy === 'restore' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  Restore Purchases
                </button>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Local Mock Billing
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
