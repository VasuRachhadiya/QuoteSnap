export const DB_NAME = 'quotesnap_db'
export const DB_VERSION = 1

export type StoreName = 'quotes' | 'photos' | 'rateBook' | 'profile' | 'assets'

let dbPromise: Promise<IDBDatabase> | null = null

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error ?? new Error('IndexedDB request failed'))
  })
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () =>
      reject(tx.error ?? new Error('IndexedDB transaction failed'))
    tx.onabort = () =>
      reject(tx.error ?? new Error('IndexedDB transaction aborted'))
  })
}

export function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this environment.'))
      return
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result

      if (!db.objectStoreNames.contains('quotes')) {
        const quoteStore = db.createObjectStore('quotes', { keyPath: 'id' })
        quoteStore.createIndex('status', 'status', { unique: false })
        quoteStore.createIndex('updatedAt', 'updatedAt', { unique: false })
        quoteStore.createIndex('createdAt', 'createdAt', { unique: false })
        quoteStore.createIndex('quoteNumber', 'quoteNumber', { unique: false })
      }

      if (!db.objectStoreNames.contains('photos')) {
        const photoStore = db.createObjectStore('photos', { keyPath: 'id' })
        photoStore.createIndex('quoteId', 'quoteId', { unique: false })
      }

      if (!db.objectStoreNames.contains('rateBook')) {
        const rateStore = db.createObjectStore('rateBook', { keyPath: 'id' })
        rateStore.createIndex('type', 'type', { unique: false })
        rateStore.createIndex('category', 'category', { unique: false })
      }

      if (!db.objectStoreNames.contains('profile')) {
        db.createObjectStore('profile', { keyPath: 'id' })
      }

      if (!db.objectStoreNames.contains('assets')) {
        db.createObjectStore('assets', { keyPath: 'id' })
      }
    }

    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        dbPromise = null
      }
      resolve(db)
    }

    request.onerror = () => {
      dbPromise = null
      reject(request.error ?? new Error('Unable to open QuoteSnap database.'))
    }

    request.onblocked = () => {
      reject(new Error('Database upgrade blocked by another open tab.'))
    }
  })

  return dbPromise
}

export async function idbGet<T>(
  storeName: StoreName,
  key: IDBValidKey,
): Promise<T | undefined> {
  const db = await openDatabase()
  const tx = db.transaction(storeName, 'readonly')
  const store = tx.objectStore(storeName)
  const result = await requestToPromise<T | undefined>(store.get(key))
  await transactionDone(tx)
  return result
}

export async function idbGetAll<T>(storeName: StoreName): Promise<T[]> {
  const db = await openDatabase()
  const tx = db.transaction(storeName, 'readonly')
  const store = tx.objectStore(storeName)
  const result = await requestToPromise<T[]>(store.getAll())
  await transactionDone(tx)
  return result
}

export async function idbGetAllByIndex<T>(
  storeName: StoreName,
  indexName: string,
  value: IDBValidKey,
): Promise<T[]> {
  const db = await openDatabase()
  const tx = db.transaction(storeName, 'readonly')
  const index = tx.objectStore(storeName).index(indexName)
  const result = await requestToPromise<T[]>(index.getAll(value))
  await transactionDone(tx)
  return result
}

export async function idbPut<T>(storeName: StoreName, value: T): Promise<T> {
  const db = await openDatabase()
  const tx = db.transaction(storeName, 'readwrite')
  tx.objectStore(storeName).put(value)
  await transactionDone(tx)
  return value
}

export async function idbPutMany<T>(
  storeName: StoreName,
  values: readonly T[],
): Promise<void> {
  if (values.length === 0) return
  const db = await openDatabase()
  const tx = db.transaction(storeName, 'readwrite')
  const store = tx.objectStore(storeName)
  for (const value of values) {
    store.put(value)
  }
  await transactionDone(tx)
}

export async function idbDelete(
  storeName: StoreName,
  key: IDBValidKey,
): Promise<void> {
  const db = await openDatabase()
  const tx = db.transaction(storeName, 'readwrite')
  tx.objectStore(storeName).delete(key)
  await transactionDone(tx)
}

export async function idbDeleteByIndex(
  storeName: StoreName,
  indexName: string,
  value: IDBValidKey,
): Promise<void> {
  const db = await openDatabase()
  const tx = db.transaction(storeName, 'readwrite')
  const index = tx.objectStore(storeName).index(indexName)
  const keys = await requestToPromise<IDBValidKey[]>(index.getAllKeys(value))
  const store = tx.objectStore(storeName)
  for (const key of keys) {
    store.delete(key)
  }
  await transactionDone(tx)
}

export async function idbClearAllStores(): Promise<void> {
  const stores: StoreName[] = ['quotes', 'photos', 'rateBook', 'profile', 'assets']
  const db = await openDatabase()
  const tx = db.transaction(stores, 'readwrite')
  for (const name of stores) {
    tx.objectStore(name).clear()
  }
  await transactionDone(tx)
}

export async function idbCount(storeName: StoreName): Promise<number> {
  const db = await openDatabase()
  const tx = db.transaction(storeName, 'readonly')
  const count = await requestToPromise<number>(tx.objectStore(storeName).count())
  await transactionDone(tx)
  return count
}

export async function estimateDatabaseSizeBytes(): Promise<number> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.storage &&
    typeof navigator.storage.estimate === 'function'
  ) {
    try {
      const estimate = await navigator.storage.estimate()
      if (typeof estimate.usage === 'number' && estimate.usage > 0) {
        return estimate.usage
      }
    } catch {
      // Fallback below
    }
  }

  const stores: StoreName[] = ['quotes', 'photos', 'rateBook', 'profile', 'assets']
  let total = 0
  for (const name of stores) {
    const records = await idbGetAll<unknown>(name)
    total += JSON.stringify(records).length
  }
  return total
}
