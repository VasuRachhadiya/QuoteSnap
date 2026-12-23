import { Capacitor } from '@capacitor/core'
import { Crown } from 'lucide-react'

interface AdBannerSlotProps {
  visible: boolean
  onRemoveAds: () => void
}

/**
 * Reserves space above the bottom navigation bar for the AdMob Adaptive Banner
 * on Dashboard / Rate Book screens (Free tier only).
 * - On native Android/iOS, the real AdMob banner overlays this reserved slot.
 * - On web/desktop preview, shows a slim labeled placeholder bar.
 */
export function AdBannerSlot({ visible, onRemoveAds }: AdBannerSlotProps) {
  if (!visible) return null

  const isNative = Capacitor.isNativePlatform()

  return (
    <div
      className="print-hide fixed bottom-[4.65rem] left-1/2 z-30 w-full max-w-lg -translate-x-1/2 border-t border-slate-300 bg-slate-100/95 px-3 py-1.5 backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95"
      aria-label="Advertisement slot"
    >
      {isNative ? (
        <div className="h-[52px]" />
      ) : (
        <div className="flex min-h-9 items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-2.5 text-[11px] dark:border-slate-700 dark:bg-slate-800">
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
              Ad
            </span>
            <span className="truncate font-semibold text-slate-500 dark:text-slate-300">
              Google AdMob Test Banner (Android build)
            </span>
          </div>
          <button
            type="button"
            onClick={onRemoveAds}
            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-900 px-2 py-1 text-[10px] font-extrabold text-amber-300 active:scale-95"
          >
            <Crown className="h-2.5 w-2.5" />
            No Ads
          </button>
        </div>
      )}
    </div>
  )
}
