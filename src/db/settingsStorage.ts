import type { AppSettings } from '../types/models.ts'
import { formatQuoteNumber } from '../utils/format.ts'

const SETTINGS_KEY = 'quotesnap_settings_v1'
export const INITIAL_QUOTE_SEQUENCE = 1001
export const INITIAL_INVOICE_SEQUENCE = 1001

export function getDefaultSettings(): AppSettings {
  return {
    theme: 'light',
    showInternalMargin: true,
    quoteSequence: INITIAL_QUOTE_SEQUENCE,
    invoiceSequence: INITIAL_INVOICE_SEQUENCE,
    isPro: false,
    hasSeededSampleData: false,
  }
}

export function loadSettings(): AppSettings {
  const fallback = getDefaultSettings()
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<AppSettings>

    const rawQuoteSeq =
      typeof parsed.quoteSequence === 'number' && parsed.quoteSequence >= 1
        ? Math.floor(parsed.quoteSequence)
        : fallback.quoteSequence
    const quoteSequence =
      rawQuoteSeq < INITIAL_QUOTE_SEQUENCE ? INITIAL_QUOTE_SEQUENCE : rawQuoteSeq

    const rawInvSeq =
      typeof parsed.invoiceSequence === 'number' && parsed.invoiceSequence >= 1
        ? Math.floor(parsed.invoiceSequence)
        : fallback.invoiceSequence
    const invoiceSequence =
      rawInvSeq < INITIAL_INVOICE_SEQUENCE ? INITIAL_INVOICE_SEQUENCE : rawInvSeq

    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      showInternalMargin:
        typeof parsed.showInternalMargin === 'boolean'
          ? parsed.showInternalMargin
          : fallback.showInternalMargin,
      quoteSequence,
      invoiceSequence,
      isPro: Boolean(parsed.isPro),
      hasSeededSampleData: Boolean(parsed.hasSeededSampleData),
    }
  } catch {
    return fallback
  }
}

export function saveSettings(next: AppSettings): AppSettings {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
  } catch {
    // Storage quota or restricted mode — keep app functional in memory
  }
  return next
}

export function previewNextQuoteNumber(
  prefix: string,
  settings: AppSettings,
): string {
  const seq =
    settings.quoteSequence >= INITIAL_QUOTE_SEQUENCE
      ? settings.quoteSequence
      : INITIAL_QUOTE_SEQUENCE
  return formatQuoteNumber(prefix, seq)
}

export function consumeQuoteNumber(
  prefix: string,
  settings: AppSettings,
): { quoteNumber: string; nextSettings: AppSettings } {
  const seq =
    settings.quoteSequence >= INITIAL_QUOTE_SEQUENCE
      ? settings.quoteSequence
      : INITIAL_QUOTE_SEQUENCE
  const quoteNumber = formatQuoteNumber(prefix, seq)
  const nextSettings = saveSettings({
    ...settings,
    quoteSequence: seq + 1,
  })
  return { quoteNumber, nextSettings }
}

export function previewNextInvoiceNumber(settings: AppSettings): string {
  const seq =
    settings.invoiceSequence >= INITIAL_INVOICE_SEQUENCE
      ? settings.invoiceSequence
      : INITIAL_INVOICE_SEQUENCE
  return formatQuoteNumber('INV', seq)
}

export function consumeInvoiceNumber(settings: AppSettings): {
  invoiceNumber: string
  nextSettings: AppSettings
} {
  const seq =
    settings.invoiceSequence >= INITIAL_INVOICE_SEQUENCE
      ? settings.invoiceSequence
      : INITIAL_INVOICE_SEQUENCE
  const invoiceNumber = formatQuoteNumber('INV', seq)
  const nextSettings = saveSettings({
    ...settings,
    invoiceSequence: seq + 1,
  })
  return { invoiceNumber, nextSettings }
}
