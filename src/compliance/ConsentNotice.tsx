import { useEffect, useState } from 'react'
import { ShieldCheck, SlidersHorizontal, X } from 'lucide-react'
import { COMPLIANCE_CONFIG, type LegalRoutePath } from './compliance.config.ts'
import {
  acceptAllConsent,
  getDefaultConsentChoices,
  rejectNonEssentialConsent,
  saveCustomConsent,
  withdrawAllConsent,
  type ConsentPreferences,
  type ConsentRecord,
} from './consentService.ts'

interface ConsentNoticeProps {
  record: ConsentRecord
  settingsOpen: boolean
  onCloseSettings: () => void
  onNavigateLegal: (path: LegalRoutePath) => void
  onUpdated?: (next: ConsentRecord) => void
}

export function ConsentNotice({
  record,
  settingsOpen,
  onCloseSettings,
  onNavigateLegal,
  onUpdated,
}: ConsentNoticeProps) {
  const [customizing, setCustomizing] = useState(false)
  const [draft, setDraft] = useState<Omit<ConsentPreferences, 'essential'>>(() => ({
    preferences: record.decided ? record.choices.preferences : false,
    adsNonPersonalized: record.decided ? record.choices.adsNonPersonalized : false,
    adsPersonalized: record.decided ? record.choices.adsPersonalized : false,
  }))

  useEffect(() => {
    if (settingsOpen) {
      setCustomizing(true)
      setDraft({
        preferences: record.choices.preferences,
        adsNonPersonalized: record.choices.adsNonPersonalized,
        adsPersonalized: record.gpcDetected ? false : record.choices.adsPersonalized,
      })
    }
  }, [
    record.choices.adsNonPersonalized,
    record.choices.adsPersonalized,
    record.choices.preferences,
    record.gpcDetected,
    settingsOpen,
  ])

  const shouldShowBanner = !record.decided && !settingsOpen
  const isOpen = shouldShowBanner || settingsOpen
  if (!isOpen) return null

  const applyAndNotify = (next: ConsentRecord) => {
    onUpdated?.(next)
    setCustomizing(false)
    if (settingsOpen) onCloseSettings()
  }

  const handleOpenCustomize = () => {
    setDraft(
      record.decided
        ? {
            preferences: record.choices.preferences,
            adsNonPersonalized: record.choices.adsNonPersonalized,
            adsPersonalized: record.gpcDetected ? false : record.choices.adsPersonalized,
          }
        : {
            preferences: getDefaultConsentChoices().preferences,
            adsNonPersonalized: getDefaultConsentChoices().adsNonPersonalized,
            adsPersonalized: getDefaultConsentChoices().adsPersonalized,
          },
    )
    setCustomizing(true)
  }

  const symBtnClass =
    'min-h-12 w-full rounded-xl border-2 border-slate-900 bg-white px-3 text-xs font-extrabold text-slate-900 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 active:scale-[0.98] dark:border-slate-200 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800'

  return (
    <div
      className="print-hide animate-fade-in fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-dialog-title"
    >
      <div className="animate-slide-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-300 bg-white p-5 shadow-2xl sm:rounded-3xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 dark:bg-emerald-600 dark:text-white">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="consent-dialog-title"
                className="text-base font-black text-slate-900 dark:text-white"
              >
                {settingsOpen ? 'Privacy & Consent Settings' : 'Your Privacy Choices'}
              </h2>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Policy v{COMPLIANCE_CONFIG.policyVersion} • {COMPLIANCE_CONFIG.appName}
              </p>
            </div>
          </div>

          {settingsOpen && (
            <button
              type="button"
              onClick={() => {
                setCustomizing(false)
                onCloseSettings()
              }}
              aria-label="Close privacy settings"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          {COMPLIANCE_CONFIG.appName} stores your quotes, photos, rate book, and company
          profile locally on your device with zero login required. Optional preferences and
          Free-tier Google AdMob advertising remain <strong>OFF</strong> until you opt in.
        </p>

        {record.gpcDetected && (
          <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
            Global Privacy Control (GPC) detected — personalized advertising and cross-site
            sharing are automatically disabled.
          </div>
        )}

        {/* Itemized Data Categories & Links */}
        {!customizing ? (
          <div className="mt-3.5 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/70">
            <div className="flex justify-between gap-2">
              <span className="font-bold text-slate-900 dark:text-white">
                Essential Local Storage
              </span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                Always Active
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              IndexedDB (`quotesnap_db`) and core localStorage keys for offline quotes,
              photos, signatures, and saving your consent choice.
            </p>
            <div className="border-t border-slate-200 pt-2 dark:border-slate-700">
              <span className="font-bold text-slate-900 dark:text-white">
                Optional (OFF by default):
              </span>{' '}
              <span className="text-[11px] text-slate-600 dark:text-slate-300">
                UI preferences &amp; Free-tier Google AdMob ads (non-personalized or
                personalized on Android; disabled for Pro).
              </span>
            </div>
          </div>
        ) : (
          <div className="mt-3.5 space-y-2.5">
            {/* Essential (locked ON) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                  Essential Local Storage
                </span>
                <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-black uppercase text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  Required
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                Offline IndexedDB storage for quotes, rate book, site photos, signatures,
                entitlement cache, and consent receipt.
              </p>
            </div>

            {/* Preferences Toggle */}
            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-slate-900 dark:text-white">
                  UI Convenience Preferences
                </span>
                <span className="mt-0.5 block text-[11px] text-slate-600 dark:text-slate-300">
                  Remember dark/light mode and margin display preference across sessions.
                </span>
              </span>
              <input
                type="checkbox"
                checked={draft.preferences}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, preferences: e.target.checked }))
                }
                className="mt-1 h-5 w-5 shrink-0 accent-emerald-600"
              />
            </label>

            {/* Non-Personalized Ads Toggle */}
            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-slate-900 dark:text-white">
                  Non-Personalized Ads (Free Tier)
                </span>
                <span className="mt-0.5 block text-[11px] text-slate-600 dark:text-slate-300">
                  Allow contextual Google AdMob ads without interest profiling. Never used
                  if you upgrade to Pro.
                </span>
              </span>
              <input
                type="checkbox"
                checked={draft.adsNonPersonalized}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    adsNonPersonalized: e.target.checked,
                    adsPersonalized: e.target.checked ? prev.adsPersonalized : false,
                  }))
                }
                className="mt-1 h-5 w-5 shrink-0 accent-emerald-600"
              />
            </label>

            {/* Personalized Ads Toggle */}
            <label
              className={`flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800 ${
                record.gpcDetected ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
              }`}
            >
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-slate-900 dark:text-white">
                  Personalized Ads (Free Tier)
                </span>
                <span className="mt-0.5 block text-[11px] text-slate-600 dark:text-slate-300">
                  {record.gpcDetected
                    ? 'Blocked automatically by your Global Privacy Control (GPC) signal.'
                    : 'Allow Google AdMob to use device advertising IDs for tailored ads.'}
                </span>
              </span>
              <input
                type="checkbox"
                disabled={record.gpcDetected}
                checked={!record.gpcDetected && draft.adsPersonalized}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    adsPersonalized: e.target.checked,
                    adsNonPersonalized: e.target.checked
                      ? true
                      : prev.adsNonPersonalized,
                  }))
                }
                className="mt-1 h-5 w-5 shrink-0 accent-emerald-600"
              />
            </label>
          </div>
        )}

        {/* Quick legal links */}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => onNavigateLegal('/privacy-policy')}
            className="text-emerald-700 underline underline-offset-2 dark:text-emerald-400"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onNavigateLegal('/cookies')}
            className="text-emerald-700 underline underline-offset-2 dark:text-emerald-400"
          >
            Cookies &amp; Storage
          </button>
          <button
            type="button"
            onClick={() => onNavigateLegal('/grievance')}
            className="text-emerald-700 underline underline-offset-2 dark:text-emerald-400"
          >
            Grievance Redressal
          </button>
        </div>

        {/* Symmetrical Equal-Weight Action Buttons (Anti-Dark-Pattern) */}
        <div className="safe-bottom mt-4 space-y-2.5">
          {!customizing ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => applyAndNotify(acceptAllConsent())}
                className={symBtnClass}
              >
                Accept All
              </button>
              <button
                type="button"
                onClick={() => applyAndNotify(rejectNonEssentialConsent())}
                className={symBtnClass}
              >
                Reject Non-Essential
              </button>
              <button
                type="button"
                onClick={handleOpenCustomize}
                className={`${symBtnClass} inline-flex items-center justify-center gap-1`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Customize
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => applyAndNotify(acceptAllConsent())}
                className={symBtnClass}
              >
                Accept All
              </button>
              <button
                type="button"
                onClick={() => applyAndNotify(withdrawAllConsent())}
                className={symBtnClass}
              >
                {settingsOpen ? 'Withdraw All' : 'Reject Non-Essential'}
              </button>
              <button
                type="button"
                onClick={() => applyAndNotify(saveCustomConsent(draft))}
                className={symBtnClass}
              >
                Save Choices
              </button>
            </div>
          )}

          {record.decided && record.timestampUtc && settingsOpen && (
            <p className="text-center text-[10px] font-medium text-slate-500">
              Last updated: {new Date(record.timestampUtc).toLocaleString()} ({record.source})
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
