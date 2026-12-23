import { Camera, ImagePlus, ShieldAlert } from 'lucide-react'

export type PermissionKind = 'camera' | 'photos'

interface ProminentDisclosureModalProps {
  permission: PermissionKind | null
  onContinue: () => void
  onNotNow: () => void
}

const COPY: Record<
  PermissionKind,
  { title: string; permissionLabel: string; explanation: string }
> = {
  camera: {
    title: 'Camera Access Disclosure',
    permissionLabel: 'Camera',
    explanation:
      'QuoteSnap accesses your device camera only when you tap "Take Photo" to capture job-site condition photos for your quote. Photos are compressed on-device (max 1024px JPEG), stored locally in IndexedDB, and never uploaded to developer servers.',
  },
  photos: {
    title: 'Photo Library Access Disclosure',
    permissionLabel: 'Photos / Media Picker',
    explanation:
      'QuoteSnap uses the Android System Photo Picker only when you choose to attach a site photo or upload a business logo. No broad storage access is requested, and selected images stay stored locally on your device.',
  },
}

/**
 * Google Play Prominent Disclosure dialog shown before triggering sensitive
 * device permissions (Camera / Photo selection). Neutral Decline ("Not Now").
 */
export function ProminentDisclosureModal({
  permission,
  onContinue,
  onNotNow,
}: ProminentDisclosureModalProps) {
  if (!permission) return null
  const content = COPY[permission]

  return (
    <div
      className="print-hide animate-fade-in fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="disclosure-title"
      onClick={onNotNow}
    >
      <div
        className="animate-slide-up w-full max-w-sm rounded-2xl border border-slate-300 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 dark:bg-emerald-600 dark:text-white">
            {permission === 'camera' ? (
              <Camera className="h-5 w-5" />
            ) : (
              <ImagePlus className="h-5 w-5" />
            )}
          </div>
          <div>
            <h2
              id="disclosure-title"
              className="text-base font-black text-slate-900 dark:text-white"
            >
              {content.title}
            </h2>
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <ShieldAlert className="h-3 w-3 text-emerald-600" />
              Permission: {content.permissionLabel}
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          {content.explanation}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onNotNow}
            className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 active:scale-[0.98] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          >
            Not Now
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="min-h-12 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white active:scale-[0.98] dark:bg-emerald-600"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  )
}
