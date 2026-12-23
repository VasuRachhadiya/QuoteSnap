export type QuoteStatus = 'Draft' | 'Sent' | 'Approved' | 'Invoiced'

export type DocumentMode = 'quote' | 'invoice'

export type LineItemType = 'material' | 'labor'

export type DiscountType = 'flat' | 'percent'

export type TabId = 'dashboard' | 'builder' | 'ratebook' | 'profile'

export interface LineItem {
  id: string
  type: LineItemType
  name: string
  description?: string
  unit: string
  qty: number // For labor: hours; for material: quantity
  unitCost: number // For labor: hourly cost/rate; for material: unit cost
  markupPercent: number // Optional markup % (0 when disabled)
  clientPrice: number // Computed unit price billed to client
  rateBookItemId?: string
}

export interface PhotoAttachment {
  id: string
  quoteId: string
  fileName: string
  mimeType: string
  caption?: string
  dataUrl: string
  width: number
  height: number
  sizeBytes: number
  createdAt: string
}

export interface ClientSignature {
  dataUrl: string // Transparent PNG captured from HTML5 Canvas
  signedByName: string
  signedAt: string // ISO timestamp
}

export interface Quote {
  id: string
  quoteNumber: string // Auto-incrementing e.g. QS-1001 or INV-1001
  documentMode?: DocumentMode // Defaults to 'quote'
  sourceQuoteNumber?: string // Populated when converted from an approved quote
  convertedAt?: string // ISO timestamp of quote-to-invoice conversion
  status: QuoteStatus
  title: string
  clientName: string
  clientPhone: string
  clientEmail?: string
  siteAddress: string
  scopeNotes: string
  lineItems: LineItem[]
  photoIds: string[]
  issueDate: string // ISO date string (YYYY-MM-DD or full ISO)
  validityDays: number
  validUntil: string // Auto-derived ISO timestamp (issueDate + validityDays)
  taxPercent: number
  discountType: DiscountType
  discountValue: number // Raw flat currency amount OR percentage (0-100)
  discountAmount: number // Computed currency amount deducted before tax
  subtotal: number
  taxAmount: number
  total: number
  totalCost: number
  estimatedProfit: number
  termsOverride?: string
  signature?: ClientSignature
  createdAt: string
  updatedAt: string
}

export interface RateBookItem {
  id: string
  type: LineItemType
  name: string
  category: string
  unit: string
  unitCost: number
  markupPercent: number
  defaultQty: number
  notes?: string
  isFavorite?: boolean
  createdAt: string
  updatedAt: string
}

export interface BusinessProfile {
  id: 'primary'
  companyName: string
  phone: string
  email?: string
  address: string
  taxId: string
  taxLabel: string
  currencySymbol: string
  defaultTaxPercent: number
  defaultMarkupPercent: number
  quotePrefix: string
  defaultValidityDays: number
  termsAndConditions: string
  logoAssetId?: string
  updatedAt: string
}

export interface LogoAsset {
  id: string
  mimeType: string
  dataUrl: string
  width: number
  height: number
  sizeBytes: number
  updatedAt: string
}

export interface AppSettings {
  theme: 'light' | 'dark'
  showInternalMargin: boolean
  quoteSequence: number // Starts at 1001 -> QS-1001
  invoiceSequence: number // Starts at 1001 -> INV-1001
  isPro: boolean // Local plan tier (Pro enables logo on PDF, removes watermark, unlocks Invoice conversion)
  hasSeededSampleData: boolean
}

export interface BackupPayload {
  app: 'QuoteSnap'
  schemaVersion: 1
  exportedAt: string
  quotes: Quote[]
  photos: PhotoAttachment[]
  rateBook: RateBookItem[]
  profile: BusinessProfile
  logoAsset: LogoAsset | null
  settings: AppSettings
}

export const QUOTE_STATUSES: readonly QuoteStatus[] = [
  'Draft',
  'Sent',
  'Approved',
  'Invoiced',
] as const

export const DEFAULT_BUSINESS_PROFILE: BusinessProfile = {
  id: 'primary',
  companyName: 'Apex Field Services',
  phone: '(555) 014-8920',
  email: 'quotes@apexfield.local',
  address: '420 Industrial Way, Suite B',
  taxId: 'TAX-84-2093184',
  taxLabel: 'Tax',
  currencySymbol: '$',
  defaultTaxPercent: 8.5,
  defaultMarkupPercent: 25,
  quotePrefix: 'QS',
  defaultValidityDays: 30,
  termsAndConditions:
    '1. Quote valid for 30 days from issue date.\n2. 50% deposit due upon approval to schedule materials and crew.\n3. Balance due upon completion unless otherwise agreed in writing.\n4. Unforeseen site conditions or variations require written approval.',
  updatedAt: new Date().toISOString(),
}
