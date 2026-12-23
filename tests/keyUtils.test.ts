import { describe, expect, it } from 'vitest'
import {
  applyCheckout,
  applyDescriptionUpdate,
  applyReturn,
  canCheckout,
  canReturn,
  computeStats,
  createKeyRecord,
  displayOptional,
  filterKeys,
  formatHolderLabel,
  makeKeyId,
  normalizeKeyRecord,
  summarizeKeysForRemoval,
  syncReportInfo,
  validateAddKeyRequest,
  validateCheckoutRequest,
  validateUpdateKeyRequest
} from '../src/shared/keyUtils'
import type { KeyRecord } from '../src/shared/types'

const sampleKey: KeyRecord = {
  id: '126A1::102::0',
  keyNumber: '126A1',
  roomNumber: '102',
  description: null,
  availableQty: 2,
  totalQty: 2,
  issuedQty: 0
}

describe('makeKeyId', () => {
  it('builds a stable id from key number, room, and index', () => {
    expect(makeKeyId('126A1', '102', 0)).toBe('126A1::102::0')
    expect(makeKeyId('126A16', null, 3)).toBe('126A16::none::3')
  })
})

describe('normalizeKeyRecord', () => {
  it('clamps negative issued quantities to zero', () => {
    const normalized = normalizeKeyRecord(
      {
        keyNumber: '126C14',
        roomNumber: '172',
        description: null,
        availableQty: 2,
        totalQty: 3,
        issuedQty: -1
      },
      0
    )

    expect(normalized.issuedQty).toBe(0)
    expect(normalized.availableQty).toBe(2)
  })

  it('derives total from available and issued when source data is inconsistent', () => {
    const normalized = normalizeKeyRecord(
      {
        keyNumber: '126',
        roomNumber: 'Master',
        description: 'Master',
        availableQty: 8,
        totalQty: 6,
        issuedQty: 2
      },
      1
    )

    expect(normalized.totalQty).toBe(10)
  })
})

describe('filterKeys', () => {
  const keys: KeyRecord[] = [
    sampleKey,
    {
      ...sampleKey,
      id: '126A::Submaster::1',
      keyNumber: '126A',
      roomNumber: 'Submaster',
      description: 'A Downstairs classrooms'
    }
  ]

  it('returns all keys for empty query', () => {
    expect(filterKeys(keys, '')).toHaveLength(2)
    expect(filterKeys(keys, '   ')).toHaveLength(2)
  })

  it('matches key number, room, and description case-insensitively', () => {
    expect(filterKeys(keys, '126a1')).toHaveLength(1)
    expect(filterKeys(keys, 'submaster')).toHaveLength(1)
    expect(filterKeys(keys, 'downstairs')).toHaveLength(1)
  })
})

describe('checkout and return rules', () => {
  it('allows checkout when quantity is available', () => {
    expect(canCheckout(sampleKey, 1)).toBe(true)
    expect(canCheckout(sampleKey, 3)).toBe(false)
    expect(canCheckout(sampleKey, 0)).toBe(false)
  })

  it('updates quantities on checkout', () => {
    const updated = applyCheckout(sampleKey, 1)
    expect(updated.availableQty).toBe(1)
    expect(updated.issuedQty).toBe(1)
  })

  it('allows return when keys are issued', () => {
    const issued = applyCheckout(sampleKey, 2)
    expect(canReturn(issued, 1)).toBe(true)
    expect(canReturn(issued, 3)).toBe(false)
  })

  it('updates quantities on return', () => {
    const issued = applyCheckout(sampleKey, 2)
    const returned = applyReturn(issued, 1)
    expect(returned.availableQty).toBe(1)
    expect(returned.issuedQty).toBe(1)
  })
})

describe('computeStats', () => {
  it('aggregates inventory totals', () => {
    const keys: KeyRecord[] = [
      sampleKey,
      { ...sampleKey, id: '126::Master::1', availableQty: 6, issuedQty: 2, totalQty: 8 }
    ]

    expect(computeStats(keys, 5)).toEqual({
      totalRecords: 2,
      availableKeys: 8,
      issuedKeys: 2,
      activeCheckouts: 5
    })
  })
})

describe('formatHolderLabel', () => {
  it('combines rank and name when both are present', () => {
    expect(formatHolderLabel('SSgt', 'Smith, J')).toBe('SSgt Smith, J')
  })

  it('returns name alone when rank is missing', () => {
    expect(formatHolderLabel('', 'Smith, J')).toBe('Smith, J')
    expect(formatHolderLabel(undefined, 'Smith, J')).toBe('Smith, J')
  })
})

describe('add and remove key helpers', () => {
  it('validates add key requests', () => {
    expect(validateAddKeyRequest({ keyNumber: '', totalQty: 1 })).toBe('Key number is required.')
    expect(validateAddKeyRequest({ keyNumber: '126X', totalQty: 0 })).toBe(
      'Total quantity must be at least 1.'
    )
    expect(validateAddKeyRequest({ keyNumber: '126X', totalQty: 2 })).toBeNull()
  })

  it('creates a new key record with all quantity available', () => {
    const key = createKeyRecord(
      { keyNumber: ' 126NEW ', roomNumber: ' 999 ', description: ' Test ', totalQty: 3 },
      42
    )

    expect(key).toEqual({
      id: '126NEW::999::42',
      keyNumber: '126NEW',
      roomNumber: '999',
      description: 'Test',
      availableQty: 3,
      totalQty: 3,
      issuedQty: 0
    })
  })

  it('syncs report info from current key list', () => {
    const keys: KeyRecord[] = [
      sampleKey,
      createKeyRecord({ keyNumber: '126B', totalQty: 2 }, 1)
    ]

    const synced = syncReportInfo(keys, {
      title: 'Current Key Inventory',
      reportDate: 'May 6',
      differentKeyCores: 0,
      totalKeys: 0,
      availableKeys: 0,
      issuedKeys: 0
    })

    expect(synced.differentKeyCores).toBe(2)
    expect(synced.totalKeys).toBe(4)
    expect(synced.availableKeys).toBe(4)
    expect(synced.issuedKeys).toBe(0)
  })

  it('summarizes keys selected for removal', () => {
    const keys: KeyRecord[] = [
      sampleKey,
      { ...sampleKey, id: '126A2::104::1', keyNumber: '126A2', issuedQty: 2, availableQty: 0, totalQty: 2 }
    ]

    expect(summarizeKeysForRemoval(keys)).toEqual({
      count: 2,
      issuedCount: 2,
      availableCount: 2
    })
  })
})

describe('description updates', () => {
  it('trims description and stores blanks as null without changing quantities', () => {
    const updated = applyDescriptionUpdate(
      { ...sampleKey, description: 'Old', availableQty: 1, issuedQty: 1 },
      '  Classroom door  '
    )

    expect(updated.description).toBe('Classroom door')
    expect(updated.keyNumber).toBe(sampleKey.keyNumber)
    expect(updated.availableQty).toBe(1)
    expect(updated.issuedQty).toBe(1)
    expect(updated.totalQty).toBe(sampleKey.totalQty)
    expect(applyDescriptionUpdate(sampleKey, '   ').description).toBeNull()
  })

  it('requires a key id to update a description', () => {
    expect(validateUpdateKeyRequest({ keyId: '', description: 'New' })).toBe(
      'Key record is required.'
    )
    expect(validateUpdateKeyRequest({ keyId: '126A1::102::0', description: 'New' })).toBeNull()
  })
})

describe('checkout validation', () => {
  const validRequest = {
    keyId: '126A1::102::0',
    holderName: 'Smith, John A',
    holderRank: 'SSgt',
    holderUnit: '42 TRS',
    purpose: 'Duty',
    quantity: 1,
    issuedBy: 'TSgt Rivera'
  }

  it('requires issued by and the existing holder fields', () => {
    expect(validateCheckoutRequest({ ...validRequest, issuedBy: '  ' })).toBe(
      'Issued by is required.'
    )
    expect(validateCheckoutRequest(validRequest)).toBeNull()
  })
})

describe('displayOptional', () => {
  it('shows an em dash when a value is missing', () => {
    expect(displayOptional(undefined)).toBe('—')
    expect(displayOptional('')).toBe('—')
    expect(displayOptional('  Rivera ')).toBe('Rivera')
  })
})
