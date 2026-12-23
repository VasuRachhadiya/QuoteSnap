import { BookOpen, Building2, LayoutDashboard, Plus } from 'lucide-react'
import type { TabId } from '../types/models.ts'

interface BottomNavProps {
  activeTab: TabId
  hasActiveDraft: boolean
  onSelectTab: (tab: TabId) => void
  onTapNewQuoteFab: () => void
}

export function BottomNav({
  activeTab,
  hasActiveDraft,
  onSelectTab,
  onTapNewQuoteFab,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="print-hide safe-bottom-nav fixed bottom-0 left-1/2 z-40 w-full max-w-lg -translate-x-1/2 border-t border-slate-300 bg-white/95 backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95"
    >
      <div className="grid grid-cols-4 items-end px-2 pt-1.5">
        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 transition-colors active:scale-95 ${
            activeTab === 'dashboard'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
          aria-current={activeTab === 'dashboard' ? 'page' : undefined}
        >
          <LayoutDashboard className="h-5 w-5" strokeWidth={activeTab === 'dashboard' ? 2.5 : 2} />
          <span className="text-[11px] font-bold leading-none">Dashboard</span>
          <span
            className={`mt-0.5 h-1 w-6 rounded-full transition-opacity ${
              activeTab === 'dashboard' ? 'bg-emerald-600 opacity-100' : 'opacity-0'
            }`}
          />
        </button>

        {/* New Quote (+ FAB) tab slot */}
        <button
          type="button"
          onClick={onTapNewQuoteFab}
          className="relative -mt-5 flex min-h-[68px] flex-col items-center justify-end gap-1 px-1 pb-1.5 transition-transform active:scale-95"
          aria-current={activeTab === 'builder' ? 'page' : undefined}
          aria-label="New Quote"
        >
          <span
            className={`relative flex h-13 w-13 items-center justify-center rounded-2xl border-4 border-white bg-emerald-600 text-white shadow-lg shadow-emerald-900/30 transition-all dark:border-slate-900 ${
              activeTab === 'builder'
                ? 'bg-emerald-500 ring-2 ring-emerald-400/80'
                : 'hover:bg-emerald-500'
            }`}
          >
            <Plus className="h-7 w-7" strokeWidth={2.75} />
            {hasActiveDraft && activeTab !== 'builder' && (
              <span
                className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-amber-400 dark:border-slate-900"
                title="Active draft in progress"
              />
            )}
          </span>
          <span
            className={`text-[11px] font-bold leading-none ${
              activeTab === 'builder'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            New Quote
          </span>
          <span
            className={`mt-0.5 h-1 w-6 rounded-full transition-opacity ${
              activeTab === 'builder' ? 'bg-emerald-600 opacity-100' : 'opacity-0'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('ratebook')}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 transition-colors active:scale-95 ${
            activeTab === 'ratebook'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
          aria-current={activeTab === 'ratebook' ? 'page' : undefined}
        >
          <BookOpen className="h-5 w-5" strokeWidth={activeTab === 'ratebook' ? 2.5 : 2} />
          <span className="text-[11px] font-bold leading-none">Rate Book</span>
          <span
            className={`mt-0.5 h-1 w-6 rounded-full transition-opacity ${
              activeTab === 'ratebook' ? 'bg-emerald-600 opacity-100' : 'opacity-0'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 transition-colors active:scale-95 ${
            activeTab === 'profile'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
          aria-current={activeTab === 'profile' ? 'page' : undefined}
        >
          <Building2 className="h-5 w-5" strokeWidth={activeTab === 'profile' ? 2.5 : 2} />
          <span className="text-[11px] font-bold leading-none">Profile</span>
          <span
            className={`mt-0.5 h-1 w-6 rounded-full transition-opacity ${
              activeTab === 'profile' ? 'bg-emerald-600 opacity-100' : 'opacity-0'
            }`}
          />
        </button>
      </div>
    </nav>
  )
}
