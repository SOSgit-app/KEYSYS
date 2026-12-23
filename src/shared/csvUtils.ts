import type { KeyRecord } from './types'

const CSV_HEADERS = [
  'Key Number',
  'Room / Location',
  'Description',
  'Available Qty',
  'Issued Qty',
  'Total Qty'
] as const

export function escapeCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export function keysToCsv(keys: KeyRecord[]): string {
  const rows = keys.map((key) => [
    key.keyNumber,
    key.roomNumber ?? '',
    key.description ?? '',
    String(key.availableQty),
    String(key.issuedQty),
    String(key.totalQty)
  ])

  return [CSV_HEADERS, ...rows]
    .map((row) => row.map((cell) => escapeCsvField(cell)).join(','))
    .join('\r\n')
}

export function defaultCsvFilename(date = new Date()): string {
  return `keysys-inventory-${date.toISOString().slice(0, 10)}.csv`
}
