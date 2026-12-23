import { useEffect, useRef, useState } from 'react'
import {
  Building2,
  Check,
  Crown,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  Moon,
  Save,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react'
import { COMPLIANCE_CONFIG, type LegalRoutePath } from '../compliance/compliance.config.ts'
import { ComplianceFooter } from '../compliance/ComplianceFooter.tsx'
import {
  ProminentDisclosureModal,
  type PermissionKind,
} from '../compliance/ProminentDisclosureModal.tsx'
import { ConfirmModal } from '../components/ConfirmModal.tsx'
import { estimateDatabaseSizeBytes, idbCount } from '../db/indexedDb.ts'
import { PRIMARY_LOGO_ASSET_ID } from '../db/repositories.ts'
import { entitlementService } from '../services/entitlementService.ts'
import { useApp } from '../state/AppContext.tsx'
import type { BusinessProfile, LogoAsset } from '../types/models.ts'
import { formatBytes } from '../utils/format.ts'
import { compressImageFile } from '../utils/image.ts'

const CURRENCY_PRESETS = ['$', '£', '€', '₹', 'A$', 'C$'] as const
const TAX_LABELS = ['Tax', 'GST', 'VAT', 'Sales Tax'] as const

export function ProfileScreen() {
  const {
    profile,
    logoAsset,
    settings,
    entitlement,
    openPaywall,
    setMockProEnabled,
    quotes,
    rateBook,
    saveProfile,
    updateSettings,
    exportBackup,
    importBackup,
    clearAllData,
    showToast,
  } = useApp()

  const [draft, setDraft] = useState<BusinessProfile>(profile)
  const [logoDraft, setLogoDraft] = useState<LogoAsset | null | undefined>(
    undefined,
  )
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [storageStats, setStorageStats] = useState<{
    photoCount: number
    sizeBytes: number
  }>({ photoCount: 0, sizeBytes: 0 })
  const [confirmClear, setConfirmClear] = useState(false)
  const [disclosureKind, setDisclosureKind] = useState<PermissionKind | null>(null)

  const openLegal = (path: LegalRoutePath) => {
    const w = window as Window & { __qsOpenLegal?: (p: LegalRoutePath) => void }
    w.__qsOpenLegal?.(path)
  }

  const openConsentSettings = () => {
    const w = window as Window & { __qsOpenConsent?: () => void }
    w.__qsOpenConsent?.()
  }

  const logoInputRef = useRef<HTMLInputElement>(null)
  const importInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setDraft(profile)
    setLogoDraft(undefined)
    setDirty(false)
  }, [profile])

  useEffect(() => {
    let active = true
    Promise.all([idbCount('photos'), estimateDatabaseSizeBytes()])
      .then(([photoCount, sizeBytes]) => {
        if (active) setStorageStats({ photoCount, sizeBytes })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [quotes.length, rateBook.length, logoAsset])

  const activeLogoPreview = logoDraft === undefined ? logoAsset : logoDraft

  const updateField = <K extends keyof BusinessProfile>(
    key: K,
    value: BusinessProfile[K],
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }))
    setDirty(true)
  }

  const handleLogoUpload = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    setUploadingLogo(true)
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 480,
        quality: 0.86,
        preserveTransparency: true,
      })
      const nextLogo: LogoAsset = {
        id: PRIMARY_LOGO_ASSET_ID,
        mimeType: compressed.mimeType,
        dataUrl: compressed.dataUrl,
        width: compressed.width,
        height: compressed.height,
        sizeBytes: compressed.sizeBytes,
        updatedAt: new Date().toISOString(),
      }
      setLogoDraft(nextLogo)
      setDirty(true)
      showToast(
        `Logo compressed to ${formatBytes(compressed.sizeBytes)} — tap Save`,
        'info',
      )
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to process logo image.',
        'error',
      )
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await saveProfile(draft, logoDraft)
      setLogoDraft(undefined)
      setDirty(false)
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save business profile.',
        'error',
      )
    } finally {
      setSaving(false)
    }
  }

  const handleExport = async () => {
    try {
      const payload = await exportBackup()
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `quotesnap-backup-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      showToast('Offline backup downloaded', 'success')
    } catch {
      showToast('Failed to export backup', 'error')
    }
  }

  const handleImport = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed: unknown = JSON.parse(text)
      await importBackup(parsed)
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Invalid backup JSON file.',
        'error',
      )
    }
  }

  return (
    <div className="pb-28">
      <header className="safe-top bg-slate-900 px-4 pb-5 pt-4 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-emerald-400 ring-1 ring-slate-700">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight">Business Profile</h1>
            <p className="text-xs font-medium text-slate-300">
              Company branding, tax defaults & offline backup
            </p>
          </div>
        </div>
      </header>

      <form
        onSubmit={(e) => void handleSave(e)}
        className="-mt-3 space-y-4 rounded-t-3xl bg-slate-100 px-4 pt-4 dark:bg-slate-950"
      >
        {/* Logo Upload Card (Pro Feature) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Company Logo (Stored in IndexedDB)
            </h2>
            {!entitlement.isPro && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase text-slate-950">
                <Crown className="h-2.5 w-2.5" />
                Pro
              </span>
            )}
          </div>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleLogoUpload(e.target.files)
              e.target.value = ''
            }}
          />

          <div className="mt-3 flex items-center gap-4">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
              {activeLogoPreview ? (
                <img
                  src={activeLogoPreview.dataUrl}
                  alt="Company logo preview"
                  className="h-full w-full object-contain"
                />
              ) : (
                <Building2 className="h-8 w-8 text-slate-400" />
              )}
              {!entitlement.isPro && (
                <span className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-lg bg-slate-900/90 text-amber-300">
                  <Lock className="h-3 w-3" />
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={uploadingLogo}
                  onClick={() => {
                    if (!entitlementService.canUseCustomLogo()) {
                      openPaywall('Upload Your Custom Business Logo')
                      return
                    }
                    setDisclosureKind('photos')
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-extrabold text-white active:scale-95 disabled:opacity-60 dark:bg-emerald-600"
                >
                  {entitlement.isPro ? (
                    <ImagePlus className="h-4 w-4" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-amber-300" />
                  )}
                  {uploadingLogo
                    ? 'Compressing…'
                    : activeLogoPreview
                      ? 'Replace Logo'
                      : 'Upload Logo'}
                </button>
                {activeLogoPreview && entitlement.isPro && (
                  <button
                    type="button"
                    onClick={() => {
                      setLogoDraft(null)
                      setDirty(true)
                    }}
                    className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {!entitlement.isPro
                  ? 'Upgrade to Pro to add your custom logo to quote & invoice PDFs.'
                  : activeLogoPreview
                    ? `Compressed offline: ${activeLogoPreview.width}×${activeLogoPreview.height} (${formatBytes(activeLogoPreview.sizeBytes)})`
                    : 'Auto-compressed to max 480px and saved locally on device.'}
              </p>
            </div>
          </div>
        </section>

        {/* Company Details */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Company Details
          </h2>

          <label className="block">
            <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Company Name
            </span>
            <input
              type="text"
              value={draft.companyName}
              onChange={(e) => updateField('companyName', e.target.value)}
              placeholder="e.g. Apex Field Services"
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Phone
              </span>
              <input
                type="tel"
                value={draft.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="(555) 014-8920"
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Email (optional)
              </span>
              <input
                type="email"
                value={draft.email ?? ''}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="quotes@company.com"
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Address
            </span>
            <textarea
              rows={2}
              value={draft.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="Street, suite, city, postal code"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>

          <div className="grid grid-cols-[6.5rem_1fr] gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Tax Label
              </span>
              <select
                value={draft.taxLabel}
                onChange={(e) => updateField('taxLabel', e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-sm font-bold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {TAX_LABELS.map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Tax / GST / VAT ID
              </span>
              <input
                type="text"
                value={draft.taxId}
                onChange={(e) => updateField('taxId', e.target.value)}
                placeholder="EIN / GSTIN / VAT number"
                className="tabular-nums min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
          </div>
        </section>

        {/* Currency & Defaults */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pricing & Quote Defaults
          </h2>

          <div>
            <span className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Currency Symbol
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {CURRENCY_PRESETS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => updateField('currencySymbol', sym)}
                  className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-2 text-sm font-black ${
                    draft.currencySymbol === sym
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  {sym}
                </button>
              ))}
              <input
                type="text"
                maxLength={4}
                value={draft.currencySymbol}
                onChange={(e) => updateField('currencySymbol', e.target.value)}
                aria-label="Custom currency symbol"
                className="min-h-11 w-16 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-center text-sm font-black text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Default {draft.taxLabel || 'Tax'} %
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0"
                max="100"
                value={draft.defaultTaxPercent}
                onChange={(e) =>
                  updateField(
                    'defaultTaxPercent',
                    Math.max(0, Math.min(100, Number.parseFloat(e.target.value) || 0)),
                  )
                }
                className="tabular-nums min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Default Markup %
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                min="0"
                value={draft.defaultMarkupPercent}
                onChange={(e) =>
                  updateField(
                    'defaultMarkupPercent',
                    Math.max(0, Number.parseFloat(e.target.value) || 0),
                  )
                }
                className="tabular-nums min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Quote Prefix
              </span>
              <input
                type="text"
                maxLength={8}
                value={draft.quotePrefix}
                onChange={(e) => updateField('quotePrefix', e.target.value.toUpperCase())}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold uppercase text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Default Validity (days)
              </span>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="365"
                value={draft.defaultValidityDays}
                onChange={(e) =>
                  updateField(
                    'defaultValidityDays',
                    Math.max(1, Number.parseInt(e.target.value, 10) || 30),
                  )
                }
                className="tabular-nums min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
          </div>
        </section>

        {/* Terms & Conditions */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <label className="block">
            <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Default Terms & Conditions
            </span>
            <textarea
              rows={5}
              value={draft.termsAndConditions}
              onChange={(e) => updateField('termsAndConditions', e.target.value)}
              placeholder="Payment terms, deposit requirements, validity window…"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
        </section>

        {/* Save Profile Button */}
        <button
          type="submit"
          disabled={saving}
          className={`flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl text-sm font-black shadow-md transition-all active:scale-[0.98] disabled:opacity-60 ${
            dirty
              ? 'bg-emerald-600 text-white ring-2 ring-emerald-400/50'
              : 'bg-slate-900 text-white dark:bg-slate-800'
          }`}
        >
          {dirty ? <Save className="h-5 w-5" /> : <Check className="h-5 w-5 text-emerald-400" />}
          {saving ? 'Saving Profile…' : dirty ? 'Save Business Profile' : 'All Changes Saved'}
        </button>

        {/* Field Preferences (localStorage) */}
        <section className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Field Display Preferences
          </h2>

          <button
            type="button"
            onClick={() =>
              updateSettings({
                theme: settings.theme === 'dark' ? 'light' : 'dark',
              })
            }
            className="flex min-h-13 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-left dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="flex items-center gap-3">
              {settings.theme === 'dark' ? (
                <Moon className="h-5 w-5 text-emerald-400" />
              ) : (
                <Sun className="h-5 w-5 text-amber-600" />
              )}
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Appearance
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {settings.theme === 'dark'
                    ? 'High-Contrast Dark Mode'
                    : 'Daylight Industrial Mode'}
                </p>
              </div>
            </div>
            <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold uppercase text-white dark:bg-emerald-600">
              {settings.theme}
            </span>
          </button>

          <div className="space-y-2 rounded-xl border border-amber-300/70 bg-amber-50/70 p-3 dark:border-amber-700/60 dark:bg-amber-950/35">
            <button
              type="button"
              onClick={() =>
                openPaywall(
                  entitlement.isPro
                    ? 'Your QuoteSnap Pro Plan'
                    : 'Choose Your QuoteSnap Pro Plan',
                )
              }
              className="flex min-h-11 w-full items-center justify-between gap-2 text-left"
            >
              <div className="flex items-center gap-3">
                <Crown
                  className={`h-5 w-5 ${
                    entitlement.isPro ? 'text-amber-500' : 'text-slate-500'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    QuoteSnap Plan
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {entitlement.isPro
                      ? `Pro (${entitlement.activePlan}) • Unlimited, logo, no ads`
                      : 'Free Tier • Tap to view Monthly / Yearly / Lifetime'}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-lg px-2.5 py-1 text-[11px] font-black uppercase ${
                  entitlement.isPro
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-900 text-white dark:bg-slate-700'
                }`}
              >
                {entitlement.isPro ? 'PRO' : 'UPGRADE'}
              </span>
            </button>

            {entitlement.isPro && (
              <div className="flex flex-wrap gap-2 pt-0.5">
                {entitlement.source === 'play_billing' ? (
                  <a
                    href={COMPLIANCE_CONFIG.playSubscriptionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-[11px] font-bold text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  >
                    Manage / Cancel Subscription
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMockProEnabled(false)}
                    className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg border border-red-200 bg-white px-3 text-[11px] font-bold text-red-700 dark:border-red-900 dark:bg-slate-900 dark:text-red-300"
                  >
                    Cancel Mock Pro Subscription
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMockProEnabled(!entitlement.isPro)}
              className="flex min-h-9 w-full items-center justify-between rounded-lg border border-amber-200/80 bg-white/80 px-2.5 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              <span>Local Test Mock Toggle (Free ↔ Pro)</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-black uppercase ${
                  entitlement.isPro
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                }`}
              >
                {entitlement.isPro ? 'PRO ON' : 'FREE ON'}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              updateSettings({
                showInternalMargin: !settings.showInternalMargin,
              })
            }
            className="flex min-h-13 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-left dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="flex items-center gap-3">
              {settings.showInternalMargin ? (
                <Eye className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <EyeOff className="h-5 w-5 text-slate-500" />
              )}
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Show Cost & Profit Margin
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Turn off before handing your phone to a client
                </p>
              </div>
            </div>
            <span
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase ${
                settings.showInternalMargin
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-300 text-slate-800 dark:bg-slate-700 dark:text-slate-200'
              }`}
            >
              {settings.showInternalMargin ? 'ON' : 'OFF'}
            </span>
          </button>
        </section>

        {/* Offline Storage & Backup */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Database className="h-3.5 w-3.5" />
              Offline Storage & Backup
            </h2>
            <span className="tabular-nums text-[11px] font-bold text-slate-500">
              ~{formatBytes(storageStats.sizeBytes)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800">
              <p className="tabular-nums text-base font-black text-slate-900 dark:text-white">
                {quotes.length}
              </p>
              <p className="text-[10px] font-bold uppercase text-slate-500">Quotes</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800">
              <p className="tabular-nums text-base font-black text-slate-900 dark:text-white">
                {rateBook.length}
              </p>
              <p className="text-[10px] font-bold uppercase text-slate-500">Rates</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800">
              <p className="tabular-nums text-base font-black text-slate-900 dark:text-white">
                {storageStats.photoCount}
              </p>
              <p className="text-[10px] font-bold uppercase text-slate-500">Photos</p>
            </div>
          </div>

          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              void handleImport(e.target.files)
              e.target.value = ''
            }}
          />

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void handleExport()}
              className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-900 active:scale-[0.98] dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              <Download className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-900 active:scale-[0.98] dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              <Upload className="h-4 w-4 text-slate-600 dark:text-slate-300" />
              Import JSON
            </button>
          </div>

          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700 active:scale-[0.98] dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300"
          >
            <Trash2 className="h-4 w-4" />
            Delete All Local Data
          </button>
        </section>

        <ComplianceFooter
          onNavigateLegal={openLegal}
          onOpenConsentSettings={openConsentSettings}
        />
      </form>

      <ProminentDisclosureModal
        permission={disclosureKind}
        onNotNow={() => setDisclosureKind(null)}
        onContinue={() => {
          setDisclosureKind(null)
          logoInputRef.current?.click()
        }}
      />

      <ConfirmModal
        open={confirmClear}
        title="Delete all local QuoteSnap data?"
        message="This permanently erases all quotes, site photos, signatures, rate book entries, and your saved business profile from this device. Export a JSON backup first if needed."
        confirmLabel="Delete All Data"
        destructive
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false)
          void clearAllData()
        }}
      />
    </div>
  )
}
