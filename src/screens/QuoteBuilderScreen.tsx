import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  Hammer,
  ImagePlus,
  Minus,
  PenTool,
  Plus,
  RotateCcw,
  Trash2,
  Wrench,
  X,
} from 'lucide-react'
import {
  ProminentDisclosureModal,
  type PermissionKind,
} from '../compliance/ProminentDisclosureModal.tsx'
import { FREE_TIER_LIMITS } from '../config.ts'
import { ConfirmModal } from '../components/ConfirmModal.tsx'
import { ProfitMarginBar } from '../components/ProfitMarginBar.tsx'
import { RateBookPickerModal } from '../components/RateBookPickerModal.tsx'
import { SignaturePad } from '../components/SignaturePad.tsx'
import { entitlementService } from '../services/entitlementService.ts'
import { listPhotosForQuote } from '../db/repositories.ts'
import { rateItemToLineItem, useApp } from '../state/AppContext.tsx'
import type {
  ClientSignature,
  DiscountType,
  LineItem,
  LineItemType,
  PhotoAttachment,
  Quote,
  QuoteStatus,
  RateBookItem,
} from '../types/models.ts'
import { QUOTE_STATUSES } from '../types/models.ts'
import {
  calculateClientPrice,
  calculateLineCost,
  calculateLineTotal,
  calculateQuoteTotals,
  computeValidUntilIso,
  formatBytes,
  formatCurrency,
  formatDateInput,
  formatDiscountLabel,
  formatPercent,
  formatShortDate,
  generateId,
  roundMoney,
  todayDateInput,
} from '../utils/format.ts'
import { compressImageFile } from '../utils/image.ts'

const STEPS = [
  { id: 0, label: 'Client' },
  { id: 1, label: 'Items' },
  { id: 2, label: 'Photos' },
  { id: 3, label: 'Sign' },
] as const

const UNIT_PRESETS = ['ea', 'hr', 'day', 'm', 'ft', 'len', 'roll', 'lot'] as const
const VALIDITY_PRESETS = [7, 14, 30, 60] as const

interface DraftForm {
  id: string
  isEdit: boolean
  quoteNumber: string
  status: QuoteStatus
  title: string
  clientName: string
  clientPhone: string
  clientEmail: string
  siteAddress: string
  scopeNotes: string
  issueDate: string
  validityDays: number
  taxPercent: number
  discountType: DiscountType
  discountValue: number
  termsOverride: string
  lineItems: LineItem[]
  signature?: ClientSignature
  createdAt: string
}

export function QuoteBuilderScreen() {
  const {
    quotes,
    rateBook,
    profile,
    logoAsset,
    settings,
    entitlement,
    openPaywall,
    builderSeed,
    pendingRateItems,
    consumePendingRateItems,
    nextQuoteNumberPreview,
    allocateQuoteNumber,
    saveQuote,
    addLineItemToRateBook,
    updateSettings,
    setActiveTab,
    setHasActiveDraft,
    setBuilderDraftLabel,
    showToast,
  } = useApp()

  const sym = profile.currencySymbol || '$'

  const [step, setStep] = useState(0)
  const [form, setForm] = useState<DraftForm>(() => ({
    id: generateId('q'),
    isEdit: false,
    quoteNumber: nextQuoteNumberPreview,
    status: 'Draft',
    title: '',
    clientName: '',
    clientPhone: '',
    clientEmail: '',
    siteAddress: '',
    scopeNotes: '',
    issueDate: todayDateInput(),
    validityDays: profile.defaultValidityDays || 30,
    taxPercent: profile.defaultTaxPercent,
    discountType: 'flat',
    discountValue: 0,
    termsOverride: '',
    lineItems: [],
    signature: undefined,
    createdAt: new Date().toISOString(),
  }))

  const [photos, setPhotos] = useState<PhotoAttachment[]>([])
  const [removedPhotoIds, setRemovedPhotoIds] = useState<string[]>([])
  const [compressing, setCompressing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [zoomPhoto, setZoomPhoto] = useState<PhotoAttachment | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [disclosureKind, setDisclosureKind] = useState<PermissionKind | null>(null)

  const lastSeedKey = useRef<number>(0)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (builderSeed.key === lastSeedKey.current) return
    lastSeedKey.current = builderSeed.key
    setErrors([])
    setRemovedPhotoIds([])

    if (builderSeed.mode === 'edit' && builderSeed.quoteId) {
      const existing = quotes.find((q) => q.id === builderSeed.quoteId)
      if (existing) {
        setForm({
          id: existing.id,
          isEdit: true,
          quoteNumber: existing.quoteNumber,
          status: existing.status,
          title: existing.title,
          clientName: existing.clientName,
          clientPhone: existing.clientPhone,
          clientEmail: existing.clientEmail ?? '',
          siteAddress: existing.siteAddress,
          scopeNotes: existing.scopeNotes,
          issueDate: formatDateInput(existing.issueDate || existing.createdAt),
          validityDays:
            typeof existing.validityDays === 'number' ? existing.validityDays : 30,
          taxPercent: existing.taxPercent,
          discountType: existing.discountType === 'percent' ? 'percent' : 'flat',
          discountValue:
            typeof existing.discountValue === 'number'
              ? existing.discountValue
              : existing.discountAmount || 0,
          termsOverride: existing.termsOverride ?? '',
          lineItems: existing.lineItems.map((li) => ({ ...li })),
          signature: existing.signature,
          createdAt: existing.createdAt,
        })
        setStep(0)
        listPhotosForQuote(existing.id)
          .then((rows) => setPhotos(rows))
          .catch(() => setPhotos([]))
        return
      }
    }

    const initialItems = builderSeed.initialItems ?? []
    setForm({
      id: generateId('q'),
      isEdit: false,
      quoteNumber: nextQuoteNumberPreview,
      status: 'Draft',
      title: '',
      clientName: '',
      clientPhone: '',
      clientEmail: '',
      siteAddress: '',
      scopeNotes: '',
      issueDate: todayDateInput(),
      validityDays: profile.defaultValidityDays || 30,
      taxPercent: profile.defaultTaxPercent,
      discountType: 'flat',
      discountValue: 0,
      termsOverride: '',
      lineItems: initialItems,
      signature: undefined,
      createdAt: new Date().toISOString(),
    })
    setPhotos([])
    setStep(initialItems.length > 0 ? 1 : 0)
  }, [
    builderSeed,
    nextQuoteNumberPreview,
    profile.defaultTaxPercent,
    profile.defaultValidityDays,
    quotes,
  ])

  useEffect(() => {
    if (pendingRateItems.length === 0) return
    const itemsToAdd = consumePendingRateItems().map(rateItemToLineItem)
    setForm((prev) => ({
      ...prev,
      lineItems: [...prev.lineItems, ...itemsToAdd],
    }))
  }, [consumePendingRateItems, pendingRateItems])

  const isDirty = useMemo(
    () =>
      Boolean(
        form.title.trim() ||
          form.clientName.trim() ||
          form.siteAddress.trim() ||
          form.lineItems.length > 0 ||
          photos.length > 0 ||
          form.signature,
      ),
    [
      form.clientName,
      form.lineItems.length,
      form.signature,
      form.siteAddress,
      form.title,
      photos.length,
    ],
  )

  useEffect(() => {
    setHasActiveDraft(isDirty)
    setBuilderDraftLabel(form.quoteNumber)
  }, [form.quoteNumber, isDirty, setBuilderDraftLabel, setHasActiveDraft])

  useEffect(() => {
    if (!form.isEdit && !isDirty && form.quoteNumber !== nextQuoteNumberPreview) {
      setForm((prev) => ({ ...prev, quoteNumber: nextQuoteNumberPreview }))
    }
  }, [form.isEdit, form.quoteNumber, isDirty, nextQuoteNumberPreview])

  const totals = useMemo(
    () =>
      calculateQuoteTotals(
        form.lineItems,
        form.taxPercent,
        form.discountValue,
        form.discountType,
      ),
    [form.discountType, form.discountValue, form.lineItems, form.taxPercent],
  )

  const computedValidUntil = useMemo(
    () => computeValidUntilIso(form.issueDate, form.validityDays),
    [form.issueDate, form.validityDays],
  )

  const addCustomLineItem = (type: LineItemType) => {
    const unitCost = 0
    const markupPercent = profile.defaultMarkupPercent
    const newItem: LineItem = {
      id: generateId('li'),
      type,
      name: '',
      unit: type === 'labor' ? 'hr' : 'ea',
      qty: 1,
      unitCost,
      markupPercent,
      clientPrice: calculateClientPrice(unitCost, markupPercent),
    }
    setForm((prev) => ({ ...prev, lineItems: [...prev.lineItems, newItem] }))
  }

  const addRateBookItem = (item: RateBookItem) => {
    const lineItem = rateItemToLineItem(item)
    setForm((prev) => ({ ...prev, lineItems: [...prev.lineItems, lineItem] }))
  }

  const updateLineItem = (id: string, patch: Partial<LineItem>) => {
    setForm((prev) => ({
      ...prev,
      lineItems: prev.lineItems.map((item) => {
        if (item.id !== id) return item
        const merged = { ...item, ...patch }
        if (patch.type === 'labor' && !('unit' in patch) && item.unit === 'ea') {
          merged.unit = 'hr'
        } else if (
          patch.type === 'material' &&
          !('unit' in patch) &&
          item.unit === 'hr'
        ) {
          merged.unit = 'ea'
        }

        if ('unitCost' in patch || 'markupPercent' in patch) {
          merged.clientPrice = calculateClientPrice(
            merged.unitCost,
            merged.markupPercent,
          )
        } else if ('clientPrice' in patch) {
          const safeCost = Math.max(0, merged.unitCost)
          const safePrice = Math.max(0, merged.clientPrice)
          merged.clientPrice = roundMoney(safePrice)
          merged.markupPercent =
            safeCost > 0
              ? Math.round(((safePrice - safeCost) / safeCost) * 1000) / 10
              : 0
        }
        return merged
      }),
    }))
  }

  const removeLineItem = (id: string) => {
    setForm((prev) => ({
      ...prev,
      lineItems: prev.lineItems.filter((item) => item.id !== id),
    }))
  }

  const handlePhotoFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return

    const fileArr = Array.from(files)
    const remainingSlots = entitlement.isPro
      ? fileArr.length
      : Math.max(0, FREE_TIER_LIMITS.MAX_PHOTOS_PER_QUOTE - photos.length)

    if (remainingSlots <= 0) {
      openPaywall(
        `Free plan allows ${FREE_TIER_LIMITS.MAX_PHOTOS_PER_QUOTE} site photo per quote`,
      )
      return
    }

    const toProcess = fileArr.slice(0, remainingSlots)
    const hitLimit = !entitlement.isPro && fileArr.length > remainingSlots

    setCompressing(true)
    const added: PhotoAttachment[] = []
    let failCount = 0

    for (const file of toProcess) {
      try {
        const compressed = await compressImageFile(file, {
          maxWidth: 1024,
          maxDimension: 1024,
          quality: 0.72,
          preserveTransparency: false,
        })
        added.push({
          id: generateId('ph'),
          quoteId: form.id,
          fileName: file.name || `site-photo-${Date.now()}.jpg`,
          mimeType: compressed.mimeType,
          caption: '',
          dataUrl: compressed.dataUrl,
          width: compressed.width,
          height: compressed.height,
          sizeBytes: compressed.sizeBytes,
          createdAt: new Date().toISOString(),
        })
      } catch {
        failCount += 1
      }
    }

    setCompressing(false)
    if (added.length > 0) {
      setPhotos((prev) => [...prev, ...added])
      const totalKb = added.reduce((s, p) => s + p.sizeBytes, 0)
      showToast(
        `${added.length} ${added.length === 1 ? 'photo' : 'photos'} saved (${formatBytes(totalKb)} JPEG)`,
        'success',
      )
    }
    if (failCount > 0) {
      showToast(`${failCount} file(s) could not be processed`, 'error')
    }
    if (hitLimit) {
      openPaywall(
        `Free plan allows ${FREE_TIER_LIMITS.MAX_PHOTOS_PER_QUOTE} photo per quote — upgrade for unlimited`,
      )
    }
  }

  const removePhoto = (photoId: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== photoId))
    setRemovedPhotoIds((prev) => [...prev, photoId])
  }

  const updatePhotoCaption = (photoId: string, caption: string) => {
    setPhotos((prev) =>
      prev.map((p) => (p.id === photoId ? { ...p, caption } : p)),
    )
  }

  const resetBuilder = () => {
    setForm({
      id: generateId('q'),
      isEdit: false,
      quoteNumber: nextQuoteNumberPreview,
      status: 'Draft',
      title: '',
      clientName: '',
      clientPhone: '',
      clientEmail: '',
      siteAddress: '',
      scopeNotes: '',
      issueDate: todayDateInput(),
      validityDays: profile.defaultValidityDays || 30,
      taxPercent: profile.defaultTaxPercent,
      discountType: 'flat',
      discountValue: 0,
      termsOverride: '',
      lineItems: [],
      signature: undefined,
      createdAt: new Date().toISOString(),
    })
    setPhotos([])
    setRemovedPhotoIds([])
    setErrors([])
    setStep(0)
    setHasActiveDraft(false)
  }

  const handleSave = async (statusOverride?: QuoteStatus) => {
    const validationErrors: string[] = []
    if (!form.clientName.trim()) {
      validationErrors.push('Client name is required (Step 1).')
    }
    if (!form.title.trim()) {
      validationErrors.push('Job title is required (Step 1).')
    }
    if (form.lineItems.length === 0) {
      validationErrors.push('Add at least one line item (Step 2).')
    } else if (form.lineItems.some((item) => !item.name.trim())) {
      validationErrors.push('Give every line item a name (Step 2).')
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors)
      if (!form.clientName.trim() || !form.title.trim()) {
        setStep(0)
      } else {
        setStep(1)
      }
      showToast(validationErrors[0], 'error')
      return
    }

    if (!form.isEdit && !entitlementService.canCreateQuote(quotes.length)) {
      openPaywall(
        `Free plan limit reached (${FREE_TIER_LIMITS.MAX_QUOTES} saved quotes)`,
      )
      return
    }

    setErrors([])
    setSaving(true)
    try {
      const assignedQuoteNumber = form.isEdit
        ? form.quoteNumber.trim() || nextQuoteNumberPreview
        : form.quoteNumber.trim() === nextQuoteNumberPreview
          ? allocateQuoteNumber()
          : form.quoteNumber.trim()

      const finalStatus = statusOverride ?? form.status
      const quoteToSave: Quote = {
        id: form.id,
        quoteNumber: assignedQuoteNumber,
        status: finalStatus,
        title: form.title.trim(),
        clientName: form.clientName.trim(),
        clientPhone: form.clientPhone.trim(),
        clientEmail: form.clientEmail.trim() || undefined,
        siteAddress: form.siteAddress.trim(),
        scopeNotes: form.scopeNotes.trim(),
        lineItems: form.lineItems.map((item) => ({
          ...item,
          name: item.name.trim(),
          unit: item.unit.trim() || (item.type === 'labor' ? 'hr' : 'ea'),
          clientPrice: calculateClientPrice(item.unitCost, item.markupPercent),
        })),
        photoIds: photos.map((p) => p.id),
        issueDate: form.issueDate || todayDateInput(),
        validityDays: Math.max(0, Math.round(form.validityDays || 0)),
        validUntil: computedValidUntil,
        taxPercent: form.taxPercent,
        discountType: totals.discountType,
        discountValue: totals.discountValue,
        discountAmount: totals.discountAmount,
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        total: totals.total,
        totalCost: totals.totalCost,
        estimatedProfit: totals.estimatedProfit,
        termsOverride: form.termsOverride.trim() || undefined,
        signature: form.signature,
        createdAt: form.createdAt,
        updatedAt: new Date().toISOString(),
      }

      const normalizedPhotos = photos.map((p) => ({ ...p, quoteId: quoteToSave.id }))
      await saveQuote(quoteToSave, normalizedPhotos, removedPhotoIds)
      showToast(
        form.isEdit
          ? `Updated ${quoteToSave.quoteNumber}`
          : `Saved ${quoteToSave.quoteNumber} (${finalStatus})`,
        'success',
      )
      resetBuilder()
      setActiveTab('dashboard')
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save quote offline.',
        'error',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col pb-40">
      {/* Header + Stepper */}
      <header className="safe-top sticky top-0 z-30 border-b border-slate-800 bg-slate-900 px-4 pb-3 pt-3.5 text-white shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="tabular-nums rounded-md bg-emerald-600/20 px-2 py-0.5 text-[11px] font-extrabold text-emerald-300">
                {form.quoteNumber}
              </span>
              <span className="text-[11px] font-semibold text-slate-400">
                {form.isEdit ? 'Editing Quote' : 'New Quote'}
              </span>
              {form.signature && (
                <span className="inline-flex items-center gap-0.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  <PenTool className="h-2.5 w-2.5" />
                  Signed
                </span>
              )}
            </div>
            <h1 className="mt-0.5 truncate text-base font-black">
              {form.title.trim() || 'Interactive Quote Builder'}
            </h1>
          </div>
          {isDirty && (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-bold text-slate-200 active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>

        {/* 4-Step Wizard Bar */}
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {STEPS.map((s) => {
            const active = step === s.id
            const completed =
              (s.id === 0 && Boolean(form.clientName.trim() && form.title.trim())) ||
              (s.id === 1 && form.lineItems.length > 0) ||
              (s.id === 2 && photos.length > 0) ||
              (s.id === 3 && Boolean(form.signature))
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`flex min-h-11 items-center justify-center gap-1 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                  active
                    ? 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                    : completed
                      ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                      : 'border-slate-700 bg-slate-800 text-slate-300'
                }`}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/20 text-[10px] font-black">
                  {completed && !active ? <Check className="h-3 w-3" /> : s.id + 1}
                </span>
                {s.label}
              </button>
            )
          })}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 space-y-4 px-4 pt-4">
        {errors.length > 0 && (
          <div className="rounded-2xl border border-red-300 bg-red-50 p-3.5 text-xs font-semibold text-red-900 dark:border-red-900 dark:bg-red-950/70 dark:text-red-200">
            <ul className="list-disc space-y-1 pl-4">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* STEP 1: CLIENT & JOB DETAILS */}
        {step === 0 && (
          <div className="space-y-4">
            <section className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Quote Metadata & Validity
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Quote # (Auto)
                  </span>
                  <input
                    type="text"
                    value={form.quoteNumber}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, quoteNumber: e.target.value }))
                    }
                    className="tabular-nums min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-black text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Issue Date
                  </span>
                  <input
                    type="date"
                    value={form.issueDate}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        issueDate: e.target.value || todayDateInput(),
                      }))
                    }
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Validity Days
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <CalendarDays className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    Expires {formatShortDate(computedValidUntil)}
                  </span>
                </div>

                <div className="grid grid-cols-[5.5rem_1fr] gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max="365"
                    value={form.validityDays}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        validityDays: Math.max(
                          0,
                          Math.min(365, Number.parseInt(e.target.value, 10) || 0),
                        ),
                      }))
                    }
                    aria-label="Validity days"
                    className="tabular-nums min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-center text-sm font-black text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <div className="grid grid-cols-4 gap-1.5">
                    {VALIDITY_PRESETS.map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, validityDays: days }))
                        }
                        className={`min-h-11 rounded-xl border text-xs font-bold active:scale-95 ${
                          form.validityDays === days
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Status
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {QUOTE_STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, status: st }))}
                      className={`min-h-11 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                        form.status === st
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-emerald-600 dark:bg-emerald-600'
                          : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Client & Job Address
              </h2>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Job Title <span className="text-red-600">*</span>
                </span>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Sub-panel install in detached garage"
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Client Name <span className="text-red-600">*</span>
                </span>
                <input
                  type="text"
                  value={form.clientName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, clientName: e.target.value }))
                  }
                  placeholder="Homeowner or company name"
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Phone
                  </span>
                  <input
                    type="tel"
                    value={form.clientPhone}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, clientPhone: e.target.value }))
                    }
                    placeholder="(555) 123-4567"
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Email (optional)
                  </span>
                  <input
                    type="email"
                    value={form.clientEmail}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, clientEmail: e.target.value }))
                    }
                    placeholder="client@example.com"
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Job Address
                </span>
                <input
                  type="text"
                  value={form.siteAddress}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, siteAddress: e.target.value }))
                  }
                  placeholder="Street address, unit, city"
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Scope / Field Notes
                </span>
                <textarea
                  rows={3}
                  value={form.scopeNotes}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, scopeNotes: e.target.value }))
                  }
                  placeholder="Describe access notes, inclusions, exclusions…"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>
            </section>
          </div>
        )}

        {/* STEP 2: LINE ITEMS & HIDDEN PROFIT MARGIN */}
        {step === 1 && (
          <div className="space-y-3.5">
            {/* Private "Your Profit & Margin" Summary Bar (NEVER printed) */}
            <ProfitMarginBar
              totalCost={totals.totalCost}
              clientTotal={totals.taxableAmount}
              estimatedProfit={totals.estimatedProfit}
              marginPercent={totals.marginPercent}
              currencySymbol={sym}
              visible={settings.showInternalMargin}
              onToggleVisibility={() =>
                updateSettings({
                  showInternalMargin: !settings.showInternalMargin,
                })
              }
              compact
            />

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-extrabold text-white shadow-sm active:scale-[0.98]"
              >
                <BookOpen className="h-5 w-5" />
                1-Tap from Rate Book
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => addCustomLineItem('labor')}
                  className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-900 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <Wrench className="h-4 w-4 text-amber-600" />+ Labor Hrs
                </button>
                <button
                  type="button"
                  onClick={() => addCustomLineItem('material')}
                  className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-900 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <Hammer className="h-4 w-4 text-sky-600" />+ Material
                </button>
              </div>
            </div>

            {form.lineItems.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                  No line items yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Add <strong>Labor Hours × Hourly Rate</strong> or{' '}
                  <strong>Material Cost</strong> manually, or insert in 1 tap from the Rate Book.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {form.lineItems.map((item, idx) => {
                  const isLabor = item.type === 'labor'
                  const hasMarkup = item.markupPercent > 0
                  const lineCost = calculateLineCost(item)
                  const lineTotal = calculateLineTotal(item)
                  const lineProfit = roundMoney(lineTotal - lineCost)

                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="tabular-nums text-[11px] font-black text-slate-400">
                            #{idx + 1}
                          </span>
                          <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                            {(['labor', 'material'] as const).map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => updateLineItem(item.id, { type: t })}
                                className={`min-h-8 px-2.5 text-[11px] font-bold uppercase ${
                                  item.type === t
                                    ? t === 'labor'
                                      ? 'bg-amber-500 text-slate-950'
                                      : 'bg-sky-600 text-white'
                                    : 'bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {t === 'labor' ? 'Labor' : 'Material'}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          {item.name.trim() && (
                            <button
                              type="button"
                              onClick={() => void addLineItemToRateBook(item).catch(() => {})}
                              title="Save to Rate Book"
                              aria-label="Save item to Rate Book"
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950"
                            >
                              <BookmarkPlus className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeLineItem(item.id)}
                            aria-label="Remove line item"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 grid grid-cols-[1fr_5rem] gap-2">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) =>
                            updateLineItem(item.id, { name: e.target.value })
                          }
                          placeholder={
                            isLabor
                              ? 'e.g. Licensed Electrician'
                              : 'e.g. 200A Breaker Panel'
                          }
                          className="min-h-11 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                        <select
                          value={item.unit}
                          onChange={(e) =>
                            updateLineItem(item.id, { unit: e.target.value })
                          }
                          aria-label="Unit"
                          className="min-h-11 rounded-xl border border-slate-300 bg-slate-50 px-2 text-xs font-bold text-slate-800 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        >
                          {UNIT_PRESETS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                          {!UNIT_PRESETS.includes(
                            item.unit as (typeof UNIT_PRESETS)[number],
                          ) && <option value={item.unit}>{item.unit}</option>}
                        </select>
                      </div>

                      {/* Labor Hours × Hourly Rate OR Material Qty × Unit Cost + Optional Markup % */}
                      <div className="mt-2.5 grid grid-cols-3 gap-2">
                        <div>
                          <span className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                            {isLabor ? 'Hours' : `Qty (${item.unit})`}
                          </span>
                          <div className="flex min-h-11 items-center overflow-hidden rounded-xl border border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                            <button
                              type="button"
                              onClick={() =>
                                updateLineItem(item.id, {
                                  qty: Math.max(
                                    0.25,
                                    roundMoney(item.qty - (isLabor ? 0.5 : 1)),
                                  ),
                                })
                              }
                              aria-label={isLabor ? 'Decrease hours' : 'Decrease quantity'}
                              className="flex h-11 w-9 shrink-0 items-center justify-center text-slate-700 active:bg-slate-200 dark:text-slate-200"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="any"
                              min="0"
                              value={item.qty}
                              onChange={(e) =>
                                updateLineItem(item.id, {
                                  qty: Math.max(
                                    0,
                                    Number.parseFloat(e.target.value) || 0,
                                  ),
                                })
                              }
                              className="tabular-nums w-full min-w-0 bg-transparent text-center text-xs font-black text-slate-900 focus:outline-none dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateLineItem(item.id, {
                                  qty: roundMoney(item.qty + (isLabor ? 0.5 : 1)),
                                })
                              }
                              aria-label={isLabor ? 'Increase hours' : 'Increase quantity'}
                              className="flex h-11 w-9 shrink-0 items-center justify-center text-slate-700 active:bg-slate-200 dark:text-slate-200"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <label className="block">
                          <span className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                            {isLabor ? `Rate/${item.unit} (${sym})` : `Unit Cost (${sym})`}
                          </span>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0"
                            value={item.unitCost}
                            onChange={(e) =>
                              updateLineItem(item.id, {
                                unitCost: Math.max(
                                  0,
                                  Number.parseFloat(e.target.value) || 0,
                                ),
                              })
                            }
                            className="tabular-nums min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />
                        </label>

                        <label className="block">
                          <span className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase text-slate-500">
                            <span>Markup %</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateLineItem(item.id, {
                                  markupPercent: hasMarkup
                                    ? 0
                                    : profile.defaultMarkupPercent || 25,
                                })
                              }
                              className={`text-[9px] font-extrabold underline ${
                                hasMarkup ? 'text-slate-400' : 'text-emerald-600'
                              }`}
                            >
                              {hasMarkup ? 'Off' : 'On'}
                            </button>
                          </span>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.5"
                            min="0"
                            value={item.markupPercent}
                            onChange={(e) =>
                              updateLineItem(item.id, {
                                markupPercent: Math.max(
                                  0,
                                  Number.parseFloat(e.target.value) || 0,
                                ),
                              })
                            }
                            className="tabular-nums min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />
                        </label>
                      </div>

                      {/* Client Price & Line Total Bar */}
                      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-slate-100 px-3 py-2 dark:bg-slate-800/80">
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                            <span>Client /{item.unit}:</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.01"
                              min="0"
                              value={item.clientPrice}
                              onChange={(e) =>
                                updateLineItem(item.id, {
                                  clientPrice: Math.max(
                                    0,
                                    Number.parseFloat(e.target.value) || 0,
                                  ),
                                })
                              }
                              className="tabular-nums w-22 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-extrabold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                            />
                          </label>
                          {settings.showInternalMargin && (
                            <p className="tabular-nums mt-0.5 text-[10px] font-semibold text-slate-500">
                              Cost {formatCurrency(lineCost, sym)} • Profit{' '}
                              <span
                                className={
                                  lineProfit >= 0
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-red-600'
                                }
                              >
                                {lineProfit >= 0 ? '+' : ''}
                                {formatCurrency(lineProfit, sym)}
                              </span>
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="block text-[10px] font-bold uppercase text-slate-500">
                            Line Total
                          </span>
                          <span className="tabular-nums text-sm font-black text-emerald-700 dark:text-emerald-400">
                            {formatCurrency(lineTotal, sym)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Quick Summary Strip at bottom of Items step */}
            {form.lineItems.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex justify-between font-semibold text-slate-600 dark:text-slate-300">
                  <span>Materials</span>
                  <span className="tabular-nums">
                    {formatCurrency(totals.materialSubtotal, sym)}
                  </span>
                </div>
                <div className="mt-1 flex justify-between font-semibold text-slate-600 dark:text-slate-300">
                  <span>Labor</span>
                  <span className="tabular-nums">
                    {formatCurrency(totals.laborSubtotal, sym)}
                  </span>
                </div>
                <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-sm font-black text-slate-900 dark:border-slate-700 dark:text-white">
                  <span>Subtotal</span>
                  <span className="tabular-nums">
                    {formatCurrency(totals.subtotal, sym)}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: SITE PHOTOS */}
        {step === 2 && (
          <div className="space-y-4">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                void handlePhotoFiles(e.target.files)
                e.target.value = ''
              }}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handlePhotoFiles(e.target.files)
                e.target.value = ''
              }}
            />

            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Attach Site Photos (Offline IndexedDB)
                </h2>
                <span
                  className={`tabular-nums rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                    entitlement.isPro
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300'
                  }`}
                >
                  {entitlement.isPro
                    ? `${photos.length} attached • Pro`
                    : `${photos.length}/${FREE_TIER_LIMITS.MAX_PHOTOS_PER_QUOTE} Free`}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Compressed client-side via HTML5 Canvas to{' '}
                <strong>max 1024px width, JPEG 0.72</strong> for fast offline storage on low-RAM Android devices.
              </p>

              <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={compressing}
                  onClick={() => {
                    if (
                      !entitlementService.canAddPhotoToQuote(photos.length)
                    ) {
                      openPaywall(
                        `Free plan allows ${FREE_TIER_LIMITS.MAX_PHOTOS_PER_QUOTE} site photo per quote`,
                      )
                      return
                    }
                    setDisclosureKind('camera')
                  }}
                  className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl bg-slate-900 px-3 text-xs font-extrabold text-white active:scale-[0.98] disabled:opacity-60 dark:bg-emerald-600"
                >
                  <Camera className="h-5 w-5" />
                  {compressing ? 'Compressing…' : 'Take Photo'}
                </button>
                <button
                  type="button"
                  disabled={compressing}
                  onClick={() => {
                    if (
                      !entitlementService.canAddPhotoToQuote(photos.length)
                    ) {
                      openPaywall(
                        `Free plan allows ${FREE_TIER_LIMITS.MAX_PHOTOS_PER_QUOTE} site photo per quote`,
                      )
                      return
                    }
                    setDisclosureKind('photos')
                  }}
                  className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-extrabold text-slate-900 active:scale-[0.98] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <ImagePlus className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  From Gallery
                </button>
              </div>
            </section>

            {photos.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  No site photos attached
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Capture existing panels, pipework, or access points to attach to this quote.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <button
                      type="button"
                      onClick={() => setZoomPhoto(photo)}
                      className="relative block h-44 w-full overflow-hidden bg-slate-200"
                    >
                      <img
                        src={photo.dataUrl}
                        alt={photo.caption || photo.fileName}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-2 left-2 rounded-lg bg-slate-900/75 px-2 py-0.5 text-[10px] font-bold text-white">
                        {photo.width}×{photo.height} • {formatBytes(photo.sizeBytes)}
                      </span>
                    </button>
                    <div className="flex items-center gap-2 p-2.5">
                      <input
                        type="text"
                        value={photo.caption ?? ''}
                        onChange={(e) => updatePhotoCaption(photo.id, e.target.value)}
                        placeholder="Add caption (e.g. Existing panel)"
                        className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => removePhoto(photo.id)}
                        aria-label="Remove photo"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 4: REVIEW, MATH & CLIENT E-SIGNATURE */}
        {step === 3 && (
          <div className="space-y-4">
            {/* Private "Your Profit & Margin" Summary Bar — NEVER printed */}
            <ProfitMarginBar
              totalCost={totals.totalCost}
              clientTotal={totals.taxableAmount}
              estimatedProfit={totals.estimatedProfit}
              marginPercent={totals.marginPercent}
              currencySymbol={sym}
              visible={settings.showInternalMargin}
              onToggleVisibility={() =>
                updateSettings({
                  showInternalMargin: !settings.showInternalMargin,
                })
              }
            />

            {/* Client-facing Preview & Math Controls */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-3 bg-slate-900 p-4 text-white">
                <div className="flex min-w-0 items-center gap-3">
                  {logoAsset && (
                    <img
                      src={logoAsset.dataUrl}
                      alt="Logo"
                      className="h-11 w-11 shrink-0 rounded-lg bg-white object-contain p-0.5"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black">
                      {profile.companyName || 'QuoteSnap'}
                    </p>
                    {profile.taxId && (
                      <p className="truncate text-[11px] text-slate-300">
                        {profile.taxLabel || 'Tax'} ID: {profile.taxId}
                      </p>
                    )}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="tabular-nums text-xs font-extrabold text-emerald-400">
                    {form.quoteNumber}
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Issued {formatShortDate(form.issueDate)}
                  </p>
                </div>
              </div>

              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-base font-extrabold text-slate-900 dark:text-white">
                      {form.title || 'Untitled Job'}
                    </p>
                    <p className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {form.clientName || 'No client name'}
                      {form.siteAddress ? ` • ${form.siteAddress}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Valid {form.validityDays}d
                  </span>
                </div>

                <div className="divide-y divide-slate-100 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-700">
                  {form.lineItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900 dark:text-white">
                          {item.name || '(Unnamed item)'}
                        </p>
                        <p className="tabular-nums text-slate-500">
                          {item.type === 'labor' ? 'Labor' : 'Material'} • {item.qty}{' '}
                          {item.unit} × {formatCurrency(item.clientPrice, sym)}
                        </p>
                      </div>
                      <span className="tabular-nums shrink-0 font-extrabold text-slate-900 dark:text-white">
                        {formatCurrency(calculateLineTotal(item), sym)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Discount (Flat or %) & Tax/GST/VAT Controls */}
                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-[1fr_7.5rem]">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        Discount
                      </span>
                      <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 dark:border-slate-600">
                        {(
                          [
                            { id: 'flat', label: `Flat (${sym})` },
                            { id: 'percent', label: '%' },
                          ] as const
                        ).map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                discountType: mode.id,
                                discountValue:
                                  mode.id === 'percent'
                                    ? Math.min(100, prev.discountValue)
                                    : prev.discountValue,
                              }))
                            }
                            className={`min-h-7 px-2.5 text-[10px] font-extrabold ${
                              form.discountType === mode.id
                                ? 'bg-slate-900 text-white dark:bg-emerald-600'
                                : 'bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="number"
                      inputMode="decimal"
                      step={form.discountType === 'percent' ? '0.5' : '0.01'}
                      min="0"
                      max={form.discountType === 'percent' ? '100' : undefined}
                      value={form.discountValue}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          discountValue: Math.max(
                            0,
                            Number.parseFloat(e.target.value) || 0,
                          ),
                        }))
                      }
                      aria-label="Discount value"
                      className="tabular-nums min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <label className="block">
                    <span className="mb-1 flex min-h-7 items-center text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {profile.taxLabel || 'Tax'} %
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min="0"
                      max="100"
                      value={form.taxPercent}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          taxPercent: Math.max(
                            0,
                            Math.min(100, Number.parseFloat(e.target.value) || 0),
                          ),
                        }))
                      }
                      className="tabular-nums min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </label>
                </div>

                {/* Auto-Calculated Totals */}
                <div className="space-y-1.5 rounded-xl bg-slate-50 p-3.5 text-sm dark:bg-slate-800/70">
                  <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      Materials {formatCurrency(totals.materialSubtotal, sym)} • Labor{' '}
                      {formatCurrency(totals.laborSubtotal, sym)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-700 dark:text-slate-200">
                    <span>Subtotal ({form.lineItems.length} items)</span>
                    <span className="tabular-nums font-bold">
                      {formatCurrency(totals.subtotal, sym)}
                    </span>
                  </div>
                  {totals.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>
                        {formatDiscountLabel(form.discountType, form.discountValue)}
                      </span>
                      <span className="tabular-nums font-bold">
                        -{formatCurrency(totals.discountAmount, sym)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-700 dark:text-slate-200">
                    <span>
                      {profile.taxLabel || 'Tax'} ({formatPercent(form.taxPercent)})
                    </span>
                    <span className="tabular-nums font-bold">
                      {formatCurrency(totals.taxAmount, sym)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-slate-300 pt-2 dark:border-slate-600">
                    <span className="text-base font-black text-slate-900 dark:text-white">
                      Grand Total
                    </span>
                    <span className="tabular-nums text-2xl font-black text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(totals.total, sym)}
                    </span>
                  </div>
                </div>

                {photos.length > 0 && (
                  <p className="text-xs font-semibold text-slate-500">
                    {photos.length} compressed site{' '}
                    {photos.length === 1 ? 'photo' : 'photos'} (max 1024px JPEG) attached.
                  </p>
                )}
              </div>
            </section>

            {/* Client E-Signature Pad */}
            <SignaturePad
              signature={form.signature}
              defaultSignerName={form.clientName}
              onSave={(sig) => {
                setForm((prev) => ({
                  ...prev,
                  signature: sig,
                  status: prev.status === 'Draft' || prev.status === 'Sent' ? 'Approved' : prev.status,
                }))
                showToast('Client signature captured & ready to save', 'success')
              }}
              onClearSaved={() =>
                setForm((prev) => ({ ...prev, signature: undefined }))
              }
            />

            {/* Terms override */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Terms & Conditions Override (optional)
                </span>
                <textarea
                  rows={3}
                  value={form.termsOverride}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, termsOverride: e.target.value }))
                  }
                  placeholder={
                    profile.termsAndConditions ||
                    'Leave blank to use Business Profile default terms'
                  }
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>
            </section>
          </div>
        )}
      </div>

      {/* Sticky Footer Action Bar */}
      <div className="print-hide fixed bottom-[4.75rem] left-1/2 z-30 w-full max-w-lg -translate-x-1/2 border-t border-slate-300 bg-white/95 px-4 py-2.5 backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
        {step < 3 ? (
          <div className="flex items-center gap-3">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="flex min-h-12 shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 active:scale-95 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase text-slate-500">
                  Grand Total
                </span>
                <span className="tabular-nums text-base font-black text-slate-900 dark:text-white">
                  {formatCurrency(totals.total, sym)}
                </span>
              </div>
            )}

            {step > 0 && (
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase text-slate-500">
                  Grand Total ({form.lineItems.length})
                </span>
                <span className="tabular-nums text-sm font-black text-emerald-700 dark:text-emerald-400">
                  {formatCurrency(totals.total, sym)}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setStep((s) => Math.min(3, s + 1))}
              className="ml-auto flex min-h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-5 text-sm font-extrabold text-white active:scale-95 dark:bg-emerald-600"
            >
              Next: {STEPS[step + 1].label}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-[auto_1fr_1fr] gap-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              aria-label="Back to photos"
              className="flex min-h-12 w-12 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(form.isEdit ? undefined : 'Draft')}
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-900 active:scale-[0.98] disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              {saving ? 'Saving…' : form.isEdit ? 'Save Changes' : 'Save Draft'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void handleSave(form.signature ? 'Approved' : 'Sent')
              }
              className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white active:scale-[0.98] disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              {form.signature ? 'Save & Approve' : 'Save & Sent'}
            </button>
          </div>
        )}
      </div>

      <RateBookPickerModal
        open={pickerOpen}
        items={rateBook}
        currencySymbol={sym}
        onPick={addRateBookItem}
        onClose={() => setPickerOpen(false)}
      />

      {zoomPhoto && (
        <div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-slate-950/95 p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setZoomPhoto(null)}
            aria-label="Close photo"
            className="mb-3 ml-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800 text-white"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={zoomPhoto.dataUrl}
            alt={zoomPhoto.caption || zoomPhoto.fileName}
            className="max-h-[80vh] max-w-full rounded-xl object-contain"
          />
        </div>
      )}

      <ProminentDisclosureModal
        permission={disclosureKind}
        onNotNow={() => setDisclosureKind(null)}
        onContinue={() => {
          const kind = disclosureKind
          setDisclosureKind(null)
          if (kind === 'camera') cameraInputRef.current?.click()
          else if (kind === 'photos') galleryInputRef.current?.click()
        }}
      />

      <ConfirmModal
        open={confirmReset}
        title="Discard current draft?"
        message="Unsaved changes in this quote builder will be cleared."
        confirmLabel="Discard"
        destructive
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false)
          resetBuilder()
        }}
      />
    </div>
  )
}
