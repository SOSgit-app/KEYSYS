import { describe, expect, it } from 'vitest'
import {
  applyReturnToIssuance,
  createIssuedKeyForm,
  filterIssuancesForKey,
  formatIssuanceOption,
  rebuildIssuancesFromTransactions
} from '../src/shared/issuanceUtils'
import type { IssuedKeyForm, Transaction } from '../src/shared/types'

const checkoutTx = (
  overrides: Partial<Transaction> & Pick<Transaction, 'id' | 'keyId' | 'quantity'>
): Transaction => ({
  keyNumber: '126A1',
  roomNumber: '102',
  type: 'checkout',
  holderName: 'Smith, J',
  holderRank: 'SSgt',
  holderUnit: '42 TRS',
  purpose: 'Duty',
  timestamp: '2026-06-05T10:00:00.000Z',
  notes: '',
  ...overrides
})

const returnTx = (
  overrides: Partial<Transaction> & Pick<Transaction, 'keyId' | 'quantity'>
): Transaction => ({
  id: 'return-1',
  keyNumber: '126A1',
  roomNumber: '102',
  type: 'return',
  holderName: 'Smith, J',
  holderRank: 'SSgt',
  holderUnit: '',
  purpose: '',
  timestamp: '2026-06-05T11:00:00.000Z',
  notes: '',
  ...overrides
})

describe('rebuildIssuancesFromTransactions', () => {
  it('tracks active issuances from checkout and return events', () => {
    const issuances = rebuildIssuancesFromTransactions([
      checkoutTx({ id: 'issue-1', keyId: 'key-1', quantity: 2 }),
      returnTx({ keyId: 'key-1', quantity: 1 }),
      checkoutTx({
        id: 'issue-2',
        keyId: 'key-2',
        keyNumber: '126B1',
        quantity: 1,
        timestamp: '2026-06-05T12:00:00.000Z'
      })
    ])

    expect(issuances).toHaveLength(2)
    expect(issuances.find((form) => form.id === 'issue-1')?.quantity).toBe(1)
    expect(issuances.find((form) => form.id === 'issue-2')?.quantity).toBe(1)
  })

  it('rebuilds issuer, description, and receipt fields from checkout transactions', () => {
    const issuances = rebuildIssuancesFromTransactions([
      checkoutTx({
        id: 'issue-1',
        keyId: 'key-1',
        quantity: 1,
        issuedBy: 'TSgt Rivera',
        description: 'Classroom',
        dutyPhone: '555-0100',
        orgAccountNumber: '1234',
        returnDate: '2026-06-12'
      })
    ])

    expect(issuances[0]).toMatchObject({
      issuedBy: 'TSgt Rivera',
      description: 'Classroom',
      dutyPhone: '555-0100',
      orgAccountNumber: '1234',
      returnDate: '2026-06-12'
    })
  })
})

describe('applyReturnToIssuance', () => {
  const issuances: IssuedKeyForm[] = [
    createIssuedKeyForm(
      { id: 'key-1', keyNumber: '126A1', roomNumber: '102' },
      {
        holderName: 'Smith, J',
        holderRank: 'SSgt',
        holderUnit: '42 TRS',
        purpose: 'Duty',
        quantity: 2,
        issuedBy: 'TSgt Rivera'
      },
      'issue-1',
      '2026-06-05T10:00:00.000Z'
    )
  ]

  it('reduces quantity on partial return', () => {
    const next = applyReturnToIssuance(issuances, 'issue-1', 1)
    expect(next).toHaveLength(1)
    expect(next[0].quantity).toBe(1)
  })

  it('removes issuance on full return', () => {
    const next = applyReturnToIssuance(issuances, 'issue-1', 2)
    expect(next).toHaveLength(0)
  })
})

describe('filterIssuancesForKey', () => {
  it('returns only issuances for the selected key', () => {
    const issuances: IssuedKeyForm[] = [
      createIssuedKeyForm(
        { id: 'key-1', keyNumber: '126A1', roomNumber: '102' },
        {
          holderName: 'Smith, J',
          holderRank: 'SSgt',
          holderUnit: '42 TRS',
          purpose: 'Duty',
          quantity: 1
        },
        'issue-1',
        '2026-06-05T10:00:00.000Z'
      ),
      createIssuedKeyForm(
        { id: 'key-2', keyNumber: '126B1', roomNumber: '204' },
        {
          holderName: 'Jones, A',
          holderRank: 'Capt',
          holderUnit: 'AU',
          purpose: 'Class',
          quantity: 1
        },
        'issue-2',
        '2026-06-05T11:00:00.000Z'
      )
    ]

    expect(filterIssuancesForKey(issuances, 'key-1')).toHaveLength(1)
    expect(filterIssuancesForKey(issuances, 'key-1')[0].holderName).toBe('Smith, J')
  })
})

describe('formatIssuanceOption', () => {
  it('formats dropdown labels with holder and quantity', () => {
    const label = formatIssuanceOption(
      createIssuedKeyForm(
        { id: 'key-1', keyNumber: '126A1', roomNumber: '102' },
        {
          holderName: 'Smith, J',
          holderRank: 'SSgt',
          holderUnit: '42 TRS',
          purpose: 'Duty',
          quantity: 1
        },
        'issue-1',
        '2026-06-05T10:00:00.000Z'
      )
    )

    expect(label).toContain('SSgt Smith, J')
    expect(label).toContain('Qty 1')
  })
})
