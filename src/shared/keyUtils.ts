import type { AddKeyRequest, CheckoutRequest, KeyRecord, ReportInfo, UpdateKeyRequest } from './types'

export function makeKeyId(keyNumber: string, roomNumber: string | null, index: number): string {
  const room = roomNumber ?? 'none'
  return `${keyNumber}::${room}::${index}`
}

export function normalizeKeyRecord(
  raw: {
    keyNumber: string
    roomNumber: string | null
    description: string | null
    availableQty: number
    totalQty: number
    issuedQty: number
  },
  index: number
): KeyRecord {
  const availableQty = Math.max(0, raw.availableQty)
  const issuedQty = Math.max(0, raw.issuedQty)
  const totalQty = Math.max(availableQty + issuedQty, raw.totalQty, 0)

  return {
    id: makeKeyId(raw.keyNumber, raw.roomNumber, index),
    keyNumber: raw.keyNumber,
    roomNumber: raw.roomNumber,
    description: raw.description,
    availableQty,
    totalQty,
    issuedQty
  }
}

export function filterKeys(keys: KeyRecord[], query: string): KeyRecord[] {
  const trimmed = query.trim().toLowerCase()
  if (!trimmed) return keys

  return keys.filter((key) => {
    const haystack = [
      key.keyNumber,
      key.roomNumber ?? '',
      key.description ?? ''
    ]
      .join(' ')
      .toLowerCase()

    return haystack.includes(trimmed)
  })
}

export function canCheckout(key: KeyRecord, quantity: number): boolean {
  return quantity > 0 && key.availableQty >= quantity
}

export function canReturn(key: KeyRecord, quantity: number): boolean {
  return quantity > 0 && key.issuedQty >= quantity
}

export function applyCheckout(key: KeyRecord, quantity: number): KeyRecord {
  return {
    ...key,
    availableQty: key.availableQty - quantity,
    issuedQty: key.issuedQty + quantity
  }
}

export function applyReturn(key: KeyRecord, quantity: number): KeyRecord {
  return {
    ...key,
    availableQty: key.availableQty + quantity,
    issuedQty: key.issuedQty - quantity
  }
}

export function computeStats(keys: KeyRecord[], activeCheckouts: number) {
  return {
    totalRecords: keys.length,
    availableKeys: keys.reduce((sum, key) => sum + key.availableQty, 0),
    issuedKeys: keys.reduce((sum, key) => sum + key.issuedQty, 0),
    activeCheckouts
  }
}

export function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

export function formatHolderLabel(rank: string | undefined, name: string): string {
  const trimmedRank = rank?.trim()
  const trimmedName = name.trim()
  if (trimmedRank && trimmedName) return `${trimmedRank} ${trimmedName}`
  return trimmedRank || trimmedName
}

export function displayOptional(value: string | null | undefined): string {
  const trimmed = value?.trim()
  return trimmed ? trimmed : '—'
}

export function normalizeDescription(description: string | null | undefined): string | null {
  const trimmed = description?.trim()
  return trimmed ? trimmed : null
}

export function applyDescriptionUpdate(key: KeyRecord, description: string | null | undefined): KeyRecord {
  return {
    ...key,
    description: normalizeDescription(description)
  }
}

export function validateUpdateKeyRequest(request: UpdateKeyRequest): string | null {
  if (!request.keyId?.trim()) return 'Key record is required.'
  return null
}

export function validateCheckoutRequest(request: CheckoutRequest): string | null {
  if (!request.holderRank.trim()) return 'Rank is required.'
  if (!request.holderName.trim()) return 'Name is required.'
  if (!request.holderUnit.trim()) return 'Unit / organization is required.'
  if (!request.purpose.trim()) return 'Purpose of issue is required.'
  if (!request.issuedBy.trim()) return 'Issued by is required.'
  if (!Number.isInteger(request.quantity) || request.quantity < 1) {
    return 'Quantity must be at least 1.'
  }
  return null
}

export function validateAddKeyRequest(request: AddKeyRequest): string | null {
  const keyNumber = request.keyNumber.trim()
  if (!keyNumber) return 'Key number is required.'
  if (!Number.isInteger(request.totalQty) || request.totalQty < 1) {
    return 'Total quantity must be at least 1.'
  }
  return null
}

export function createKeyRecord(request: AddKeyRequest, index: number): KeyRecord {
  const keyNumber = request.keyNumber.trim()
  const roomNumber = request.roomNumber?.trim() || null
  const description = request.description?.trim() || null
  const totalQty = request.totalQty

  return {
    id: makeKeyId(keyNumber, roomNumber, index),
    keyNumber,
    roomNumber,
    description,
    availableQty: totalQty,
    totalQty,
    issuedQty: 0
  }
}

export function syncReportInfo(keys: KeyRecord[], reportInfo: ReportInfo): ReportInfo {
  const uniqueKeyNumbers = new Set(keys.map((key) => key.keyNumber))

  return {
    ...reportInfo,
    differentKeyCores: uniqueKeyNumbers.size,
    totalKeys: keys.reduce((sum, key) => sum + key.totalQty, 0),
    availableKeys: keys.reduce((sum, key) => sum + key.availableQty, 0),
    issuedKeys: keys.reduce((sum, key) => sum + key.issuedQty, 0)
  }
}

export function summarizeKeysForRemoval(keys: KeyRecord[]) {
  return {
    count: keys.length,
    issuedCount: keys.reduce((sum, key) => sum + key.issuedQty, 0),
    availableCount: keys.reduce((sum, key) => sum + key.availableQty, 0)
  }
}
