import type {
  BusinessProfile,
  DiscountType,
  LineItem,
  Quote,
} from '../types/models.ts'

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(Math.max(value, min), max)
}

export function calculateClientPrice(
  unitCost: number,
  markupPercent: number,
): number {
  const safeCost = Math.max(0, Number.isFinite(unitCost) ? unitCost : 0)
  const safeMarkup = Math.max(0, Number.isFinite(markupPercent) ? markupPercent : 0)
  return roundMoney(safeCost * (1 + safeMarkup / 100))
}

export function calculateLineTotal(
  item: Pick<LineItem, 'qty' | 'clientPrice'>,
): number {
  const qty = Math.max(0, Number.isFinite(item.qty) ? item.qty : 0)
  const price = Math.max(0, Number.isFinite(item.clientPrice) ? item.clientPrice : 0)
  return roundMoney(qty * price)
}

export function calculateLineCost(
  item: Pick<LineItem, 'qty' | 'unitCost'>,
): number {
  const qty = Math.max(0, Number.isFinite(item.qty) ? item.qty : 0)
  const cost = Math.max(0, Number.isFinite(item.unitCost) ? item.unitCost : 0)
  return roundMoney(qty * cost)
}

export interface QuoteTotals {
  subtotal: number
  materialSubtotal: number
  laborSubtotal: number
  discountType: DiscountType
  discountValue: number
  discountAmount: number
  taxableAmount: number
  taxAmount: number
  total: number // Grand Total (including tax)
  totalCost: number // Internal total cost (materials + labor cost)
  estimatedProfit: number // Net profit pre-tax (taxableAmount - totalCost)
  marginPercent: number // Net profit % = estimatedProfit / taxableAmount * 100
}

export function calculateQuoteTotals(
  lineItems: Pick<LineItem, 'type' | 'qty' | 'unitCost' | 'clientPrice'>[],
  taxPercent: number,
  discountValue = 0,
  discountType: DiscountType = 'flat',
): QuoteTotals {
  let materialSubtotal = 0
  let laborSubtotal = 0
  let totalCost = 0

  for (const item of lineItems) {
    const lineTotal = calculateLineTotal(item)
    const lineCost = calculateLineCost(item)
    if (item.type === 'labor') {
      laborSubtotal += lineTotal
    } else {
      materialSubtotal += lineTotal
    }
    totalCost += lineCost
  }

  materialSubtotal = roundMoney(materialSubtotal)
  laborSubtotal = roundMoney(laborSubtotal)
  totalCost = roundMoney(totalCost)
  const subtotal = roundMoney(materialSubtotal + laborSubtotal)

  const safeRawDiscount = Math.max(
    0,
    Number.isFinite(discountValue) ? discountValue : 0,
  )
  const normalizedDiscountValue =
    discountType === 'percent' ? clampNumber(safeRawDiscount, 0, 100) : safeRawDiscount

  const rawDiscountAmount =
    discountType === 'percent'
      ? roundMoney(subtotal * (normalizedDiscountValue / 100))
      : roundMoney(normalizedDiscountValue)
  const discountAmount = clampNumber(rawDiscountAmount, 0, subtotal)

  const taxableAmount = roundMoney(Math.max(0, subtotal - discountAmount))
  const safeTaxPct = clampNumber(taxPercent, 0, 100)
  const taxAmount = roundMoney(taxableAmount * (safeTaxPct / 100))
  const total = roundMoney(taxableAmount + taxAmount)
  const estimatedProfit = roundMoney(taxableAmount - totalCost)
  const marginPercent =
    taxableAmount > 0
      ? Math.round((estimatedProfit / taxableAmount) * 1000) / 10
      : 0

  return {
    subtotal,
    materialSubtotal,
    laborSubtotal,
    discountType,
    discountValue: normalizedDiscountValue,
    discountAmount,
    taxableAmount,
    taxAmount,
    total,
    totalCost,
    estimatedProfit,
    marginPercent,
  }
}

export function formatCurrency(amount: number, symbol = '$'): string {
  const safe = Number.isFinite(amount) ? amount : 0
  const negative = safe < 0
  const formatted = Math.abs(safe).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${negative ? '-' : ''}${symbol}${formatted}`
}

export function formatCompactCurrency(amount: number, symbol = '$'): string {
  const safe = Number.isFinite(amount) ? amount : 0
  const abs = Math.abs(safe)
  const sign = safe < 0 ? '-' : ''
  if (abs >= 1_000_000) {
    return `${sign}${symbol}${(abs / 1_000_000).toFixed(1)}M`
  }
  if (abs >= 10_000) {
    return `${sign}${symbol}${(abs / 1_000).toFixed(1)}k`
  }
  return formatCurrency(safe, symbol)
}

export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0
  return `${Number.isInteger(safe) ? safe : safe.toFixed(1)}%`
}

export function formatShortDate(iso: string): string {
  // Handle YYYY-MM-DD in local time without UTC off-by-one shifts
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatDateInput(iso: string): string {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (dateOnly) return iso
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return todayDateInput()
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function todayDateInput(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function computeValidUntilIso(issueDateInput: string, validityDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(issueDateInput)
  const base = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59)
    : new Date()
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date()
    fallback.setDate(fallback.getDate() + Math.max(0, validityDays))
    return fallback.toISOString()
  }
  base.setDate(base.getDate() + Math.max(0, Math.round(validityDays)))
  return base.toISOString()
}

export function addDaysIso(days: number, from = new Date()): string {
  const copy = new Date(from)
  copy.setDate(copy.getDate() + Math.max(0, days))
  return copy.toISOString()
}

export function isInCurrentMonth(iso: string, now = new Date()): boolean {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(iso)
  if (Number.isNaN(date.getTime())) return false
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth()
  )
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  const rand = Math.random().toString(36).slice(2, 10)
  return `${prefix}_${Date.now().toString(36)}_${rand}`
}

export function formatQuoteNumber(prefix: string, sequence: number): string {
  const cleanPrefix = (prefix.trim() || 'QS')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
  const safeSeq = Math.max(1, Math.floor(sequence))
  return `${cleanPrefix}-${safeSeq}`
}

export function formatDiscountLabel(
  discountType: DiscountType | undefined,
  discountValue: number | undefined,
): string {
  if (discountType === 'percent' && (discountValue ?? 0) > 0) {
    return `Discount (${formatPercent(discountValue ?? 0)})`
  }
  return 'Discount'
}

export function formatQuoteShareText(
  quote: Quote,
  profile: BusinessProfile,
): string {
  const sym = profile.currencySymbol || '$'
  const lines: string[] = [
    `${profile.companyName || 'QuoteSnap'} — Quote ${quote.quoteNumber}`,
    `Status: ${quote.status}`,
    quote.issueDate ? `Issued: ${formatShortDate(quote.issueDate)}` : '',
    quote.title ? `Job: ${quote.title}` : '',
    quote.clientName ? `Client: ${quote.clientName}` : '',
    quote.siteAddress ? `Site: ${quote.siteAddress}` : '',
    '',
    'Line Items:',
    ...quote.lineItems.map(
      (item) =>
        `• [${item.type === 'labor' ? 'Labor' : 'Material'}] ${item.name} — ${item.qty} ${item.unit} × ${formatCurrency(item.clientPrice, sym)} = ${formatCurrency(calculateLineTotal(item), sym)}`,
    ),
    '',
    `Subtotal: ${formatCurrency(quote.subtotal, sym)}`,
    quote.discountAmount > 0
      ? `${formatDiscountLabel(quote.discountType, quote.discountValue)}: -${formatCurrency(quote.discountAmount, sym)}`
      : '',
    `${profile.taxLabel || 'Tax'} (${formatPercent(quote.taxPercent)}): ${formatCurrency(quote.taxAmount, sym)}`,
    `GRAND TOTAL: ${formatCurrency(quote.total, sym)}`,
    quote.validUntil ? `Valid until: ${formatShortDate(quote.validUntil)}` : '',
    quote.signature
      ? `Approved & signed by ${quote.signature.signedByName || quote.clientName || 'Client'} on ${formatShortDate(quote.signature.signedAt)}`
      : '',
    profile.phone ? `Contact: ${profile.phone}` : '',
  ]
  return lines
    .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n')
}
