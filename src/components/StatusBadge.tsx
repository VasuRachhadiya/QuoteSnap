import type { QuoteStatus } from '../types/models.ts'

const STATUS_STYLES: Record<
  QuoteStatus,
  { bg: string; text: string; ring: string; dot: string }
> = {
  Draft: {
    bg: 'bg-slate-200/80 dark:bg-slate-700/80',
    text: 'text-slate-800 dark:text-slate-200',
    ring: 'ring-slate-300 dark:ring-slate-600',
    dot: 'bg-slate-500 dark:bg-slate-300',
  },
  Sent: {
    bg: 'bg-sky-100 dark:bg-sky-950/80',
    text: 'text-sky-900 dark:text-sky-200',
    ring: 'ring-sky-300 dark:ring-sky-700',
    dot: 'bg-sky-600 dark:bg-sky-400',
  },
  Approved: {
    bg: 'bg-emerald-100 dark:bg-emerald-950/80',
    text: 'text-emerald-900 dark:text-emerald-200',
    ring: 'ring-emerald-300 dark:ring-emerald-700',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
  },
  Invoiced: {
    bg: 'bg-indigo-100 dark:bg-indigo-950/80',
    text: 'text-indigo-900 dark:text-indigo-200',
    ring: 'ring-indigo-300 dark:ring-indigo-700',
    dot: 'bg-indigo-600 dark:bg-indigo-400',
  },
}

export function StatusBadge({
  status,
  size = 'sm',
}: {
  status: QuoteStatus
  size?: 'xs' | 'sm'
}) {
  const s = STATUS_STYLES[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-bold tracking-wide ring-1 ring-inset ${
        size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${s.bg} ${s.text} ${s.ring}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  )
}
