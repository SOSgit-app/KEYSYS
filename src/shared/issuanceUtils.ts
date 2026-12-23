import type { CheckoutRequest, IssuedKeyForm, KeyRecord, Transaction } from './types'
import { formatHolderLabel, formatTimestamp, normalizeDescription } from './keyUtils'

export function rebuildIssuancesFromTransactions(transactions: Transaction[]): IssuedKeyForm[] {
  const sorted = [...transactions].sort((a, b) => a.timestamp.localeCompare(b.timestamp))
  const active: IssuedKeyForm[] = []

  for (const tx of sorted) {
    if (tx.type === 'checkout') {
      active.push({
        id: tx.issuanceId ?? tx.id,
        keyId: tx.keyId,
        keyNumber: tx.keyNumber,
        roomNumber: tx.roomNumber,
        holderName: tx.holderName,
        holderRank: tx.holderRank ?? '',
        holderUnit: tx.holderUnit,
        purpose: tx.purpose,
        quantity: tx.quantity,
        checkedOutAt: tx.timestamp,
        notes: tx.notes,
        issuedBy: tx.issuedBy ?? '',
        description: tx.description ?? null,
        dutyPhone: tx.dutyPhone ?? '',
        orgAccountNumber: tx.orgAccountNumber ?? '',
        returnDate: tx.returnDate ?? ''
      })
      continue
    }

    let remaining = tx.quantity
    for (const issuance of active) {
      if (remaining <= 0) break
      if (issuance.keyId !== tx.keyId) continue

      const returned = Math.min(remaining, issuance.quantity)
      issuance.quantity -= returned
      remaining -= returned
    }
  }

  return active.filter((issuance) => issuance.quantity > 0)
}

export function filterIssuancesForKey(issuances: IssuedKeyForm[], keyId: string): IssuedKeyForm[] {
  return issuances.filter((issuance) => issuance.keyId === keyId)
}

export function formatIssuanceOption(form: IssuedKeyForm): string {
  const holder = formatHolderLabel(form.holderRank, form.holderName)
  const date = formatTimestamp(form.checkedOutAt)
  return `${holder} — Qty ${form.quantity} — ${date}`
}

export function applyReturnToIssuance(
  issuances: IssuedKeyForm[],
  issuanceId: string,
  quantity: number
): IssuedKeyForm[] {
  const index = issuances.findIndex((issuance) => issuance.id === issuanceId)
  if (index === -1) throw new Error('Issued key form not found.')

  const issuance = issuances[index]
  if (quantity > issuance.quantity) {
    throw new Error(`Cannot return ${quantity}. Only ${issuance.quantity} issued on this form.`)
  }

  const next = [...issuances]
  if (quantity === issuance.quantity) {
    next.splice(index, 1)
  } else {
    next[index] = { ...issuance, quantity: issuance.quantity - quantity }
  }

  return next
}

export function createIssuedKeyForm(
  key: Pick<KeyRecord, 'id' | 'keyNumber' | 'roomNumber'> & { description?: string | null },
  request: Pick<
    CheckoutRequest,
    | 'holderName'
    | 'holderRank'
    | 'holderUnit'
    | 'purpose'
    | 'quantity'
    | 'notes'
    | 'dutyPhone'
    | 'orgAccountNumber'
    | 'returnDate'
  > & { issuedBy?: string },
  issuanceId: string,
  checkedOutAt: string
): IssuedKeyForm {
  return {
    id: issuanceId,
    keyId: key.id,
    keyNumber: key.keyNumber,
    roomNumber: key.roomNumber,
    holderName: request.holderName.trim(),
    holderRank: request.holderRank.trim(),
    holderUnit: request.holderUnit.trim(),
    purpose: request.purpose.trim(),
    quantity: request.quantity,
    checkedOutAt,
    notes: request.notes?.trim() ?? '',
    issuedBy: request.issuedBy?.trim() ?? '',
    description: normalizeDescription(key.description),
    dutyPhone: request.dutyPhone?.trim() ?? '',
    orgAccountNumber: request.orgAccountNumber?.trim() ?? '',
    returnDate: request.returnDate?.trim() ?? ''
  }
}

export function findIssuance(
  issuances: IssuedKeyForm[],
  issuanceId: string
): IssuedKeyForm | undefined {
  return issuances.find((issuance) => issuance.id === issuanceId)
}
