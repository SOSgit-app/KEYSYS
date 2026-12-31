import type { InventoryData, KeyRecord } from './types'
import { normalizeKeyRecord } from './keyUtils'

export interface StoredInventory {
  reportInfo: InventoryData['reportInfo']
  keys: Array<Omit<KeyRecord, 'id'>>
}

export function parseStoredInventory(raw: unknown): InventoryData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid inventory data.')
  }

  const data = raw as Partial<StoredInventory>
  if (!data.reportInfo || !Array.isArray(data.keys)) {
    throw new Error('Invalid inventory data.')
  }

  return {
    reportInfo: data.reportInfo,
    keys: data.keys.map((key, index) => normalizeKeyRecord(key, index))
  }
}

export function serializeInventory(data: InventoryData): StoredInventory {
  return {
    reportInfo: data.reportInfo,
    keys: data.keys.map(({ id: _id, ...rest }) => rest)
  }
}
