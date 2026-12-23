import { describe, expect, it } from 'vitest'
import { defaultCsvFilename, escapeCsvField, keysToCsv } from '../src/shared/csvUtils'
import type { KeyRecord } from '../src/shared/types'

const sampleKeys: KeyRecord[] = [
  {
    id: '126A1::102::0',
    keyNumber: '126A1',
    roomNumber: '102',
    description: 'Classroom',
    availableQty: 2,
    totalQty: 2,
    issuedQty: 0
  },
  {
    id: '126A::Submaster::1',
    keyNumber: '126A',
    roomNumber: 'Submaster',
    description: 'A Downstairs, "north" wing',
    availableQty: 1,
    totalQty: 3,
    issuedQty: 2
  }
]

describe('escapeCsvField', () => {
  it('quotes values containing commas or quotes', () => {
    expect(escapeCsvField('plain')).toBe('plain')
    expect(escapeCsvField('room, 102')).toBe('"room, 102"')
    expect(escapeCsvField('say "hello"')).toBe('"say ""hello"""')
  })
})

describe('keysToCsv', () => {
  it('builds a CSV with headers and escaped values', () => {
    const csv = keysToCsv(sampleKeys)
    const lines = csv.split('\r\n')

    expect(lines[0]).toBe(
      'Key Number,Room / Location,Description,Available Qty,Issued Qty,Total Qty'
    )
    expect(lines[1]).toBe('126A1,102,Classroom,2,0,2')
    expect(lines[2]).toBe('126A,Submaster,"A Downstairs, ""north"" wing",1,2,3')
  })
})

describe('defaultCsvFilename', () => {
  it('uses an ISO date prefix', () => {
    expect(defaultCsvFilename(new Date('2026-06-05T12:00:00Z'))).toBe(
      'keysys-inventory-2026-06-05.csv'
    )
  })
})
