import type {
  BackupPayload,
  BusinessProfile,
  LogoAsset,
  PhotoAttachment,
  Quote,
  RateBookItem,
} from '../types/models.ts'
import { DEFAULT_BUSINESS_PROFILE } from '../types/models.ts'
import {
  idbClearAllStores,
  idbDelete,
  idbDeleteByIndex,
  idbGet,
  idbGetAll,
  idbGetAllByIndex,
  idbPut,
  idbPutMany,
} from './indexedDb.ts'
import { loadSettings, saveSettings } from './settingsStorage.ts'

// Quotes
export async function listQuotes(): Promise<Quote[]> {
  const quotes = await idbGetAll<Quote>('quotes')
  return quotes.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  )
}

export async function getQuote(id: string): Promise<Quote | undefined> {
  return idbGet<Quote>('quotes', id)
}

export async function saveQuote(
  quote: Quote,
  photosToSave?: PhotoAttachment[],
  removedPhotoIds?: string[],
): Promise<Quote> {
  const updated: Quote = { ...quote, updatedAt: new Date().toISOString() }
  await idbPut('quotes', updated)

  if (photosToSave && photosToSave.length > 0) {
    await idbPutMany('photos', photosToSave)
  }

  if (removedPhotoIds && removedPhotoIds.length > 0) {
    for (const photoId of removedPhotoIds) {
      await idbDelete('photos', photoId)
    }
  }

  return updated
}

export async function deleteQuote(id: string): Promise<void> {
  await idbDelete('quotes', id)
  await idbDeleteByIndex('photos', 'quoteId', id)
}

// Photos
export async function listPhotosForQuote(
  quoteId: string,
): Promise<PhotoAttachment[]> {
  const photos = await idbGetAllByIndex<PhotoAttachment>('photos', 'quoteId', quoteId)
  return photos.sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  )
}

export async function listAllPhotos(): Promise<PhotoAttachment[]> {
  return idbGetAll<PhotoAttachment>('photos')
}

export async function savePhoto(photo: PhotoAttachment): Promise<PhotoAttachment> {
  return idbPut('photos', photo)
}

export async function deletePhoto(photoId: string): Promise<void> {
  return idbDelete('photos', photoId)
}

// Rate Book
export async function listRateBookItems(): Promise<RateBookItem[]> {
  const items = await idbGetAll<RateBookItem>('rateBook')
  return items.sort((a, b) => {
    if (Boolean(b.isFavorite) !== Boolean(a.isFavorite)) {
      return Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite))
    }
    return a.name.localeCompare(b.name)
  })
}

export async function saveRateBookItem(item: RateBookItem): Promise<RateBookItem> {
  const updated: RateBookItem = { ...item, updatedAt: new Date().toISOString() }
  return idbPut('rateBook', updated)
}

export async function saveRateBookItems(items: RateBookItem[]): Promise<void> {
  return idbPutMany('rateBook', items)
}

export async function deleteRateBookItem(id: string): Promise<void> {
  return idbDelete('rateBook', id)
}

// Business Profile & Logo Asset
export const PRIMARY_LOGO_ASSET_ID = 'company_logo'

export async function loadBusinessProfile(): Promise<{
  profile: BusinessProfile
  logoAsset: LogoAsset | null
}> {
  const stored = await idbGet<BusinessProfile>('profile', 'primary')
  const profile: BusinessProfile = stored
    ? { ...DEFAULT_BUSINESS_PROFILE, ...stored, id: 'primary' }
    : { ...DEFAULT_BUSINESS_PROFILE, updatedAt: new Date().toISOString() }

  let logoAsset: LogoAsset | null = null
  if (profile.logoAssetId) {
    logoAsset = (await idbGet<LogoAsset>('assets', profile.logoAssetId)) ?? null
  }
  return { profile, logoAsset }
}

export async function saveBusinessProfile(
  profile: BusinessProfile,
  logoAsset?: LogoAsset | null,
): Promise<{ profile: BusinessProfile; logoAsset: LogoAsset | null }> {
  let finalLogoId = profile.logoAssetId
  let savedLogo: LogoAsset | null = null

  if (logoAsset === null) {
    if (finalLogoId) {
      await idbDelete('assets', finalLogoId)
    }
    finalLogoId = undefined
    savedLogo = null
  } else if (logoAsset !== undefined) {
    const asset: LogoAsset = {
      ...logoAsset,
      id: PRIMARY_LOGO_ASSET_ID,
      updatedAt: new Date().toISOString(),
    }
    await idbPut('assets', asset)
    finalLogoId = asset.id
    savedLogo = asset
  } else if (finalLogoId) {
    savedLogo = (await idbGet<LogoAsset>('assets', finalLogoId)) ?? null
  }

  const nextProfile: BusinessProfile = {
    ...profile,
    id: 'primary',
    logoAssetId: finalLogoId,
    updatedAt: new Date().toISOString(),
  }
  await idbPut('profile', nextProfile)

  return { profile: nextProfile, logoAsset: savedLogo }
}

// Full offline backup export/import
export async function exportFullBackup(): Promise<BackupPayload> {
  const [quotes, photos, rateBook, { profile, logoAsset }] = await Promise.all([
    listQuotes(),
    listAllPhotos(),
    listRateBookItems(),
    loadBusinessProfile(),
  ])

  return {
    app: 'QuoteSnap',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    quotes,
    photos,
    rateBook,
    profile,
    logoAsset,
    settings: loadSettings(),
  }
}

export async function importFullBackup(payload: unknown): Promise<{
  quotesCount: number
  rateBookCount: number
  photosCount: number
}> {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid backup file format.')
  }
  const data = payload as Partial<BackupPayload>
  if (data.app !== 'QuoteSnap' || data.schemaVersion !== 1) {
    throw new Error('This file is not a compatible QuoteSnap v1 backup.')
  }
  if (!Array.isArray(data.quotes) || !Array.isArray(data.rateBook)) {
    throw new Error('Backup is missing required quotes or rate book records.')
  }

  await idbClearAllStores()
  await idbPutMany('quotes', data.quotes)
  if (Array.isArray(data.photos)) {
    await idbPutMany('photos', data.photos)
  }
  await idbPutMany('rateBook', data.rateBook)
  if (data.profile) {
    await idbPut('profile', { ...DEFAULT_BUSINESS_PROFILE, ...data.profile, id: 'primary' })
  }
  if (data.logoAsset) {
    await idbPut('assets', data.logoAsset)
  }
  if (data.settings) {
    saveSettings({
      ...loadSettings(),
      ...data.settings,
      hasSeededSampleData: true,
    })
  }

  return {
    quotesCount: data.quotes.length,
    rateBookCount: data.rateBook.length,
    photosCount: Array.isArray(data.photos) ? data.photos.length : 0,
  }
}

export async function clearAllWorkspaceData(): Promise<void> {
  await idbClearAllStores()
}
