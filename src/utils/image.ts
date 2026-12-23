export interface CompressedImageResult {
  dataUrl: string
  mimeType: string
  width: number
  height: number
  sizeBytes: number
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('Failed to read image file.'))
      }
    }
    reader.onerror = () =>
      reject(reader.error ?? new Error('Unable to read image.'))
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Unsupported or corrupted image file.'))
    img.src = src
  })
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',')
  if (commaIdx === -1) return dataUrl.length
  const base64 = dataUrl.slice(commaIdx + 1)
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding)
}

export async function compressImageFile(
  file: File,
  options: {
    maxDimension: number
    maxWidth?: number
    quality: number
    preserveTransparency?: boolean
  },
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file.')
  }

  const rawDataUrl = await readFileAsDataUrl(file)
  const img = await loadImage(rawDataUrl)

  const srcWidth = img.naturalWidth || img.width
  const srcHeight = img.naturalHeight || img.height
  if (!srcWidth || !srcHeight) {
    throw new Error('Could not determine image dimensions.')
  }

  const dimScale = options.maxDimension / Math.max(srcWidth, srcHeight)
  const widthScale = options.maxWidth ? options.maxWidth / srcWidth : 1
  const scale = Math.min(1, dimScale, widthScale)

  const width = Math.max(1, Math.round(srcWidth * scale))
  const height = Math.max(1, Math.round(srcHeight * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas compression unavailable on this device.')
  }

  const hasAlphaType =
    options.preserveTransparency &&
    (file.type === 'image/png' ||
      file.type === 'image/webp' ||
      file.type === 'image/svg+xml')

  let mimeType = hasAlphaType ? 'image/webp' : 'image/jpeg'
  if (!hasAlphaType) {
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, width, height)
  }

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, width, height)

  let dataUrl = canvas.toDataURL(mimeType, options.quality)

  // Older WebViews might fall back to PNG if WebP encoding isn't supported
  if (mimeType === 'image/webp' && !dataUrl.startsWith('data:image/webp')) {
    mimeType = 'image/png'
    dataUrl = canvas.toDataURL(mimeType)
  }

  // Release canvas backing buffer early for low-RAM Android devices
  canvas.width = 0
  canvas.height = 0

  return {
    dataUrl,
    mimeType,
    width,
    height,
    sizeBytes: estimateDataUrlBytes(dataUrl),
  }
}
