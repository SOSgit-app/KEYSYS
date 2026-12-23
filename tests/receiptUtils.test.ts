import { inflateSync } from 'zlib'
import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import {
  buildHandReceiptData,
  defaultHandReceiptFilename,
  formatReceiptDate,
  parseHolderName,
  resolveReceiptDescription
} from '../src/shared/receiptUtils'
import { generateHandReceiptPdf } from '../src/shared/receiptPdf'
import type { IssuedKeyForm } from '../src/shared/types'

const issuance: IssuedKeyForm = {
  id: 'issue-1',
  keyId: 'key-1',
  keyNumber: '126A1',
  roomNumber: '102',
  holderName: 'Smith, John A',
  holderRank: 'SSgt',
  holderUnit: '42 TRS',
  purpose: 'Duty',
  quantity: 2,
  checkedOutAt: '2026-06-05T10:00:00.000Z',
  notes: '',
  issuedBy: 'TSgt Rivera',
  description: 'Classroom',
  dutyPhone: '555-0100',
  orgAccountNumber: 'AC-9',
  returnDate: '2026-06-12'
}

describe('parseHolderName', () => {
  it('splits Last, First MI names', () => {
    expect(parseHolderName('Smith, John A')).toEqual({
      lastName: 'Smith',
      firstName: 'John',
      mi: 'A'
    })
  })
})

describe('formatReceiptDate', () => {
  it('formats ISO timestamps and date inputs as MM/DD/YYYY', () => {
    expect(formatReceiptDate('2026-06-05T10:00:00.000Z')).toBe('06/05/2026')
    expect(formatReceiptDate('2026-06-12')).toBe('06/12/2026')
    expect(formatReceiptDate('')).toBe('')
  })
})

describe('resolveReceiptDescription', () => {
  it('prefers the description stored at issue time', () => {
    expect(resolveReceiptDescription('Issued desc', 'Current desc', '102')).toBe('Issued desc')
  })

  it('falls back to the current description, then room', () => {
    expect(resolveReceiptDescription(null, 'Current desc', '102')).toBe('Current desc')
    expect(resolveReceiptDescription('', '', '102')).toBe('102')
  })
})

describe('buildHandReceiptData', () => {
  it('maps issuance data onto receipt fields and defaults UI to EA', () => {
    expect(buildHandReceiptData(issuance)).toEqual({
      rank: 'SSgt',
      firstName: 'John',
      lastName: 'Smith',
      mi: 'A',
      issuedToLine: 'SSgt Smith, John A, 42 TRS',
      dutyPhone: '555-0100',
      issuedBy: 'TSgt Rivera',
      orgAccountNumber: 'AC-9',
      dateOfIssue: '06/05/2026',
      returnDate: '06/12/2026',
      keyNumber: '126A1',
      description: 'Classroom',
      unitOfIssue: 'EA',
      quantity: '2'
    })
  })

  it('uses the current key description when the issuance has none', () => {
    const data = buildHandReceiptData(
      { ...issuance, description: null },
      { description: 'Updated classroom', roomNumber: '102' }
    )
    expect(data.description).toBe('Updated classroom')
  })
})

describe('defaultHandReceiptFilename', () => {
  it('builds a stable PDF filename', () => {
    expect(defaultHandReceiptFilename('126A1', '2026-06-05T10:00:00.000Z')).toBe(
      'key-hand-receipt-126A1-06-05-2026.pdf'
    )
  })
})

describe('generateHandReceiptPdf', () => {
  it('creates a one-page PDF containing the filled receipt values', async () => {
    const bytes = await generateHandReceiptPdf(buildHandReceiptData(issuance))
    const pdf = await PDFDocument.load(bytes)
    expect(pdf.getPageCount()).toBe(1)

    const raw = Buffer.from(bytes).toString('latin1')
    expect(raw.startsWith('%PDF')).toBe(true)

    const inflated = [...raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)]
      .map((match) => {
        try {
          return inflateSync(Buffer.from(match[1], 'latin1')).toString('latin1')
        } catch {
          return match[1]
        }
      })
      .join('\n')
    const decoded = inflated.replace(/<([0-9A-Fa-f]+)>/g, (_, hex: string) =>
      Buffer.from(hex, 'hex').toString('latin1')
    )

    expect(decoded).toContain('126A1')
    expect(decoded).toContain('Classroom')
    expect(decoded).toContain('TSgt Rivera')
    expect(decoded).toContain('EA')
    expect(decoded).toContain('06/05/2026')
  })
})
