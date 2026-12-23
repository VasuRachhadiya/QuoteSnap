import { useMemo, useState } from 'react'
import { Check, Hammer, Plus, Search, Star, Wrench, X } from 'lucide-react'
import type { LineItemType, RateBookItem } from '../types/models.ts'
import { calculateClientPrice, formatCurrency } from '../utils/format.ts'

interface RateBookPickerModalProps {
  open: boolean
  items: RateBookItem[]
  currencySymbol: string
  onPick: (item: RateBookItem) => void
  onClose: () => void
}

export function RateBookPickerModal({
  open,
  items,
  currencySymbol,
  onPick,
  onClose,
}: RateBookPickerModalProps) {
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | LineItemType>('all')
  const [pickedCounts, setPickedCounts] = useState<Record<string, number>>({})

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.notes ?? '').toLowerCase().includes(q)
      )
    })
  }, [items, query, typeFilter])

  if (!open) return null

  const totalPicked = Object.values(pickedCounts).reduce((a, b) => a + b, 0)

  const handleClose = () => {
    setPickedCounts({})
    setQuery('')
    setTypeFilter('all')
    onClose()
  }

  return (
    <div
      className="print-hide animate-fade-in fixed inset-0 z-50 flex flex-col bg-slate-950/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Insert from Rate Book"
    >
      <div className="mx-auto mt-8 flex h-[calc(100%-2rem)] w-full max-w-lg flex-col rounded-t-3xl border border-slate-200 bg-slate-100 shadow-2xl dark:border-slate-700 dark:bg-slate-950">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-3.5 text-white rounded-t-3xl">
          <div>
            <h2 className="text-base font-extrabold">Quick Insert from Rate Book</h2>
            <p className="text-xs text-slate-300">
              Tap any item to add it immediately to this quote
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close rate book picker"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800 text-slate-200 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5 border-b border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search rates, materials, category…"
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(['all', 'labor', 'material'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`min-h-10 rounded-xl border text-xs font-bold capitalize transition-colors ${
                  typeFilter === t
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-emerald-600 dark:bg-emerald-600'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {t === 'all' ? 'All Items' : t === 'labor' ? 'Labor' : 'Materials'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3.5">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                No matching items found
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try a different search or add new items in the Rate Book tab.
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const clientPrice = calculateClientPrice(item.unitCost, item.markupPercent)
              const count = pickedCounts[item.id] ?? 0
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onPick(item)
                    setPickedCounts((prev) => ({
                      ...prev,
                      [item.id]: (prev[item.id] ?? 0) + 1,
                    }))
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xs transition-all active:scale-[0.98] active:border-emerald-500 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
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
                      {item.isFavorite && (
                        <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />
                      )}
                      <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                        {item.name}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {item.category} • Default {item.defaultQty} {item.unit}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular-nums text-sm font-black text-slate-900 dark:text-white">
                      {formatCurrency(clientPrice, currencySymbol)}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500">/{item.unit}</p>
                  </div>
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      count > 0
                        ? 'bg-emerald-600 text-white'
                        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300'
                    }`}
                  >
                    {count > 0 ? (
                      <span className="tabular-nums text-xs font-black">+{count}</span>
                    ) : (
                      <Plus className="h-5 w-5" strokeWidth={2.5} />
                    )}
                  </div>
                </button>
              )
            })
          )}
        </div>

        <div className="safe-bottom border-t border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={handleClose}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-extrabold text-white active:scale-[0.98] dark:bg-emerald-600"
          >
            <Check className="h-5 w-5" />
            {totalPicked > 0 ? `Done (${totalPicked} added)` : 'Done'}
          </button>
        </div>
      </div>
    </div>
  )
}
