import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import type { jsPDF } from 'jspdf'
import type { Quote } from '../types/models.ts'

export type SharePdfResult = 'shared-native' | 'shared-web' | 'downloaded'

function extractBase64FromPdf(doc: jsPDF): string {
  const dataUri = doc.output('datauristring')
  const marker = 'base64,'
  const idx = dataUri.indexOf(marker)
  if (idx === -1) {
    throw new Error('Could not encode PDF as base64.')
  }
  return dataUri.slice(idx + marker.length)
}

export async function downloadPdfInBrowser(doc: jsPDF, fileName: string): Promise<void> {
  doc.save(fileName)
}

/**
 * Native Android/iOS workflow:
 *  - Writes PDF to device cache via @capacitor/filesystem
 *  - Launches native share sheet via @capacitor/share (WhatsApp, SMS, Email, etc.)
 * Desktop / Web browser fallback:
 *  - Attempts Web Share API with File if supported, otherwise cleanly downloads PDF.
 */
export async function shareOrDownloadPdf(
  doc: jsPDF,
  fileName: string,
  quote: Quote,
  companyName: string,
): Promise<SharePdfResult> {
  const label = quote.documentMode === 'invoice' ? 'Invoice' : 'Quote'
  const title = `${label} ${quote.quoteNumber} — ${companyName || 'QuoteSnap'}`
  const text = `Attached ${label.toLowerCase()} ${quote.quoteNumber} for ${quote.clientName || 'your job'}.`

  // 1. Native Capacitor (Android API 36+ / iOS)
  if (Capacitor.isNativePlatform()) {
    const base64Data = extractBase64FromPdf(doc)
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Cache,
    })

    await Share.share({
      title,
      text,
      url: saved.uri,
      dialogTitle: `Share ${label} ${quote.quoteNumber}`,
    })
    return 'shared-native'
  }

  // 2. Mobile browser Web Share API with File support (when available)
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      typeof File === 'function'
    ) {
      const pdfBlob = doc.output('blob')
      const file = new File([pdfBlob], fileName, { type: 'application/pdf' })
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ title, text, files: [file] })
        return 'shared-web'
      }
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      return 'shared-web'
    }
    // Fall through to desktop download fallback
  }

  // 3. Desktop browser download fallback
  await downloadPdfInBrowser(doc, fileName)
  return 'downloaded'
}
