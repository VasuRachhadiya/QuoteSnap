import { LEGAL_ROUTES, type LegalRoutePath } from './compliance.config.ts'

export function ComplianceFooter({
  onNavigateLegal,
  onOpenConsentSettings,
}: {
  onNavigateLegal: (path: LegalRoutePath) => void
  onOpenConsentSettings: () => void
}) {
  return (
    <footer className="print-hide rounded-2xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
      <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        Legal, Privacy &amp; Compliance
      </p>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-2">
        {LEGAL_ROUTES.map((route) => (
          <button
            key={route.path}
            type="button"
            onClick={() => onNavigateLegal(route.path)}
            className="min-h-8 text-left font-bold text-slate-700 underline decoration-slate-300 underline-offset-2 hover:text-emerald-700 dark:text-slate-300 dark:decoration-slate-600 dark:hover:text-emerald-400"
          >
            {route.label}
          </button>
        ))}
        <button
          type="button"
          onClick={onOpenConsentSettings}
          className="min-h-8 text-left font-extrabold text-emerald-700 underline underline-offset-2 dark:text-emerald-400"
        >
          Your Privacy Choices
        </button>
      </div>
    </footer>
  )
}
