import { jsPDF } from 'jspdf'
import type {
  BusinessProfile,
  LogoAsset,
  PhotoAttachment,
  Quote,
} from '../types/models.ts'
import {
  calculateLineTotal,
  formatDiscountLabel,
  formatPercent,
  formatShortDate,
} from './format.ts'

export interface GeneratePdfOptions {
  quote: Quote
  profile: BusinessProfile
  logoAsset: LogoAsset | null
  photos: PhotoAttachment[]
  isPro: boolean
}

// Colors (industrial navy/slate + emerald accent)
const NAVY: [number, number, number] = [15, 23, 42] // #0f172a
const SLATE_700: [number, number, number] = [51, 65, 85]
const SLATE_500: [number, number, number] = [100, 116, 139]
const SLATE_200: [number, number, number] = [226, 232, 240]
const SLATE_100: [number, number, number] = [241, 245, 249]
const SLATE_50: [number, number, number] = [248, 250, 252]
const EMERALD: [number, number, number] = [5, 150, 105] // #059669
const EMERALD_DARK: [number, number, number] = [4, 120, 87]
const WHITE: [number, number, number] = [255, 255, 255]

const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const MARGIN = 14
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const FOOTER_SAFE_BOTTOM = PAGE_HEIGHT - 16

/**
 * jsPDF built-in Helvetica uses WinAnsi encoding — map glyphs like ₹ cleanly so PDF text never garbles.
 */
function pdfSafeSymbol(symbol: string): string {
  const s = (symbol || '$').trim()
  if (s === '₹') return 'INR '
  if (s === '¥') return 'JPY '
  if (s === '₩') return 'KRW '
  if (s === '₺') return 'TRY '
  if (s === '₽') return 'RUB '
  if (s === '₪') return 'ILS '
  return s
}

function pdfCurrency(amount: number, symbol: string): string {
  const safe = Number.isFinite(amount) ? amount : 0
  const neg = safe < 0
  const formatted = Math.abs(safe).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${neg ? '-' : ''}${pdfSafeSymbol(symbol)}${formatted}`
}

function detectImageFormat(dataUrl: string, mimeType?: string): 'PNG' | 'JPEG' | 'WEBP' {
  const header = (mimeType || dataUrl.slice(0, 40)).toLowerCase()
  if (header.includes('png')) return 'PNG'
  if (header.includes('webp')) return 'WEBP'
  return 'JPEG'
}

function fitDimensions(
  srcW: number,
  srcH: number,
  maxW: number,
  maxH: number,
): { w: number; h: number } {
  if (!srcW || !srcH) return { w: maxW, h: maxH }
  const ratio = Math.min(maxW / srcW, maxH / srcH)
  return { w: srcW * ratio, h: srcH * ratio }
}

function safeAddImage(
  doc: jsPDF,
  dataUrl: string,
  mimeType: string | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
): boolean {
  try {
    const fmt = detectImageFormat(dataUrl, mimeType)
    doc.addImage(dataUrl, fmt, x, y, w, h, undefined, 'FAST')
    return true
  } catch {
    return false
  }
}

export function buildPdfFileName(quote: Quote): string {
  const docTag = quote.documentMode === 'invoice' ? 'Invoice' : 'Quote'
  const cleanNum = (quote.quoteNumber || 'QS').replace(/[^A-Za-z0-9-_]/g, '')
  const cleanClient = (quote.clientName || 'Client')
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 28)
  return `${cleanNum}_${docTag}${cleanClient ? `_${cleanClient}` : ''}.pdf`
}

/**
 * Generates an executive A4 PDF for QuoteSnap (Estimate/Quote OR Invoice).
 * Strictly excludes internal cost, markup %, and profit margin figures.
 */
export function generateQuotePdf({
  quote,
  profile,
  logoAsset,
  photos,
  isPro,
}: GeneratePdfOptions): { doc: jsPDF; fileName: string } {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  })

  const isInvoice = quote.documentMode === 'invoice'
  const docHeading = isInvoice ? 'INVOICE' : 'ESTIMATE / QUOTE'
  const sym = profile.currencySymbol || '$'
  const companyName = profile.companyName?.trim() || 'QuoteSnap'
  const taxLabel = profile.taxLabel || 'Tax'
  const termsText = quote.termsOverride?.trim() || profile.termsAndConditions?.trim() || ''

  const ensureSpace = (neededMm: number, currentY: number): number => {
    if (currentY + neededMm > FOOTER_SAFE_BOTTOM) {
      doc.addPage()
      // Subtle continuation top strip
      doc.setFillColor(...NAVY)
      doc.rect(0, 0, PAGE_WIDTH, 3, 'F')
      doc.setFillColor(...EMERALD)
      doc.rect(0, 3, PAGE_WIDTH, 1, 'F')
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.setTextColor(...SLATE_500)
      doc.text(`${companyName} — ${docHeading} ${quote.quoteNumber} (cont.)`, MARGIN, 10)
      return 16
    }
    return currentY
  }

  // ==================== EXECUTIVE HEADER ====================
  const headerHeight = 42
  doc.setFillColor(...NAVY)
  doc.rect(0, 0, PAGE_WIDTH, headerHeight, 'F')
  doc.setFillColor(...EMERALD)
  doc.rect(0, headerHeight, PAGE_WIDTH, 2.2, 'F')

  let companyTextX = MARGIN
  // Business logo shown on PDF header for Pro tier
  if (isPro && logoAsset?.dataUrl) {
    const logoBoxSize = 20
    doc.setFillColor(...WHITE)
    doc.roundedRect(MARGIN, 11, logoBoxSize, logoBoxSize, 2.5, 2.5, 'F')
    const fitted = fitDimensions(
      logoAsset.width,
      logoAsset.height,
      logoBoxSize - 3,
      logoBoxSize - 3,
    )
    const lx = MARGIN + (logoBoxSize - fitted.w) / 2
    const ly = 11 + (logoBoxSize - fitted.h) / 2
    const drew = safeAddImage(doc, logoAsset.dataUrl, logoAsset.mimeType, lx, ly, fitted.w, fitted.h)
    if (drew) {
      companyTextX = MARGIN + logoBoxSize + 5
    }
  }

  // Left: Business details
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(...WHITE)
  const nameLines = doc.splitTextToSize(companyName, 92) as string[]
  doc.text(nameLines[0], companyTextX, 16)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(203, 213, 225) // slate-300
  let leftY = 21.5
  if (profile.address) {
    const addrLine = (doc.splitTextToSize(profile.address.replace(/\n/g, ', '), 94) as string[])[0]
    doc.text(addrLine, companyTextX, leftY)
    leftY += 4.3
  }
  const contactLine = [profile.phone, profile.email].filter(Boolean).join('  |  ')
  if (contactLine) {
    doc.text(contactLine, companyTextX, leftY)
    leftY += 4.3
  }
  if (profile.taxId) {
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(110, 231, 183) // emerald-300
    doc.text(`${taxLabel} ID: ${profile.taxId}`, companyTextX, leftY)
  }

  // Right: Document badge & metadata
  const rightX = PAGE_WIDTH - MARGIN
  const badgeColor: [number, number, number] = isInvoice ? [79, 70, 229] : EMERALD
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  const badgeLabel = docHeading
  const badgeW = doc.getTextWidth(badgeLabel) + 8
  doc.setFillColor(...badgeColor)
  doc.roundedRect(rightX - badgeW, 9, badgeW, 6, 1.5, 1.5, 'F')
  doc.setTextColor(...WHITE)
  doc.text(badgeLabel, rightX - badgeW / 2, 13.1, { align: 'center' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(...WHITE)
  doc.text(quote.quoteNumber, rightX, 22.5, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.2)
  doc.setTextColor(203, 213, 225)
  doc.text(`Date: ${formatShortDate(quote.issueDate || quote.createdAt)}`, rightX, 28, {
    align: 'right',
  })
  doc.text(
    `${isInvoice ? 'Due Date' : 'Valid Until'}: ${formatShortDate(quote.validUntil)}`,
    rightX,
    32.5,
    { align: 'right' },
  )
  if (isInvoice && quote.sourceQuoteNumber) {
    doc.setTextColor(165, 180, 252) // indigo-300
    doc.text(`Ref Quote: ${quote.sourceQuoteNumber}`, rightX, 37, {
      align: 'right',
    })
  } else if (quote.status === 'Approved') {
    doc.setTextColor(110, 231, 183)
    doc.text('Status: Approved', rightX, 37, { align: 'right' })
  }

  // ==================== CLIENT & JOB INFO ====================
  let y = headerHeight + 10
  const halfW = (CONTENT_WIDTH - 6) / 2

  doc.setFillColor(...SLATE_50)
  doc.setDrawColor(...SLATE_200)
  doc.setLineWidth(0.3)

  const clientBlockLines = [
    quote.clientPhone || '',
    quote.clientEmail || '',
  ].filter(Boolean)
  const jobAddressLines = quote.siteAddress
    ? (doc.splitTextToSize(quote.siteAddress, halfW - 8) as string[])
    : []
  const titleLines = doc.splitTextToSize(quote.title || 'Job Estimate', halfW - 8) as string[]
  const boxH = Math.max(
    26,
    14 + Math.max(clientBlockLines.length, jobAddressLines.length + titleLines.length - 1) * 4.5,
  )

  doc.roundedRect(MARGIN, y, halfW, boxH, 2, 2, 'FD')
  doc.roundedRect(MARGIN + halfW + 6, y, halfW, boxH, 2, 2, 'FD')

  // Left card: Prepared For / Bill To
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.2)
  doc.setTextColor(...SLATE_500)
  doc.text(isInvoice ? 'BILL TO' : 'PREPARED FOR', MARGIN + 4, y + 6)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.setTextColor(...NAVY)
  doc.text(quote.clientName || 'Client', MARGIN + 4, y + 11.5)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...SLATE_700)
  let cy = y + 16.5
  for (const line of clientBlockLines) {
    doc.text(line, MARGIN + 4, cy)
    cy += 4.5
  }

  // Right card: Job & Site
  const jx = MARGIN + halfW + 10
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.2)
  doc.setTextColor(...SLATE_500)
  doc.text('JOB & SITE LOCATION', jx, y + 6)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...NAVY)
  doc.text(titleLines, jx, y + 11.5)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...SLATE_700)
  if (jobAddressLines.length > 0) {
    doc.text(jobAddressLines, jx, y + 11.5 + titleLines.length * 4.6)
  }

  y += boxH + 6

  // Scope notes
  if (quote.scopeNotes?.trim()) {
    const scopeLines = doc.splitTextToSize(quote.scopeNotes.trim(), CONTENT_WIDTH - 8) as string[]
    const scopeBoxH = 8 + scopeLines.length * 4.2
    y = ensureSpace(scopeBoxH + 4, y)
    doc.setFillColor(...SLATE_100)
    doc.roundedRect(MARGIN, y, CONTENT_WIDTH, scopeBoxH, 1.5, 1.5, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.setTextColor(...NAVY)
    doc.text('SCOPE OF WORK', MARGIN + 4, y + 5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...SLATE_700)
    doc.text(scopeLines, MARGIN + 4, y + 9.5)
    y += scopeBoxH + 6
  }

  // ==================== ITEMIZED TABLE ====================
  // Columns: Description (94), Qty (24), Unit Price (30), Total (34) = 182mm
  const colDescX = MARGIN + 3
  const colDescW = 90
  const colQtyRight = MARGIN + 118
  const colUnitRight = MARGIN + 148
  const colTotalRight = PAGE_WIDTH - MARGIN - 3

  const drawTableHeader = (topY: number): number => {
    doc.setFillColor(...NAVY)
    doc.roundedRect(MARGIN, topY, CONTENT_WIDTH, 8.5, 1.5, 1.5, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...WHITE)
    doc.text('DESCRIPTION', colDescX, topY + 5.7)
    doc.text('QTY', colQtyRight, topY + 5.7, { align: 'right' })
    doc.text('UNIT PRICE', colUnitRight, topY + 5.7, { align: 'right' })
    doc.text('TOTAL', colTotalRight, topY + 5.7, { align: 'right' })
    return topY + 8.5
  }

  y = ensureSpace(24, y)
  y = drawTableHeader(y)

  quote.lineItems.forEach((item, idx) => {
    const typeTag = item.type === 'labor' ? 'Labor' : 'Material'
    const descLines = doc.splitTextToSize(item.name || 'Item', colDescW) as string[]
    const noteLines = item.description?.trim()
      ? (doc.splitTextToSize(item.description.trim(), colDescW) as string[]).slice(0, 2)
      : []
    const rowH = Math.max(9.5, 5 + descLines.length * 4.2 + noteLines.length * 3.4)

    if (y + rowH > FOOTER_SAFE_BOTTOM) {
      y = ensureSpace(rowH + 12, y)
      y = drawTableHeader(y)
    }

    if (idx % 2 === 1) {
      doc.setFillColor(...SLATE_50)
      doc.rect(MARGIN, y, CONTENT_WIDTH, rowH, 'F')
    }

    doc.setDrawColor(...SLATE_200)
    doc.setLineWidth(0.2)
    doc.line(MARGIN, y + rowH, PAGE_WIDTH - MARGIN, y + rowH)

    // Description
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(...NAVY)
    doc.text(descLines, colDescX, y + 5.2)

    let subY = y + 5.2 + descLines.length * 4
    if (noteLines.length > 0) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(...SLATE_500)
      doc.text(noteLines, colDescX, subY)
    } else {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.setTextColor(...SLATE_500)
      doc.text(typeTag, colDescX, subY - 0.5)
    }

    // Qty, Unit Price, Total (ONLY client-facing values!)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.8)
    doc.setTextColor(...SLATE_700)
    doc.text(`${item.qty} ${item.unit}`, colQtyRight, y + 5.4, { align: 'right' })
    doc.text(pdfCurrency(item.clientPrice, sym), colUnitRight, y + 5.4, {
      align: 'right',
    })

    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...NAVY)
    doc.text(pdfCurrency(calculateLineTotal(item), sym), colTotalRight, y + 5.4, {
      align: 'right',
    })

    y += rowH
  })

  // ==================== TOTALS BLOCK ====================
  y += 5
  const hasDiscount = quote.discountAmount > 0
  const totalsBoxH = hasDiscount ? 36 : 30
  y = ensureSpace(totalsBoxH + 8, y)

  const totW = 78
  const totX = PAGE_WIDTH - MARGIN - totW
  doc.setFillColor(...SLATE_50)
  doc.setDrawColor(...SLATE_200)
  doc.setLineWidth(0.3)
  doc.roundedRect(totX, y, totW, totalsBoxH, 2, 2, 'FD')

  let ty = y + 6.5
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...SLATE_700)
  doc.text('Subtotal', totX + 4, ty)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...NAVY)
  doc.text(pdfCurrency(quote.subtotal, sym), totX + totW - 4, ty, { align: 'right' })
  ty += 6

  if (hasDiscount) {
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(...EMERALD_DARK)
    doc.text(formatDiscountLabel(quote.discountType, quote.discountValue), totX + 4, ty)
    doc.setFont('helvetica', 'bold')
    doc.text(`-${pdfCurrency(quote.discountAmount, sym)}`, totX + totW - 4, ty, {
      align: 'right',
    })
    ty += 6
  }

  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...SLATE_700)
  doc.text(`${taxLabel} (${formatPercent(quote.taxPercent)})`, totX + 4, ty)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...NAVY)
  doc.text(pdfCurrency(quote.taxAmount, sym), totX + totW - 4, ty, { align: 'right' })
  ty += 4.5

  // Grand Total highlight strip
  doc.setFillColor(...NAVY)
  doc.roundedRect(totX, ty, totW, totalsBoxH - (ty - y), 0, 0, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.setTextColor(...WHITE)
  doc.text('GRAND TOTAL', totX + 4, ty + 7.2)
  doc.setTextColor(110, 231, 183)
  doc.text(pdfCurrency(quote.total, sym), totX + totW - 4, ty + 7.2, {
    align: 'right',
  })

  y += totalsBoxH + 8

  // ==================== SITE PHOTOS (2-COLUMN GRID) ====================
  if (photos.length > 0) {
    y = ensureSpace(56, y)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(...NAVY)
    doc.text(`SITE PHOTOS (${photos.length})`, MARGIN, y)
    doc.setDrawColor(...EMERALD)
    doc.setLineWidth(0.6)
    doc.line(MARGIN, y + 1.5, MARGIN + 26, y + 1.5)
    y += 5

    const gap = 5
    const cardW = (CONTENT_WIDTH - gap) / 2
    const imgH = 44
    const captionH = 7
    const cardH = imgH + captionH

    for (let i = 0; i < photos.length; i += 2) {
      y = ensureSpace(cardH + 5, y)
      const rowPhotos = photos.slice(i, i + 2)
      rowPhotos.forEach((photo, colIdx) => {
        const px = MARGIN + colIdx * (cardW + gap)
        doc.setFillColor(...WHITE)
        doc.setDrawColor(...SLATE_200)
        doc.setLineWidth(0.3)
        doc.roundedRect(px, y, cardW, cardH, 1.5, 1.5, 'FD')

        const fitted = fitDimensions(photo.width, photo.height, cardW - 2, imgH - 2)
        const ix = px + (cardW - fitted.w) / 2
        const iy = y + (imgH - fitted.h) / 2
        safeAddImage(doc, photo.dataUrl, photo.mimeType, ix, iy, fitted.w, fitted.h)

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7.5)
        doc.setTextColor(...SLATE_700)
        const caption = (photo.caption?.trim() || photo.fileName || `Photo ${i + colIdx + 1}`).slice(0, 44)
        doc.text(caption, px + 3, y + imgH + 4.2)
      })
      y += cardH + gap
    }
    y += 3
  }

  // ==================== TERMS & CONDITIONS ====================
  if (termsText) {
    const termsLines = doc.splitTextToSize(termsText, CONTENT_WIDTH - 4) as string[]
    const termsH = 9 + termsLines.length * 3.8
    y = ensureSpace(termsH + 4, y)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.2)
    doc.setTextColor(...NAVY)
    doc.text('TERMS & CONDITIONS', MARGIN, y + 3)
    doc.setDrawColor(...SLATE_200)
    doc.setLineWidth(0.3)
    doc.line(MARGIN, y + 4.5, PAGE_WIDTH - MARGIN, y + 4.5)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.8)
    doc.setTextColor(...SLATE_700)
    doc.text(termsLines, MARGIN, y + 8.5)
    y += termsH + 6
  }

  // ==================== CLIENT APPROVAL SIGNATURE BLOCK ====================
  const sigBoxH = 34
  y = ensureSpace(sigBoxH + 4, y)
  doc.setFillColor(...SLATE_50)
  doc.setDrawColor(...SLATE_200)
  doc.setLineWidth(0.35)
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, sigBoxH, 2, 2, 'FD')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.8)
  doc.setTextColor(...NAVY)
  doc.text(
    isInvoice ? 'CLIENT ACKNOWLEDGEMENT' : 'CLIENT APPROVAL & ACCEPTANCE',
    MARGIN + 4,
    y + 5.8,
  )

  if (quote.signature?.dataUrl) {
    safeAddImage(doc, quote.signature.dataUrl, 'image/png', MARGIN + 6, y + 7.5, 58, 17)
    doc.setDrawColor(...SLATE_700)
    doc.setLineWidth(0.3)
    doc.line(MARGIN + 4, y + 25.5, MARGIN + 92, y + 25.5)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.2)
    doc.setTextColor(...NAVY)
    doc.text(
      `Signed by: ${quote.signature.signedByName || quote.clientName || 'Client'}`,
      MARGIN + 4,
      y + 30.2,
    )

    const signedDateTime = new Date(quote.signature.signedAt)
    const timestamp = Number.isNaN(signedDateTime.getTime())
      ? formatShortDate(quote.signature.signedAt)
      : `${formatShortDate(quote.signature.signedAt)} • ${signedDateTime.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })}`

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.2)
    doc.setTextColor(...SLATE_700)
    doc.text(`Timestamp: ${timestamp}`, PAGE_WIDTH - MARGIN - 4, y + 25.2, {
      align: 'right',
    })
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...EMERALD_DARK)
    doc.text('Digitally Captured On-Site', PAGE_WIDTH - MARGIN - 4, y + 30.2, {
      align: 'right',
    })
  } else {
    doc.setDrawColor(...SLATE_500)
    doc.setLineWidth(0.3)
    doc.line(MARGIN + 4, y + 24, MARGIN + 96, y + 24)
    doc.line(PAGE_WIDTH - MARGIN - 54, y + 24, PAGE_WIDTH - MARGIN - 4, y + 24)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.8)
    doc.setTextColor(...SLATE_500)
    doc.text('Authorized Client Signature & Printed Name', MARGIN + 4, y + 29)
    doc.text('Date', PAGE_WIDTH - MARGIN - 54, y + 29)
  }

  // ==================== FOOTERS & FREE TIER WATERMARK ====================
  const pageCount = doc.getNumberOfPages()
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p)
    doc.setDrawColor(...SLATE_200)
    doc.setLineWidth(0.25)
    doc.line(MARGIN, PAGE_HEIGHT - 12, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 12)

    if (!isPro) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(...SLATE_500)
      doc.text('Created with QuoteSnap', MARGIN, PAGE_HEIGHT - 7.5)
    } else {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(...SLATE_500)
      doc.text(companyName, MARGIN, PAGE_HEIGHT - 7.5)
    }

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...SLATE_500)
    doc.text(`Page ${p} of ${pageCount}`, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 7.5, {
      align: 'right',
    })
  }

  return {
    doc,
    fileName: buildPdfFileName(quote),
  }
}
