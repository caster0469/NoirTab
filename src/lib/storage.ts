export type StorageBackend = 'sync' | 'local'

export function isChromeStorageSyncAvailable(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.sync)
}

export function getStorageBackend(): StorageBackend {
  return isChromeStorageSyncAvailable() ? 'sync' : 'local'
}

export async function getStorageItem<T>(key: string, fallback: T): Promise<T> {
  if (isChromeStorageSyncAvailable()) {
    const result = await chrome.storage.sync.get(key)
    return key in result ? (result[key] as T) : fallback
  }

  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) {
      return fallback
    }
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export async function setStorageItem<T>(key: string, value: T): Promise<void> {
  if (isChromeStorageSyncAvailable()) {
    await chrome.storage.sync.set({ [key]: value })
    return
  }

  window.localStorage.setItem(key, JSON.stringify(value))
}

export async function removeStorageItem(key: string): Promise<void> {
  if (isChromeStorageSyncAvailable()) {
    await chrome.storage.sync.remove(key)
    return
  }

  window.localStorage.removeItem(key)
}

export const storage = {
  get: getStorageItem,
  set: setStorageItem,
  remove: removeStorageItem,
  getBackend: getStorageBackend,
  isSyncAvailable: isChromeStorageSyncAvailable,
}
