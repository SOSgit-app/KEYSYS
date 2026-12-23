import type { IssuedKeyForm, KeyRecord } from './types'
import { formatHolderLabel, normalizeDescription } from './keyUtils'

export const DEFAULT_UNIT_OF_ISSUE = 'EA'

export interface HolderNameParts {
  rank: string
  firstName: string
  lastName: string
  mi: string
}

export interface HandReceiptData {
  rank: string
  firstName: string
  lastName: string
  mi: string
  issuedToLine: string
  dutyPhone: string
  issuedBy: string
  orgAccountNumber: string
  dateOfIssue: string
  returnDate: string
  keyNumber: string
  description: string
  unitOfIssue: string
  quantity: string
}

export function parseHolderName(holderName: string): Omit<HolderNameParts, 'rank'> {
  const trimmed = holderName.trim()
  if (!trimmed) return { firstName: '', lastName: '', mi: '' }

  const commaIndex = trimmed.indexOf(',')
  if (commaIndex >= 0) {
    const lastName = trimmed.slice(0, commaIndex).trim()
    const rest = trimmed
      .slice(commaIndex + 1)
      .trim()
      .split(/\s+/)
      .filter(Boolean)
    let mi = ''
    if (rest.length > 1) {
      const lastToken = rest[rest.length - 1].replace(/\./g, '')
      if (lastToken.length === 1) {
        mi = lastToken.toUpperCase()
        rest.pop()
      }
    }
    return { lastName, firstName: rest.join(' '), mi }
  }

  const parts = trimmed.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return { firstName: '', lastName: parts[0], mi: '' }

  const lastToken = parts[parts.length - 1].replace(/\./g, '')
  let mi = ''
  if (parts.length > 2 && lastToken.length === 1) {
    mi = lastToken.toUpperCase()
    parts.pop()
  }

  return {
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' '),
    mi
  }
}

export function formatReceiptDate(value: string | null | undefined): string {
  const trimmed = value?.trim()
  if (!trimmed) return ''

  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const [year, month, day] = trimmed.slice(0, 10).split('-')
    return `${month}/${day}/${year}`
  }

  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return trimmed

  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${month}/${day}/${date.getFullYear()}`
}

export function resolveReceiptDescription(
  storedDescription: string | null | undefined,
  currentDescription: string | null | undefined,
  roomNumber: string | null | undefined
): string {
  const stored = normalizeDescription(storedDescription)
  if (stored) return stored

  const current = normalizeDescription(currentDescription)
  if (current) return current

  return roomNumber?.trim() ?? ''
}

export function defaultHandReceiptFilename(keyNumber: string, issuedAt: string): string {
  const date = formatReceiptDate(issuedAt).replace(/\//g, '-') || 'receipt'
  const safeKey = keyNumber.replace(/[^A-Za-z0-9_-]+/g, '_')
  return `key-hand-receipt-${safeKey}-${date}.pdf`
}

export function buildHandReceiptData(
  issuance: IssuedKeyForm,
  currentKey?: Pick<KeyRecord, 'description' | 'roomNumber'> | null
): HandReceiptData {
  const nameParts = parseHolderName(issuance.holderName)
  const issuedToLine = [
    formatHolderLabel(issuance.holderRank, issuance.holderName),
    issuance.holderUnit.trim()
  ]
    .filter(Boolean)
    .join(', ')

  return {
    rank: issuance.holderRank.trim(),
    firstName: nameParts.firstName,
    lastName: nameParts.lastName,
    mi: nameParts.mi,
    issuedToLine,
    dutyPhone: issuance.dutyPhone?.trim() ?? '',
    issuedBy: issuance.issuedBy?.trim() ?? '',
    orgAccountNumber: issuance.orgAccountNumber?.trim() ?? '',
    dateOfIssue: formatReceiptDate(issuance.checkedOutAt),
    returnDate: formatReceiptDate(issuance.returnDate),
    keyNumber: issuance.keyNumber,
    description: resolveReceiptDescription(
      issuance.description,
      currentKey?.description,
      issuance.roomNumber ?? currentKey?.roomNumber
    ),
    unitOfIssue: DEFAULT_UNIT_OF_ISSUE,
    quantity: String(issuance.quantity)
  }
}
