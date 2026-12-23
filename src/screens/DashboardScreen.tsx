import { useMemo, useState } from 'react'
import {
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  HardDrive,
  PenTool,
  Plus,
  Search,
  TrendingUp,
  X,
} from 'lucide-react'
import { FREE_TIER_LIMITS } from '../config.ts'
import { QuoteDetailSheet } from '../components/QuoteDetailSheet.tsx'
import { StatusBadge } from '../components/StatusBadge.tsx'
import { useApp } from '../state/AppContext.tsx'
import type { Quote, QuoteStatus } from '../types/models.ts'
import { QUOTE_STATUSES } from '../types/models.ts'
import {
  formatCompactCurrency,
  formatCurrency,
  formatShortDate,
  isInCurrentMonth,
} from '../utils/format.ts'

export function DashboardScreen() {
  const {
    quotes,
    profile,
    logoAsset,
    settings,
    entitlement,
    openPaywall,
    openNewQuote,
    openEditQuote,
    updateQuoteStatus,
    convertQuoteToInvoice,
    duplicateQuote,
    deleteQuote,
    showToast,
  } = useApp()

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | QuoteStatus>('All')
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(null)
  const [now] = useState(() => new Date())

  const sym = profile.currencySymbol || '$'

  const summary = useMemo(() => {
    let monthTotal = 0
    let monthCount = 0
    let approvedValue = 0
    let approvedCount = 0
    let invoicedValue = 0
    let pendingCount = 0
    let pendingValue = 0

    for (const q of quotes) {
      if (isInCurrentMonth(q.issueDate || q.createdAt, now)) {
        monthTotal += q.total
        monthCount += 1
      }
      if (q.status === 'Approved') {
        approvedValue += q.total
        approvedCount += 1
      } else if (q.status === 'Invoiced') {
        invoicedValue += q.total
      } else if (q.status === 'Draft' || q.status === 'Sent') {
        pendingCount += 1
        pendingValue += q.total
      }
    }

    return {
      monthTotal,
      monthCount,
      approvedValue,
      approvedCount,
      invoicedValue,
      pendingCount,
      pendingValue,
    }
  }, [now, quotes])

  const statusCounts = useMemo(() => {
    const counts: Record<'All' | QuoteStatus, number> = {
      All: quotes.length,
      Draft: 0,
      Sent: 0,
      Approved: 0,
      Invoiced: 0,
    }
    for (const q of quotes) {
      counts[q.status] += 1
    }
    return counts
  }, [quotes])

  const filteredQuotes = useMemo(() => {
    const q = query.trim().toLowerCase()
    return quotes.filter((quote) => {
      if (statusFilter !== 'All' && quote.status !== statusFilter) return false
      if (!q) return true
      return (
        quote.quoteNumber.toLowerCase().includes(q) ||
        quote.clientName.toLowerCase().includes(q) ||
        quote.title.toLowerCase().includes(q) ||
        quote.siteAddress.toLowerCase().includes(q) ||
        quote.lineItems.some((li) => li.name.toLowerCase().includes(q))
      )
    })
  }, [quotes, query, statusFilter])

  const selectedQuote: Quote | null = useMemo(
    () => quotes.find((q) => q.id === selectedQuoteId) ?? null,
    [quotes, selectedQuoteId],
  )

  const monthName = now.toLocaleDateString(undefined, { month: 'long' })

  return (
    <div className={entitlement.isPro ? 'pb-28' : 'pb-42'}>
      {/* Industrial Header */}
      <header className="safe-top bg-slate-900 px-4 pb-6 pt-4 text-white">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {logoAsset ? (
              <img
                src={logoAsset.dataUrl}
                alt="Company logo"
                className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-0.5 ring-1 ring-slate-700"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-inner">
                <FileText className="h-5 w-5" strokeWidth={2.5} />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-lg font-black tracking-tight">QuoteSnap</h1>
              <p className="truncate text-xs font-medium text-slate-300">
                {profile.companyName || 'Field Quoting Utility'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!entitlement.isPro && (
              <button
                type="button"
                onClick={() =>
                  openPaywall('Upgrade for Unlimited Quotes & No Ads')
                }
                className="tabular-nums rounded-full border border-amber-400/50 bg-amber-950/60 px-2 py-1 text-[10px] font-extrabold text-amber-300"
              >
                {quotes.length}/{FREE_TIER_LIMITS.MAX_QUOTES} Free
              </button>
            )}
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-950/80 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
              <HardDrive className="h-3 w-3" />
              Offline
            </span>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="mt-4 space-y-2.5">
          {/* Primary Hero Metric */}
          <div className="rounded-2xl border border-slate-700/80 bg-gradient-to-br from-slate-800 to-slate-800/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                Total Quoted • {monthName}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                <TrendingUp className="h-3 w-3" />
                {summary.monthCount} {summary.monthCount === 1 ? 'quote' : 'quotes'}
              </span>
            </div>
            <p className="tabular-nums mt-1.5 text-3xl font-black tracking-tight text-white">
              {formatCurrency(summary.monthTotal, sym)}
            </p>
          </div>

          {/* Two Secondary Metrics */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setStatusFilter('Approved')}
              className="rounded-2xl border border-emerald-500/30 bg-emerald-950/50 p-3.5 text-left transition-colors active:scale-[0.98]"
            >
              <div className="flex items-center justify-between text-emerald-300">
                <span className="text-[10px] font-extrabold uppercase tracking-wider">
                  Approved Value
                </span>
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              </div>
              <p className="tabular-nums mt-1.5 text-xl font-black text-white">
                {formatCompactCurrency(summary.approvedValue, sym)}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-emerald-200/80">
                {summary.approvedCount} approved
                {summary.invoicedValue > 0
                  ? ` • ${formatCompactCurrency(summary.invoicedValue, sym)} inv.`
                  : ''}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('Sent')}
              className="rounded-2xl border border-slate-700/80 bg-slate-800/80 p-3.5 text-left transition-colors active:scale-[0.98]"
            >
              <div className="flex items-center justify-between text-amber-300">
                <span className="text-[10px] font-extrabold uppercase tracking-wider">
                  Pending Count
                </span>
                <Clock className="h-4 w-4 shrink-0" />
              </div>
              <p className="tabular-nums mt-1.5 text-xl font-black text-white">
                {summary.pendingCount}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-300">
                {formatCompactCurrency(summary.pendingValue, sym)} Draft + Sent
              </p>
            </button>
          </div>
        </div>
      </header>

      {/* Search & Filter */}
      <div className="-mt-3 rounded-t-3xl bg-slate-100 px-4 pt-4 dark:bg-slate-950">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search quote #, client, job, or item…"
            aria-label="Search quotes"
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 text-sm font-medium text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {(['All', ...QUOTE_STATUSES] as const).map((status) => {
            const active = statusFilter === status
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-all active:scale-95 ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white shadow-xs dark:border-emerald-600 dark:bg-emerald-600'
                    : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <span>{status}</span>
                <span
                  className={`tabular-nums rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {statusCounts[status]}
                </span>
              </button>
            )
          })}
        </div>

        {/* Quotes List */}
        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {statusFilter === 'All' ? 'All Quotes' : `${statusFilter} Quotes`} ({filteredQuotes.length})
            </h2>
            {(query || statusFilter !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setStatusFilter('All')
                }}
                className="text-xs font-bold text-emerald-700 dark:text-emerald-400"
              >
                Reset
              </button>
            )}
          </div>

          {filteredQuotes.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <FileText className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-base font-extrabold text-slate-900 dark:text-white">
                {quotes.length === 0 ? 'No quotes saved yet' : 'No matching quotes'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {quotes.length === 0
                  ? 'Create your first field quote offline in under a minute.'
                  : 'Try clearing your search term or switching status filters.'}
              </p>
              {quotes.length === 0 && (
                <button
                  type="button"
                  onClick={() => openNewQuote()}
                  className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-extrabold text-white active:scale-95"
                >
                  <Plus className="h-5 w-5" />
                  Create First Quote
                </button>
              )}
            </div>
          ) : (
            filteredQuotes.map((quote) => (
              <button
                key={quote.id}
                type="button"
                onClick={() => setSelectedQuoteId(quote.id)}
                className="block w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-slate-300 active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="tabular-nums text-xs font-extrabold tracking-wide text-slate-500 dark:text-slate-400">
                      {quote.quoteNumber}
                    </span>
                    {quote.documentMode === 'invoice' && (
                      <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                        INV
                      </span>
                    )}
                    <StatusBadge status={quote.status} size="xs" />
                  </div>
                  <span className="tabular-nums shrink-0 text-base font-black text-slate-900 dark:text-white">
                    {formatCurrency(quote.total, sym)}
                  </span>
                </div>

                <h3 className="mt-2 truncate text-[15px] font-extrabold text-slate-900 dark:text-white">
                  {quote.title || 'Untitled Job'}
                </h3>
                <p className="mt-0.5 truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {quote.clientName || 'No client specified'}
                  {quote.siteAddress ? ` • ${quote.siteAddress}` : ''}
                </p>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <div className="flex items-center gap-2.5">
                    <span>{formatShortDate(quote.createdAt)}</span>
                    <span>•</span>
                    <span>
                      {quote.lineItems.length}{' '}
                      {quote.lineItems.length === 1 ? 'item' : 'items'}
                    </span>
                    {quote.photoIds.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                        <Camera className="h-3 w-3" />
                        {quote.photoIds.length}
                      </span>
                    )}
                    {quote.signature && (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                        <PenTool className="h-2.5 w-2.5" />
                        Signed
                      </span>
                    )}
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      <QuoteDetailSheet
        quote={selectedQuote}
        profile={profile}
        logoAsset={logoAsset}
        showInternalMargin={settings.showInternalMargin}
        isPro={entitlement.isPro}
        onOpenPaywall={openPaywall}
        onClose={() => setSelectedQuoteId(null)}
        onUpdateStatus={updateQuoteStatus}
        onConvertToInvoice={async (quoteId) => {
          const inv = await convertQuoteToInvoice(quoteId)
          if (inv) setSelectedQuoteId(inv.id)
          return inv
        }}
        onEdit={(quoteId) => openEditQuote(quoteId)}
        onDuplicate={async (quoteId) => {
          const clone = await duplicateQuote(quoteId)
          if (clone) setSelectedQuoteId(clone.id)
        }}
        onDelete={deleteQuote}
        onToast={showToast}
      />
    </div>
  )
}
