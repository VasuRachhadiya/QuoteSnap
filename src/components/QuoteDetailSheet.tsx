import { useEffect, useState } from 'react'
import {
  Check,
  Copy,
  Crown,
  Download,
  Edit3,
  FileCheck2,
  Hammer,
  Loader2,
  MapPin,
  PenTool,
  Phone,
  Printer,
  Share2,
  Trash2,
  Wrench,
  X,
  ZoomIn,
} from 'lucide-react'
import { listPhotosForQuote } from '../db/repositories.ts'
import type {
  BusinessProfile,
  LogoAsset,
  PhotoAttachment,
  Quote,
  QuoteStatus,
} from '../types/models.ts'
import { QUOTE_STATUSES } from '../types/models.ts'
import {
  calculateLineTotal,
  formatCurrency,
  formatDiscountLabel,
  formatPercent,
  formatQuoteShareText,
  formatShortDate,
} from '../utils/format.ts'
import { showInterstitialAfterPdfExport } from '../services/adMobService.ts'
import { ConfirmModal } from './ConfirmModal.tsx'
import { ProfitMarginBar } from './ProfitMarginBar.tsx'
import { StatusBadge } from './StatusBadge.tsx'

interface QuoteDetailSheetProps {
  quote: Quote | null
  profile: BusinessProfile
  logoAsset: LogoAsset | null
  showInternalMargin: boolean
  isPro: boolean
  onOpenPaywall: (reason?: string) => void
  onClose: () => void
  onUpdateStatus: (quoteId: string, status: QuoteStatus) => Promise<void>
  onConvertToInvoice: (quoteId: string) => Promise<Quote | null>
  onEdit: (quoteId: string) => void
  onDuplicate: (quoteId: string) => Promise<void>
  onDelete: (quoteId: string) => Promise<void>
  onToast: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

export function QuoteDetailSheet({
  quote,
  profile,
  logoAsset,
  showInternalMargin,
  isPro,
  onOpenPaywall,
  onClose,
  onUpdateStatus,
  onConvertToInvoice,
  onEdit,
  onDuplicate,
  onDelete,
  onToast,
}: QuoteDetailSheetProps) {
  const [photosState, setPhotosState] = useState<{
    quoteId: string
    rows: PhotoAttachment[]
  }>({ quoteId: '', rows: [] })
  const [zoomPhoto, setZoomPhoto] = useState<PhotoAttachment | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [pdfBusy, setPdfBusy] = useState<'share' | 'download' | null>(null)
  const [converting, setConverting] = useState(false)

  const activeQuoteId = quote?.id ?? null

  useEffect(() => {
    if (!activeQuoteId) return
    let active = true
    listPhotosForQuote(activeQuoteId)
      .then((rows) => {
        if (active) setPhotosState({ quoteId: activeQuoteId, rows })
      })
      .catch(() => {
        if (active) setPhotosState({ quoteId: activeQuoteId, rows: [] })
      })
    return () => {
      active = false
    }
  }, [activeQuoteId])

  if (!quote) return null

  const loadingPhotos = photosState.quoteId !== quote.id
  const photos = loadingPhotos ? [] : photosState.rows

  const sym = profile.currencySymbol || '$'
  const terms = quote.termsOverride?.trim() || profile.termsAndConditions
  const taxable = Math.max(0, quote.subtotal - quote.discountAmount)
  const marginPct =
    taxable > 0 ? Math.round((quote.estimatedProfit / taxable) * 1000) / 10 : 0

  const isInvoice = quote.documentMode === 'invoice'
  const canConvertToInvoice = quote.status === 'Approved' && !isInvoice

  const handleSharePdf = async () => {
    setPdfBusy('share')
    try {
      const [freshPhotos, { generateQuotePdf }, { shareOrDownloadPdf }] =
        await Promise.all([
          listPhotosForQuote(quote.id),
          import('../utils/pdfGenerator.ts'),
          import('../utils/pdfShare.ts'),
        ])
      const { doc, fileName } = generateQuotePdf({
        quote,
        profile,
        logoAsset,
        photos: freshPhotos,
        isPro,
      })
      const result = await shareOrDownloadPdf(
        doc,
        fileName,
        quote,
        profile.companyName,
      )
      if (result === 'downloaded') {
        onToast(`Saved ${fileName} (desktop fallback)`, 'success')
      } else if (result === 'shared-native') {
        onToast(`Opened share sheet for ${fileName}`, 'success')
      }
      void showInterstitialAfterPdfExport(isPro)
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Unable to generate or share PDF.',
        'error',
      )
    } finally {
      setPdfBusy(null)
    }
  }

  const handleDownloadPdf = async () => {
    setPdfBusy('download')
    try {
      const [freshPhotos, { generateQuotePdf }, { downloadPdfInBrowser }] =
        await Promise.all([
          listPhotosForQuote(quote.id),
          import('../utils/pdfGenerator.ts'),
          import('../utils/pdfShare.ts'),
        ])
      const { doc, fileName } = generateQuotePdf({
        quote,
        profile,
        logoAsset,
        photos: freshPhotos,
        isPro,
      })
      await downloadPdfInBrowser(doc, fileName)
      onToast(`Downloaded ${fileName}`, 'success')
      void showInterstitialAfterPdfExport(isPro)
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Unable to generate PDF.',
        'error',
      )
    } finally {
      setPdfBusy(null)
    }
  }

  const handleConvertClick = async () => {
    if (!isPro) {
      onOpenPaywall('Convert Approved Quotes to Invoices')
      return
    }
    setConverting(true)
    try {
      await onConvertToInvoice(quote.id)
    } finally {
      setConverting(false)
    }
  }

  const handleShareText = async () => {
    const summary = formatQuoteShareText(quote, profile)
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Quote ${quote.quoteNumber}`,
          text: summary,
        })
        return
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(summary)
      onToast('Quote summary copied to clipboard', 'success')
    } catch {
      onToast('Unable to share on this device', 'error')
    }
  }

  const handlePrintPdf = () => {
    window.print()
  }

  return (
    <>
      {/* Interactive Sheet */}
      <div
        className="print-hide animate-fade-in fixed inset-0 z-50 flex flex-col bg-slate-950/60 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label={`Quote ${quote.quoteNumber}`}
      >
        <div className="mx-auto flex h-full w-full max-w-lg flex-col bg-slate-100 dark:bg-slate-950">
          {/* Header */}
          <header className="safe-top flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-3.5 text-white">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="tabular-nums text-xs font-extrabold tracking-wider text-emerald-400">
                  {quote.quoteNumber}
                </span>
                {isInvoice && (
                  <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-black uppercase text-white">
                    Invoice
                  </span>
                )}
                <StatusBadge status={quote.status} size="xs" />
              </div>
              {isInvoice && quote.sourceQuoteNumber && (
                <p className="mt-0.5 text-[10px] font-semibold text-indigo-300">
                  Converted from {quote.sourceQuoteNumber}
                </p>
              )}
              <h2 className="mt-0.5 truncate text-base font-extrabold">
                {quote.title || quote.clientName || 'Untitled Quote'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quote details"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-200 active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </header>

          {/* Body */}
          <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-8 pt-4">
            {/* Status Quick Switcher */}
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Update Status (1-Tap)
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {QUOTE_STATUSES.map((status) => {
                  const active = quote.status === status
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => {
                        if (!active) void onUpdateStatus(quote.id, status)
                      }}
                      className={`flex min-h-11 items-center justify-center gap-1 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                        active
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                      {status}
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Primary PDF & Share Workflow */}
            <section className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={pdfBusy !== null}
                  onClick={() => void handleSharePdf()}
                  className="flex min-h-13 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-extrabold text-white shadow-sm active:scale-[0.98] disabled:opacity-60"
                >
                  {pdfBusy === 'share' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Share2 className="h-4 w-4" />
                  )}
                  {pdfBusy === 'share' ? 'Building…' : 'Share PDF'}
                </button>
                <button
                  type="button"
                  disabled={pdfBusy !== null}
                  onClick={() => void handleDownloadPdf()}
                  className="flex min-h-13 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-extrabold text-white active:scale-[0.98] disabled:opacity-60 dark:bg-slate-800"
                >
                  {pdfBusy === 'download' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4 text-emerald-400" />
                  )}
                  Download PDF
                </button>
              </div>

              <div className="flex items-center justify-between px-1 text-[11px]">
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  {isPro
                    ? 'Pro PDF: Logo included • No watermark'
                    : 'Free PDF: Includes "Created with QuoteSnap" footer'}
                </span>
                {!isPro && (
                  <button
                    type="button"
                    onClick={() => onOpenPaywall('Remove PDF Watermark & Add Logo')}
                    className="inline-flex items-center gap-1 font-extrabold text-amber-700 dark:text-amber-400"
                  >
                    <Crown className="h-3 w-3" />
                    Upgrade
                  </button>
                )}
              </div>

              {/* 1-Tap Quote-to-Invoice Conversion (Pro) on Approved Quotes */}
              {canConvertToInvoice && (
                <button
                  type="button"
                  disabled={converting}
                  onClick={() => void handleConvertClick()}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-indigo-500/50 bg-indigo-600 px-4 text-sm font-extrabold text-white shadow-sm active:scale-[0.98] disabled:opacity-60"
                >
                  {converting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileCheck2 className="h-4 w-4" />
                  )}
                  Convert to Invoice (INV-)
                  {!isPro && (
                    <span className="ml-1 inline-flex items-center gap-0.5 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase text-slate-950">
                      <Crown className="h-2.5 w-2.5" />
                      Pro
                    </span>
                  )}
                </button>
              )}

              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onEdit(quote.id)
                  }}
                  className="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-300 bg-white px-2 text-[10px] font-bold text-slate-800 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Edit3 className="h-4 w-4" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-300 bg-white px-2 text-[10px] font-bold text-slate-800 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Printer className="h-4 w-4" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareText()}
                  className="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-300 bg-white px-2 text-[10px] font-bold text-slate-800 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Share2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Text
                </button>
                <button
                  type="button"
                  onClick={() => void onDuplicate(quote.id)}
                  className="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-300 bg-white px-2 text-[10px] font-bold text-slate-800 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Copy className="h-4 w-4" />
                  Copy
                </button>
              </div>
            </section>

            {/* Client & Job Card */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Client
                  </p>
                  <p className="mt-0.5 text-base font-extrabold text-slate-900 dark:text-white">
                    {quote.clientName || 'No client name'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Valid Until
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    {formatShortDate(quote.validUntil)}
                  </p>
                </div>
              </div>

              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-sm dark:border-slate-800">
                {quote.clientPhone && (
                  <a
                    href={`tel:${quote.clientPhone.replace(/[^+\d]/g, '')}`}
                    className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400"
                  >
                    <Phone className="h-4 w-4 shrink-0" />
                    {quote.clientPhone}
                  </a>
                )}
                {quote.siteAddress && (
                  <p className="flex items-start gap-2 text-slate-700 dark:text-slate-300">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    {quote.siteAddress}
                  </p>
                )}
                {quote.scopeNotes && (
                  <p className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                    {quote.scopeNotes}
                  </p>
                )}
              </div>
            </section>

            {/* Line Items Breakdown */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Line Items ({quote.lineItems.length})
                </p>
                <span className="text-[11px] font-semibold text-slate-500">
                  Issued {formatShortDate(quote.issueDate || quote.createdAt)} • Valid {quote.validityDays ?? 30}d
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {quote.lineItems.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            item.type === 'labor'
                              ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300'
                              : 'bg-sky-100 text-sky-900 dark:bg-sky-950/70 dark:text-sky-300'
                          }`}
                        >
                          {item.type === 'labor' ? (
                            <Wrench className="h-2.5 w-2.5" />
                          ) : (
                            <Hammer className="h-2.5 w-2.5" />
                          )}
                          {item.type}
                        </span>
                        <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {item.name}
                        </span>
                      </div>
                      <p className="tabular-nums mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.qty} {item.unit} × {formatCurrency(item.clientPrice, sym)}
                        {showInternalMargin && (
                          <span className="ml-2 text-slate-400 dark:text-slate-500">
                            (Cost {formatCurrency(item.unitCost, sym)}, +{formatPercent(item.markupPercent)})
                          </span>
                        )}
                      </p>
                    </div>
                    <span className="tabular-nums shrink-0 text-sm font-extrabold text-slate-900 dark:text-white">
                      {formatCurrency(calculateLineTotal(item), sym)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="mt-3 space-y-1.5 border-t-2 border-slate-200 pt-3 text-sm dark:border-slate-700">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-semibold">
                    {formatCurrency(quote.subtotal, sym)}
                  </span>
                </div>
                {quote.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>
                      {formatDiscountLabel(quote.discountType, quote.discountValue)}
                    </span>
                    <span className="tabular-nums font-semibold">
                      -{formatCurrency(quote.discountAmount, sym)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>
                    {profile.taxLabel || 'Tax'} ({formatPercent(quote.taxPercent)})
                  </span>
                  <span className="tabular-nums font-semibold">
                    {formatCurrency(quote.taxAmount, sym)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-t border-slate-200 pt-2 dark:border-slate-700">
                  <span className="text-base font-extrabold text-slate-900 dark:text-white">
                    Grand Total
                  </span>
                  <span className="tabular-nums text-xl font-black text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(quote.total, sym)}
                  </span>
                </div>
              </div>
            </section>

            {/* Private Profit & Margin Bar (Strictly NEVER printed) */}
            <ProfitMarginBar
              totalCost={quote.totalCost}
              clientTotal={taxable}
              estimatedProfit={quote.estimatedProfit}
              marginPercent={marginPct}
              currencySymbol={sym}
              visible={showInternalMargin}
            />

            {/* Client E-Signature Preview */}
            {quote.signature && (
              <section className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/60 p-4 dark:border-emerald-700/60 dark:bg-emerald-950/30">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                  <PenTool className="h-4 w-4" />
                  <p className="text-[11px] font-extrabold uppercase tracking-wider">
                    Client E-Signature Approval
                  </p>
                </div>
                <div className="mt-2.5 overflow-hidden rounded-xl border border-emerald-200 bg-white p-2">
                  <img
                    src={quote.signature.dataUrl}
                    alt={`Signature by ${quote.signature.signedByName}`}
                    className="mx-auto max-h-20 w-auto object-contain"
                  />
                </div>
                <p className="mt-1.5 text-center text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                  Signed by {quote.signature.signedByName} on{' '}
                  {formatShortDate(quote.signature.signedAt)}
                </p>
              </section>
            )}

            {/* Site Photos */}
            {(loadingPhotos || photos.length > 0) && (
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <p className="mb-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Site Photos ({photos.length})
                </p>
                {loadingPhotos ? (
                  <p className="text-xs text-slate-500">Loading offline photos…</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {photos.map((photo) => (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => setZoomPhoto(photo)}
                        className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700"
                      >
                        <img
                          src={photo.dataUrl}
                          alt={photo.caption || photo.fileName}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute right-1.5 bottom-1.5 rounded-lg bg-slate-900/75 p-1 text-white">
                          <ZoomIn className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Terms */}
            {terms && (
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Terms & Conditions
                </p>
                <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {terms}
                </p>
              </section>
            )}

            {/* Delete */}
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 text-sm font-bold text-red-700 active:scale-[0.98] dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300"
            >
              <Trash2 className="h-4 w-4" />
              Delete Quote
            </button>
          </div>
        </div>
      </div>

      {/* Print / PDF Representation */}
      <article className="print-only print-container text-slate-900">
        <div className="flex items-start justify-between border-b-2 border-slate-900 pb-5">
          <div className="flex items-start gap-4">
            {isPro && logoAsset && (
              <img
                src={logoAsset.dataUrl}
                alt="Company logo"
                className="h-16 w-16 rounded-lg object-contain"
              />
            )}
            <div>
              <h1 className="text-2xl font-black text-slate-900">
                {profile.companyName || 'QuoteSnap'}
              </h1>
              {profile.address && (
                <p className="mt-1 text-xs text-slate-600">{profile.address}</p>
              )}
              <p className="text-xs text-slate-600">
                {[profile.phone, profile.email].filter(Boolean).join(' • ')}
              </p>
              {profile.taxId && (
                <p className="mt-0.5 text-xs font-semibold text-slate-700">
                  {profile.taxLabel || 'Tax'} ID: {profile.taxId}
                </p>
              )}
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              {isInvoice ? 'INVOICE' : 'ESTIMATE / QUOTE'}
            </p>
            <p className="tabular-nums text-xl font-black">{quote.quoteNumber}</p>
            <p className="mt-1 text-xs text-slate-600">
              Issued: {formatShortDate(quote.issueDate || quote.createdAt)}
            </p>
            <p className="text-xs text-slate-600">
              Valid until: {formatShortDate(quote.validUntil)}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Prepared For
            </p>
            <p className="mt-1 text-base font-bold">{quote.clientName}</p>
            {quote.clientPhone && (
              <p className="text-xs text-slate-700">{quote.clientPhone}</p>
            )}
            {quote.clientEmail && (
              <p className="text-xs text-slate-700">{quote.clientEmail}</p>
            )}
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Job & Site
            </p>
            <p className="mt-1 text-base font-bold">{quote.title}</p>
            {quote.siteAddress && (
              <p className="text-xs text-slate-700">{quote.siteAddress}</p>
            )}
          </div>
        </div>

        {quote.scopeNotes && (
          <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
            <span className="font-bold text-slate-900">Scope: </span>
            {quote.scopeNotes}
          </div>
        )}

        <table className="mt-6 w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b-2 border-slate-900 bg-slate-100">
              <th className="px-3 py-2 font-bold">Type</th>
              <th className="px-3 py-2 font-bold">Description</th>
              <th className="px-3 py-2 text-right font-bold">Qty</th>
              <th className="px-3 py-2 text-right font-bold">Unit Price</th>
              <th className="px-3 py-2 text-right font-bold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {quote.lineItems.map((item) => (
              <tr key={item.id} className="border-b border-slate-200">
                <td className="px-3 py-2 uppercase text-slate-600">{item.type}</td>
                <td className="px-3 py-2 font-semibold">{item.name}</td>
                <td className="tabular-nums px-3 py-2 text-right">
                  {item.qty} {item.unit}
                </td>
                <td className="tabular-nums px-3 py-2 text-right">
                  {formatCurrency(item.clientPrice, sym)}
                </td>
                <td className="tabular-nums px-3 py-2 text-right font-bold">
                  {formatCurrency(calculateLineTotal(item), sym)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="print-avoid-break mt-5 flex justify-end">
          <div className="w-64 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span className="tabular-nums font-semibold">
                {formatCurrency(quote.subtotal, sym)}
              </span>
            </div>
            {quote.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>
                  {formatDiscountLabel(quote.discountType, quote.discountValue)}
                </span>
                <span className="tabular-nums font-semibold">
                  -{formatCurrency(quote.discountAmount, sym)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-600">
                {profile.taxLabel || 'Tax'} ({formatPercent(quote.taxPercent)})
              </span>
              <span className="tabular-nums font-semibold">
                {formatCurrency(quote.taxAmount, sym)}
              </span>
            </div>
            <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-base font-black">
              <span>TOTAL</span>
              <span className="tabular-nums">{formatCurrency(quote.total, sym)}</span>
            </div>
          </div>
        </div>

        {photos.length > 0 && (
          <div className="print-avoid-break mt-6">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              Site Photos
            </p>
            <div className="grid grid-cols-3 gap-3">
              {photos.map((photo) => (
                <figure key={photo.id} className="overflow-hidden rounded border border-slate-200">
                  <img
                    src={photo.dataUrl}
                    alt={photo.caption || photo.fileName}
                    className="h-32 w-full object-cover"
                  />
                  {photo.caption && (
                    <figcaption className="px-2 py-1 text-[10px] text-slate-600">
                      {photo.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </div>
        )}

        {quote.signature && (
          <div className="print-avoid-break mt-6 rounded-lg border border-slate-300 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Client Acceptance & Signature
            </p>
            <div className="mt-2 flex items-end justify-between gap-6">
              <div className="flex-1">
                <img
                  src={quote.signature.dataUrl}
                  alt={`Signature by ${quote.signature.signedByName}`}
                  className="max-h-16 w-auto object-contain"
                />
                <div className="mt-1 border-t border-slate-400 pt-1 text-[11px] text-slate-700">
                  Signed by <span className="font-bold">{quote.signature.signedByName}</span>
                </div>
              </div>
              <div className="text-right text-[11px] text-slate-600">
                <p className="font-bold text-slate-800">Date</p>
                <p>{formatShortDate(quote.signature.signedAt)}</p>
              </div>
            </div>
          </div>
        )}

        {terms && (
          <div className="print-avoid-break mt-6 border-t border-slate-300 pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Terms & Conditions
            </p>
            <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-slate-700">
              {terms}
            </p>
          </div>
        )}
        {!isPro && (
          <p className="mt-8 border-t border-slate-200 pt-2 text-center text-[10px] text-slate-400">
            Created with QuoteSnap
          </p>
        )}
      </article>

      {/* Lightbox */}
      {zoomPhoto && (
        <div
          className="print-hide fixed inset-0 z-[60] flex flex-col items-center justify-center bg-slate-950/95 p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setZoomPhoto(null)}
            aria-label="Close photo preview"
            className="mb-3 ml-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800 text-white"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={zoomPhoto.dataUrl}
            alt={zoomPhoto.caption || zoomPhoto.fileName}
            className="max-h-[78vh] max-w-full rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          {zoomPhoto.caption && (
            <p className="mt-3 text-center text-sm font-medium text-slate-200">
              {zoomPhoto.caption}
            </p>
          )}
        </div>
      )}

      <ConfirmModal
        open={confirmDelete}
        title={`Delete ${quote.quoteNumber}?`}
        message="This removes the quote and all attached site photos permanently from local storage."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false)
          onClose()
          void onDelete(quote.id)
        }}
      />
    </>
  )
}
