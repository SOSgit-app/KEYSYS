import { describe, expect, it } from 'vitest'
import {
  backupFilename,
  createBackupPayload,
  validateBackup
} from '../src/shared/backupUtils'
import type { InventoryData, Transaction } from '../src/shared/types'

const sampleInventory: InventoryData = {
  reportInfo: {
    title: 'Current Key Inventory',
    reportDate: 'May 6',
    differentKeyCores: 1,
    totalKeys: 2,
    availableKeys: 2,
    issuedKeys: 0
  },
  keys: [
    {
      id: '126A1::102::0',
      keyNumber: '126A1',
      roomNumber: '102',
      description: null,
      availableQty: 2,
      totalQty: 2,
      issuedQty: 0
    }
  ]
}

const sampleTransactions: Transaction[] = [
  {
    id: 'tx-1',
    keyId: '126A1::102::0',
    keyNumber: '126A1',
    roomNumber: '102',
    type: 'checkout',
    holderName: 'Smith, J',
    holderRank: 'SSgt',
    holderUnit: '42 TRS',
    purpose: 'Inspection',
    quantity: 1,
    timestamp: '2026-06-05T12:00:00.000Z',
    notes: ''
  }
]

describe('backupFilename', () => {
  it('creates a timestamped json filename', () => {
    expect(backupFilename(new Date('2026-06-05T14:30:45.123Z'))).toBe(
      'keysys-backup-2026-06-05_14-30-45.json'
    )
  })
})

describe('createBackupPayload', () => {
  it('strips runtime ids from key records', () => {
    const backup = createBackupPayload(sampleInventory, sampleTransactions)

    expect(backup.version).toBe(1)
    expect(backup.inventory.keys[0]).not.toHaveProperty('id')
    expect(backup.inventory.keys[0].keyNumber).toBe('126A1')
    expect(backup.transactions).toHaveLength(1)
  })
})

describe('validateBackup', () => {
  it('accepts a valid backup object', () => {
    const backup = createBackupPayload(sampleInventory, sampleTransactions)
    expect(validateBackup(backup).savedAt).toBe(backup.savedAt)
  })

  it('rejects invalid backup data', () => {
    expect(() => validateBackup(null)).toThrow('not a valid JSON object')
    expect(() => validateBackup({ version: 99 })).toThrow('Unsupported backup file version')
    expect(() => validateBackup({ version: 1 })).toThrow('missing save timestamp')
  })
})
