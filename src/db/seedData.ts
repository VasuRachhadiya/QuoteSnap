import type { DiscountType, LineItem, Quote, RateBookItem } from '../types/models.ts'
import {
  calculateClientPrice,
  calculateQuoteTotals,
  computeValidUntilIso,
  formatDateInput,
  formatQuoteNumber,
} from '../utils/format.ts'

export function createSeedRateBook(): RateBookItem[] {
  const now = new Date().toISOString()
  const entries: Array<Omit<RateBookItem, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      type: 'labor',
      name: 'Licensed Electrician',
      category: 'Electrical',
      unit: 'hr',
      unitCost: 62,
      markupPercent: 45,
      defaultQty: 2,
      notes: 'Standard site installation & testing rate',
      isFavorite: true,
    },
    {
      type: 'labor',
      name: 'Apprentice Technician',
      category: 'General',
      unit: 'hr',
      unitCost: 34,
      markupPercent: 40,
      defaultQty: 2,
      notes: 'Helper / second pair of hands',
      isFavorite: false,
    },
    {
      type: 'labor',
      name: 'Site Diagnostic & Callout',
      category: 'Service',
      unit: 'ea',
      unitCost: 55,
      markupPercent: 55,
      defaultQty: 1,
      notes: 'First 45 mins troubleshooting on-site',
      isFavorite: true,
    },
    {
      type: 'labor',
      name: 'Licensed Plumber',
      category: 'Plumbing',
      unit: 'hr',
      unitCost: 65,
      markupPercent: 42,
      defaultQty: 2,
      notes: 'Pipework, valves, leak repairs',
      isFavorite: true,
    },
    {
      type: 'labor',
      name: 'Carpentry / Framing Crew',
      category: 'Carpentry',
      unit: 'hr',
      unitCost: 52,
      markupPercent: 38,
      defaultQty: 4,
      notes: 'Trim, framing, doors, patching',
      isFavorite: false,
    },
    {
      type: 'material',
      name: '200A Main Breaker Panel',
      category: 'Electrical',
      unit: 'ea',
      unitCost: 265,
      markupPercent: 28,
      defaultQty: 1,
      notes: '40-space copper bus indoor load center',
      isFavorite: true,
    },
    {
      type: 'material',
      name: '12/2 NM-B Copper Cable (250ft)',
      category: 'Electrical',
      unit: 'roll',
      unitCost: 138,
      markupPercent: 25,
      defaultQty: 1,
      notes: 'Yellow jacket 20A branch circuit wire',
      isFavorite: false,
    },
    {
      type: 'material',
      name: 'LED High-Bay Fixture 150W',
      category: 'Lighting',
      unit: 'ea',
      unitCost: 84,
      markupPercent: 30,
      defaultQty: 4,
      notes: '5000K daylight, damp-location rated',
      isFavorite: true,
    },
    {
      type: 'material',
      name: 'Consumables & Fasteners Pack',
      category: 'General',
      unit: 'lot',
      unitCost: 35,
      markupPercent: 30,
      defaultQty: 1,
      notes: 'Anchors, connectors, sealant, tape',
      isFavorite: true,
    },
  ]

  return entries.map((entry, idx) => ({
    ...entry,
    id: `rb_seed_${idx + 1}`,
    createdAt: now,
    updatedAt: now,
  }))
}

function buildItem(
  id: string,
  type: LineItem['type'],
  name: string,
  unit: string,
  qty: number,
  unitCost: number,
  markupPercent: number,
  rateBookItemId?: string,
): LineItem {
  return {
    id,
    type,
    name,
    unit,
    qty,
    unitCost,
    markupPercent,
    clientPrice: calculateClientPrice(unitCost, markupPercent),
    rateBookItemId,
  }
}

function makeQuote(
  sequence: number,
  daysAgo: number,
  data: {
    status: Quote['status']
    documentMode?: Quote['documentMode']
    quoteNumberOverride?: string
    sourceQuoteNumber?: string
    title: string
    clientName: string
    clientPhone: string
    clientEmail?: string
    siteAddress: string
    scopeNotes: string
    lineItems: LineItem[]
    taxPercent: number
    discountType?: DiscountType
    discountValue?: number
    validityDays?: number
  },
): Quote {
  const created = new Date()
  created.setDate(created.getDate() - daysAgo)
  // Keep sample dates within current month so Dashboard KPIs feel immediately accurate
  if (created.getMonth() !== new Date().getMonth()) {
    created.setDate(1)
    created.setMonth(new Date().getMonth())
    created.setFullYear(new Date().getFullYear())
  }
  const issueDate = formatDateInput(created.toISOString())
  const validityDays = data.validityDays ?? 30
  const totals = calculateQuoteTotals(
    data.lineItems,
    data.taxPercent,
    data.discountValue ?? 0,
    data.discountType ?? 'flat',
  )

  return {
    id: `q_seed_${sequence}`,
    quoteNumber: data.quoteNumberOverride ?? formatQuoteNumber('QS', sequence),
    documentMode: data.documentMode ?? 'quote',
    sourceQuoteNumber: data.sourceQuoteNumber,
    status: data.status,
    title: data.title,
    clientName: data.clientName,
    clientPhone: data.clientPhone,
    clientEmail: data.clientEmail,
    siteAddress: data.siteAddress,
    scopeNotes: data.scopeNotes,
    lineItems: data.lineItems,
    photoIds: [],
    issueDate,
    validityDays,
    validUntil: computeValidUntilIso(issueDate, validityDays),
    taxPercent: data.taxPercent,
    discountType: totals.discountType,
    discountValue: totals.discountValue,
    discountAmount: totals.discountAmount,
    subtotal: totals.subtotal,
    taxAmount: totals.taxAmount,
    total: totals.total,
    totalCost: totals.totalCost,
    estimatedProfit: totals.estimatedProfit,
    createdAt: created.toISOString(),
    updatedAt: created.toISOString(),
  }
}

export function createSeedQuotes(defaultTaxPercent = 8.5): Quote[] {
  return [
    makeQuote(1001, 9, {
      status: 'Invoiced',
      documentMode: 'invoice',
      quoteNumberOverride: 'INV-1001',
      sourceQuoteNumber: 'QS-1000',
      title: 'Warehouse LED High-Bay Retrofit',
      clientName: 'Harbor Logistics LLC',
      clientPhone: '(555) 283-9012',
      clientEmail: 'facilities@harborlog.local',
      siteAddress: '880 Dockside Ave, Unit 4',
      scopeNotes:
        'Replace 12 aging metal-halide fixtures with 150W LED high-bays and test emergency circuits.',
      taxPercent: defaultTaxPercent,
      lineItems: [
        buildItem('li_s1_1', 'material', 'LED High-Bay Fixture 150W', 'ea', 12, 84, 30, 'rb_seed_8'),
        buildItem('li_s1_2', 'labor', 'Licensed Electrician', 'hr', 8, 62, 45, 'rb_seed_1'),
        buildItem('li_s1_3', 'material', 'Consumables & Fasteners Pack', 'lot', 1, 35, 30, 'rb_seed_12'),
      ],
    }),
    makeQuote(1002, 5, {
      status: 'Approved',
      title: '200A Panel Upgrade & Surge Protection',
      clientName: 'Marcus Holloway',
      clientPhone: '(555) 649-1180',
      siteAddress: '142 Oakridge Terrace',
      scopeNotes:
        'Upgrade existing 100A fuse box to 200A copper-bus breaker panel with grounding rods and labeling.',
      taxPercent: defaultTaxPercent,
      lineItems: [
        buildItem('li_s2_1', 'material', '200A Main Breaker Panel', 'ea', 1, 265, 28, 'rb_seed_6'),
        buildItem('li_s2_2', 'material', '12/2 NM-B Copper Cable (250ft)', 'roll', 1, 138, 25, 'rb_seed_7'),
        buildItem('li_s2_3', 'labor', 'Licensed Electrician', 'hr', 7, 62, 45, 'rb_seed_1'),
        buildItem('li_s2_4', 'labor', 'Apprentice Technician', 'hr', 7, 34, 40, 'rb_seed_2'),
      ],
    }),
    makeQuote(1003, 2, {
      status: 'Sent',
      title: 'Main Supply Valve & Copper Repipe',
      clientName: 'Bayside Cafe & Bakery',
      clientPhone: '(555) 774-3321',
      clientEmail: 'ops@baysidecafe.local',
      siteAddress: '19 Pier Street',
      scopeNotes:
        'Isolate rear utility line, install new quarter-turn brass ball valves, and pressure test.',
      taxPercent: defaultTaxPercent,
      discountType: 'percent',
      discountValue: 5,
      lineItems: [
        buildItem('li_s3_1', 'material', '3/4" Type L Copper Pipe (10ft)', 'len', 4, 42, 25, 'rb_seed_9'),
        buildItem('li_s3_2', 'material', 'Quarter-Turn Brass Ball Valve', 'ea', 3, 18.5, 35, 'rb_seed_10'),
        buildItem('li_s3_3', 'labor', 'Licensed Plumber', 'hr', 4.5, 65, 42, 'rb_seed_4'),
        buildItem('li_s3_4', 'labor', 'Site Diagnostic & Callout', 'ea', 1, 55, 55, 'rb_seed_3'),
      ],
    }),
    makeQuote(1004, 0, {
      status: 'Draft',
      title: 'Patio Weatherproof Outlets Install',
      clientName: 'Elena Vance',
      clientPhone: '(555) 902-4475',
      siteAddress: '305 Cedar Park Dr',
      scopeNotes:
        'Add two exterior GFCI circuits under covered pergola. Confirm conduit route with homeowner.',
      taxPercent: defaultTaxPercent,
      lineItems: [
        buildItem('li_s4_1', 'material', 'Weatherproof GFCI Outlet Kit', 'ea', 2, 29, 32, 'rb_seed_11'),
        buildItem('li_s4_2', 'labor', 'Licensed Electrician', 'hr', 3, 62, 45, 'rb_seed_1'),
      ],
    }),
  ]
}
