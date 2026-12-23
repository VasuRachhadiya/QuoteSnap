import { Eye, EyeOff, Lock } from 'lucide-react'
import { clampNumber, formatCurrency, formatPercent } from '../utils/format.ts'

interface ProfitMarginBarProps {
  totalCost: number
  clientTotal: number
  estimatedProfit: number
  marginPercent: number
  currencySymbol: string
  visible: boolean
  onToggleVisibility?: () => void
  compact?: boolean
}

/**
 * Private contractor-only margin summary bar.
 * Always rendered with `print-hide` so internal costs & profit NEVER appear on client PDFs.
 */
export function ProfitMarginBar({
  totalCost,
  clientTotal,
  estimatedProfit,
  marginPercent,
  currencySymbol,
  visible,
  onToggleVisibility,
  compact = false,
}: ProfitMarginBarProps) {
  const positive = estimatedProfit >= 0
  const barWidth = positive ? clampNumber(marginPercent, 0, 100) : 100
  const barColor = !positive
    ? 'bg-red-500'
    : marginPercent >= 30
      ? 'bg-emerald-500'
      : marginPercent >= 15
        ? 'bg-amber-400'
        : 'bg-orange-500'

  const valueTextColor = !positive
    ? 'text-red-400'
    : marginPercent >= 30
      ? 'text-emerald-400'
      : marginPercent >= 15
        ? 'text-amber-300'
        : 'text-orange-400'

  return (
    <div className="print-hide rounded-2xl border border-slate-700 bg-slate-900 p-3.5 text-white shadow-md">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span className="truncate text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
            Your Profit & Margin
          </span>
          <span className="hidden rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-400 sm:inline">
            Never Printed
          </span>
        </div>

        {onToggleVisibility && (
          <button
            type="button"
            onClick={onToggleVisibility}
            aria-label={visible ? 'Hide profit and margin' : 'Show profit and margin'}
            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-2.5 text-[11px] font-bold text-slate-200 active:scale-95"
          >
            {visible ? (
              <>
                <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                Hide
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 text-emerald-400" />
                Reveal
              </>
            )}
          </button>
        )}
      </div>

      {!visible ? (
        <p className="mt-2 text-xs font-medium text-slate-400">
          Private cost & margin figures hidden — safe to show screen to client.
        </p>
      ) : (
        <>
          <div
            className={`mt-2.5 grid grid-cols-3 gap-2 ${compact ? 'text-xs' : 'text-sm'}`}
          >
            <div>
              <span className="block text-[10px] font-bold uppercase text-slate-400">
                Total Cost
              </span>
              <span className="tabular-nums font-extrabold text-slate-100">
                {formatCurrency(totalCost, currencySymbol)}
              </span>
            </div>

            <div>
              <span className="block text-[10px] font-bold uppercase text-slate-400">
                Client Total
              </span>
              <span className="tabular-nums font-extrabold text-white">
                {formatCurrency(clientTotal, currencySymbol)}
              </span>
            </div>

            <div className="text-right">
              <span className="block text-[10px] font-bold uppercase text-slate-400">
                Net Profit %
              </span>
              <span className={`tabular-nums font-black ${valueTextColor}`}>
                {formatPercent(marginPercent)}
              </span>
            </div>
          </div>

          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              style={{ width: `${Math.max(clientTotal > 0 ? 3 : 0, barWidth)}%` }}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold">
            <span className="text-slate-400">Private — excluded from client PDF</span>
            <span className={`tabular-nums font-extrabold ${valueTextColor}`}>
              {positive ? '+' : ''}
              {formatCurrency(estimatedProfit, currencySymbol)} net
            </span>
          </div>
        </>
      )}
    </div>
  )
}
