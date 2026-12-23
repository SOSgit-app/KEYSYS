import { describe, expect, it } from 'vitest'
import {
  rebuildInventoryQuantities,
  removeTransactions,
  selectTransactionsForDeletion
} from '../src/shared/transactionUtils'
import type { KeyRecord, Transaction } from '../src/shared/types'

const baseKey: KeyRecord = {
  id: 'key-1',
  keyNumber: '126A1',
  roomNumber: '102',
  description: null,
  availableQty: 0,
  totalQty: 2,
  issuedQty: 2
}

const now = new Date('2026-06-05T12:00:00.000Z').getTime()

const transactions: Transaction[] = [
  {
    id: 'tx-recent',
    keyId: 'key-1',
    keyNumber: '126A1',
    roomNumber: '102',
    type: 'checkout',
    holderName: 'Smith, J',
    holderRank: 'SSgt',
    holderUnit: '42 TRS',
    purpose: 'Duty',
    quantity: 1,
    timestamp: '2026-06-05T11:00:00.000Z',
    notes: ''
  },
  {
    id: 'tx-old',
    keyId: 'key-1',
    keyNumber: '126A1',
    roomNumber: '102',
    type: 'return',
    holderName: 'Smith, J',
    holderRank: 'SSgt',
    holderUnit: '',
    purpose: '',
    quantity: 1,
    timestamp: '2026-06-03T11:00:00.000Z',
    notes: ''
  }
]

describe('selectTransactionsForDeletion', () => {
  it('selects transactions from the last 24 hours', () => {
    const result = selectTransactionsForDeletion(transactions, 'last24h', new Set(), now)
    expect(result.map((tx) => tx.id)).toEqual(['tx-recent'])
  })

  it('selects transactions older than 24 hours', () => {
    const result = selectTransactionsForDeletion(transactions, 'olderThan24h', new Set(), now)
    expect(result.map((tx) => tx.id)).toEqual(['tx-old'])
  })

  it('selects only checked transactions', () => {
    const result = selectTransactionsForDeletion(
      transactions,
      'selected',
      new Set(['tx-recent']),
      now
    )
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('tx-recent')
  })
})

describe('rebuildInventoryQuantities', () => {
  it('recalculates available and issued counts from remaining transactions', () => {
    const updated = rebuildInventoryQuantities([baseKey], [
      {
        ...transactions[0],
        quantity: 2
      }
    ])

    expect(updated[0].issuedQty).toBe(2)
    expect(updated[0].availableQty).toBe(0)
  })
})

describe('removeTransactions', () => {
  it('removes transactions by id', () => {
    const remaining = removeTransactions(transactions, new Set(['tx-old']))
    expect(remaining).toHaveLength(1)
    expect(remaining[0].id).toBe('tx-recent')
  })
})
