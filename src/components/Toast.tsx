import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import type { ToastMessage } from '../state/AppContext.tsx'

export function Toast({
  toast,
  onDismiss,
}: {
  toast: ToastMessage | null
  onDismiss: () => void
}) {
  if (!toast) return null

  const icon =
    toast.tone === 'error' ? (
      <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
    ) : toast.tone === 'info' ? (
      <Info className="h-5 w-5 shrink-0 text-sky-400" />
    ) : (
      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
    )

  return (
    <div
      role="status"
      aria-live="polite"
      className="print-hide animate-slide-up fixed bottom-32 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2"
    >
      <div className="flex items-center gap-3 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-white shadow-2xl shadow-slate-950/50">
        {icon}
        <p className="min-w-0 flex-1 text-sm font-semibold leading-snug">
          {toast.message}
        </p>
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            onClick={() => {
              toast.onAction?.()
              onDismiss()
            }}
            className="min-h-9 shrink-0 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white active:scale-95"
          >
            {toast.actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
