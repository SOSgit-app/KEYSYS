import type { InventoryData, IssuedKeyForm, Transaction } from '@shared/types'
import type { KeysysDataStore } from '@shared/keysysService'
import { parseStoredInventory, serializeInventory } from '@shared/inventoryFormat'
import { rebuildIssuancesFromTransactions } from '@shared/issuanceUtils'

const DB_NAME = 'keysys-web'
const DB_VERSION = 1
const STORE_NAME = 'kv'

const INVENTORY_KEY = 'inventory'
const TRANSACTIONS_KEY = 'transactions'
const ISSUANCES_KEY = 'issuances'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Failed to open browser storage.'))
  })
}

function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Browser storage request failed.'))
  })
}

async function readValue<T>(key: string): Promise<T | undefined> {
  const db = await openDatabase()
  try {
    const tx = db.transaction(STORE_NAME, 'readonly')
    return await idbRequest(tx.objectStore(STORE_NAME).get(key) as IDBRequest<T | undefined>)
  } finally {
    db.close()
  }
}

async function writeValue(key: string, value: unknown): Promise<void> {
  const db = await openDatabase()
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    await idbRequest(tx.objectStore(STORE_NAME).put(value, key))
  } finally {
    db.close()
  }
}

async function loadSeedInventory(): Promise<unknown> {
  const seedUrl = `${import.meta.env.BASE_URL}key_inventory.json`
  const response = await fetch(seedUrl)
  if (!response.ok) {
    throw new Error('Failed to load the seed key inventory.')
  }
  return response.json()
}

export function createIndexedDbStore(): KeysysDataStore {
  let ready: Promise<void> | null = null

  async function ensureReady(): Promise<void> {
    if (!ready) {
      ready = (async () => {
        const existing = await readValue<unknown>(INVENTORY_KEY)
        if (existing) return

        const seed = await loadSeedInventory()
        await writeValue(INVENTORY_KEY, serializeInventory(parseStoredInventory(seed)))
        await writeValue(TRANSACTIONS_KEY, [])
        await writeValue(ISSUANCES_KEY, [])
      })()
    }
    await ready
  }

  return {
    async getInventory() {
      await ensureReady()
      const raw = await readValue<unknown>(INVENTORY_KEY)
      return parseStoredInventory(raw)
    },
    async setInventory(data: InventoryData) {
      await ensureReady()
      await writeValue(INVENTORY_KEY, serializeInventory(data))
    },
    async getTransactions() {
      await ensureReady()
      return (await readValue<Transaction[]>(TRANSACTIONS_KEY)) ?? []
    },
    async setTransactions(transactions: Transaction[]) {
      await ensureReady()
      await writeValue(TRANSACTIONS_KEY, transactions)
    },
    async getIssuances() {
      await ensureReady()
      const stored = await readValue<IssuedKeyForm[] | undefined>(ISSUANCES_KEY)
      if (stored) return stored

      const transactions = (await readValue<Transaction[]>(TRANSACTIONS_KEY)) ?? []
      const rebuilt = rebuildIssuancesFromTransactions(transactions)
      await writeValue(ISSUANCES_KEY, rebuilt)
      return rebuilt
    },
    async setIssuances(issuances: IssuedKeyForm[]) {
      await ensureReady()
      await writeValue(ISSUANCES_KEY, issuances)
    }
  }
}

export const WEB_PROFILE_INFO = {
  profilePath: 'This browser (IndexedDB)',
  currentPath: 'This browser (IndexedDB)',
  backupsPath: 'Downloaded backup files',
  backupCount: 0
}
