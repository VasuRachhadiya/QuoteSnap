import { useMemo, useState } from 'react'
import {
  Edit3,
  Hammer,
  Plus,
  Search,
  Star,
  Trash2,
  Wrench,
  X,
} from 'lucide-react'
import { FREE_TIER_LIMITS } from '../config.ts'
import { ConfirmModal } from '../components/ConfirmModal.tsx'
import { entitlementService } from '../services/entitlementService.ts'
import { useApp } from '../state/AppContext.tsx'
import type { LineItemType, RateBookItem } from '../types/models.ts'
import {
  calculateClientPrice,
  formatCurrency,
  formatPercent,
  generateId,
} from '../utils/format.ts'

const UNITS = ['ea', 'hr', 'day', 'm', 'ft', 'len', 'roll', 'lot'] as const

const CATEGORY_SUGGESTIONS = [
  'Electrical',
  'Plumbing',
  'Lighting',
  'Carpentry',
  'HVAC',
  'Service',
  'General',
  'Custom',
]

export function RateBookScreen() {
  const {
    rateBook,
    profile,
    settings,
    entitlement,
    openPaywall,
    saveRateBookItem,
    deleteRateBookItem,
    quickAddRateItemToQuote,
    showToast,
  } = useApp()

  const sym = profile.currencySymbol || '$'

  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | LineItemType>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('All')
  const [editingItem, setEditingItem] = useState<RateBookItem | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<RateBookItem | null>(null)

  // Modal form state
  const [formType, setFormType] = useState<LineItemType>('labor')
  const [formName, setFormName] = useState('')
  const [formCategory, setFormCategory] = useState('General')
  const [formUnit, setFormUnit] = useState('hr')
  const [formCost, setFormCost] = useState('0')
  const [formMarkup, setFormMarkup] = useState(String(profile.defaultMarkupPercent))
  const [formDefaultQty, setFormDefaultQty] = useState('1')
  const [formNotes, setFormNotes] = useState('')
  const [formFavorite, setFormFavorite] = useState(false)

  const counts = useMemo(() => {
    let labor = 0
    let material = 0
    for (const item of rateBook) {
      if (item.type === 'labor') labor += 1
      else material += 1
    }
    return { labor, material }
  }, [rateBook])

  const categories = useMemo(() => {
    const set = new Set<string>(['All'])
    for (const item of rateBook) {
      if (item.category.trim()) set.add(item.category.trim())
    }
    return Array.from(set)
  }, [rateBook])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rateBook.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.notes ?? '').toLowerCase().includes(q)
      )
    })
  }, [rateBook, query, typeFilter, categoryFilter])

  const openNewModal = (defaultType: LineItemType = 'labor') => {
    if (!entitlementService.canAddRateBookItem(rateBook.length)) {
      openPaywall(
        `Free plan limit reached (${FREE_TIER_LIMITS.MAX_RATE_BOOK_ITEMS} Rate Book items)`,
      )
      return
    }
    setEditingItem(null)
    setFormType(defaultType)
    setFormName('')
    setFormCategory('General')
    setFormUnit(defaultType === 'labor' ? 'hr' : 'ea')
    setFormCost('')
    setFormMarkup(String(profile.defaultMarkupPercent))
    setFormDefaultQty('1')
    setFormNotes('')
    setFormFavorite(false)
    setModalOpen(true)
  }

  const openEditModal = (item: RateBookItem) => {
    setEditingItem(item)
    setFormType(item.type)
    setFormName(item.name)
    setFormCategory(item.category)
    setFormUnit(item.unit)
    setFormCost(String(item.unitCost))
    setFormMarkup(String(item.markupPercent))
    setFormDefaultQty(String(item.defaultQty))
    setFormNotes(item.notes ?? '')
    setFormFavorite(Boolean(item.isFavorite))
    setModalOpen(true)
  }

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formName.trim()) {
      showToast('Item name is required', 'error')
      return
    }
    const now = new Date().toISOString()
    const item: RateBookItem = {
      id: editingItem?.id ?? generateId('rb'),
      type: formType,
      name: formName.trim(),
      category: formCategory.trim() || 'General',
      unit: formUnit.trim() || 'ea',
      unitCost: Math.max(0, Number.parseFloat(formCost) || 0),
      markupPercent: Math.max(0, Number.parseFloat(formMarkup) || 0),
      defaultQty: Math.max(0.25, Number.parseFloat(formDefaultQty) || 1),
      notes: formNotes.trim() || undefined,
      isFavorite: formFavorite,
      createdAt: editingItem?.createdAt ?? now,
      updatedAt: now,
    }
    await saveRateBookItem(item)
    setModalOpen(false)
    showToast(editingItem ? 'Rate updated' : 'Added to Rate Book', 'success')
  }

  const liveClientPrice = calculateClientPrice(
    Number.parseFloat(formCost) || 0,
    Number.parseFloat(formMarkup) || 0,
  )

  return (
    <div className={entitlement.isPro ? 'pb-28' : 'pb-42'}>
      <header className="safe-top bg-slate-900 px-4 pb-5 pt-4 text-white">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-black tracking-tight">Rate Book</h1>
            <p className="mt-0.5 text-xs font-medium text-slate-300">
              {counts.labor} labor rates • {counts.material} materials
              {!entitlement.isPro
                ? ` • ${rateBook.length}/${FREE_TIER_LIMITS.MAX_RATE_BOOK_ITEMS} Free`
                : ' • Unlimited'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openNewModal(typeFilter === 'material' ? 'material' : 'labor')}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-extrabold text-white shadow-sm active:scale-95"
          >
            <Plus className="h-4 w-4" strokeWidth={2.75} />
            New Rate
          </button>
        </div>
      </header>

      <div className="-mt-3 rounded-t-3xl bg-slate-100 px-4 pt-4 dark:bg-slate-950">
        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved labor or materials…"
            aria-label="Search rate book"
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 text-sm font-medium text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Type Segmented Toggle */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {(
            [
              { id: 'all', label: `All (${rateBook.length})` },
              { id: 'labor', label: `Labor (${counts.labor})` },
              { id: 'material', label: `Materials (${counts.material})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`min-h-11 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                typeFilter === tab.id
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-emerald-600 dark:bg-emerald-600'
                  : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Category Filter Chips */}
        {categories.length > 2 && (
          <div className="no-scrollbar -mx-4 mt-2.5 flex gap-1.5 overflow-x-auto px-4 pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-bold ${
                  categoryFilter === cat
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* List */}
        <div className="mt-4 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-extrabold text-slate-800 dark:text-white">
                {rateBook.length === 0 ? 'Rate book is empty' : 'No matching items'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Save frequently used labor rates and material costs for instant 1-tap quoting.
              </p>
              <button
                type="button"
                onClick={() => openNewModal('labor')}
                className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white"
              >
                <Plus className="h-4 w-4" />
                Add First Rate
              </button>
            </div>
          ) : (
            filtered.map((item) => {
              const clientPrice = calculateClientPrice(item.unitCost, item.markupPercent)
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                        item.type === 'labor'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                          : 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300'
                      }`}
                    >
                      {item.type === 'labor' ? (
                        <Wrench className="h-5 w-5" />
                      ) : (
                        <Hammer className="h-5 w-5" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                          {item.name}
                        </h3>
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {item.category} • {item.defaultQty} {item.unit} default
                      </p>
                      {item.notes && (
                        <p className="mt-1 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {item.notes}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="tabular-nums text-base font-black text-slate-900 dark:text-white">
                        {formatCurrency(clientPrice, sym)}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500">
                        /{item.unit}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    <div className="flex items-center gap-1">
                      {settings.showInternalMargin && (
                        <span className="tabular-nums mr-1 rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          Cost {formatCurrency(item.unitCost, sym)} +{formatPercent(item.markupPercent)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void saveRateBookItem({
                            ...item,
                            isFavorite: !item.isFavorite,
                          })
                        }
                        aria-label={item.isFavorite ? 'Remove favorite' : 'Favorite item'}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            item.isFavorite ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label="Edit rate"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        aria-label="Delete rate"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/60"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => quickAddRateItemToQuote(item)}
                      className="flex min-h-10 shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3.5 text-xs font-extrabold text-white active:scale-95"
                    >
                      <Plus className="h-4 w-4" strokeWidth={2.75} />
                      Quote
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingItem ? 'Edit Rate Book Item' : 'New Rate Book Item'}
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={(e) => void handleSaveModal(e)}
            onClick={(e) => e.stopPropagation()}
            className="animate-slide-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3.5 text-white rounded-t-3xl dark:border-slate-800">
              <h2 className="text-base font-extrabold">
                {editingItem ? 'Edit Rate Item' : 'New Rate Item'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3.5 p-4">
              <div className="grid grid-cols-2 gap-2">
                {(['labor', 'material'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setFormType(t)
                      if (!editingItem) setFormUnit(t === 'labor' ? 'hr' : 'ea')
                    }}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border text-xs font-extrabold uppercase ${
                      formType === t
                        ? t === 'labor'
                          ? 'border-amber-500 bg-amber-500 text-slate-950'
                          : 'border-sky-600 bg-sky-600 text-white'
                        : 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {t === 'labor' ? (
                      <Wrench className="h-4 w-4" />
                    ) : (
                      <Hammer className="h-4 w-4" />
                    )}
                    {t}
                  </button>
                ))}
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Name <span className="text-red-600">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Licensed Electrician or 20A Breaker"
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Category
                  </span>
                  <input
                    type="text"
                    list="qs-category-list"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <datalist id="qs-category-list">
                    {CATEGORY_SUGGESTIONS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Unit
                  </span>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    Unit Cost ({sym})
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={formCost}
                    onChange={(e) => setFormCost(e.target.value)}
                    className="tabular-nums min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    Markup %
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min="0"
                    value={formMarkup}
                    onChange={(e) => setFormMarkup(e.target.value)}
                    className="tabular-nums min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    Default Qty
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0.25"
                    value={formDefaultQty}
                    onChange={(e) => setFormDefaultQty(e.target.value)}
                    className="tabular-nums min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </label>
              </div>

              {/* Live Client Price Preview */}
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-900 dark:bg-emerald-950/50">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                  Client Price / {formUnit}
                </span>
                <span className="tabular-nums text-lg font-black text-emerald-700 dark:text-emerald-400">
                  {formatCurrency(liveClientPrice, sym)}
                </span>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Notes (optional)
                </span>
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Specs, SKU, or field note"
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <button
                type="button"
                onClick={() => setFormFavorite((v) => !v)}
                className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border text-xs font-bold ${
                  formFavorite
                    ? 'border-amber-400 bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Star className={`h-4 w-4 ${formFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
                {formFavorite ? 'Pinned as Favorite' : 'Pin as Favorite'}
              </button>

              <div className="safe-bottom pt-2">
                <button
                  type="submit"
                  className="min-h-12 w-full rounded-xl bg-emerald-600 text-sm font-extrabold text-white active:scale-[0.98]"
                >
                  {editingItem ? 'Save Changes' : 'Add to Rate Book'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Remove "${deleteTarget?.name ?? ''}"?`}
        message="Existing quotes keep their saved prices; only the reusable Rate Book entry is removed."
        confirmLabel="Remove"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void deleteRateBookItem(deleteTarget.id)
          setDeleteTarget(null)
        }}
      />
    </div>
  )
}
