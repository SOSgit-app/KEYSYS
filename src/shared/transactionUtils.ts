import type { KeyRecord, Transaction, TransactionDeleteFilter } from './types'

export type { TransactionDeleteFilter }

const HOURS_24_MS = 24 * 60 * 60 * 1000

export function getDeleteFilterLabel(filter: TransactionDeleteFilter): string {
  switch (filter) {
    case 'selected':
      return 'selected transactions'
    case 'last24h':
      return 'transactions from the last 24 hours'
    case 'olderThan24h':
      return 'transactions older than 24 hours'
    case 'all':
      return 'all transactions'
  }
}

export function selectTransactionsForDeletion(
  transactions: Transaction[],
  filter: TransactionDeleteFilter,
  selectedIds: Set<string>,
  now = Date.now()
): Transaction[] {
  const cutoff = now - HOURS_24_MS

  switch (filter) {
    case 'all':
      return transactions
    case 'last24h':
      return transactions.filter((tx) => new Date(tx.timestamp).getTime() >= cutoff)
    case 'olderThan24h':
      return transactions.filter((tx) => new Date(tx.timestamp).getTime() < cutoff)
    case 'selected':
      return transactions.filter((tx) => selectedIds.has(tx.id))
  }
}

export function rebuildInventoryQuantities(
  keys: KeyRecord[],
  transactions: Transaction[]
): KeyRecord[] {
  const sorted = [...transactions].sort((a, b) => a.timestamp.localeCompare(b.timestamp))

  return keys.map((key) => {
    let issued = 0

    for (const tx of sorted) {
      if (tx.keyId !== key.id) continue
      if (tx.type === 'checkout') issued += tx.quantity
      else issued -= tx.quantity
    }

    issued = Math.max(0, issued)
    const totalQty = Math.max(key.totalQty, issued)
    const availableQty = Math.max(0, totalQty - issued)

    return {
      ...key,
      totalQty,
      issuedQty: issued,
      availableQty
    }
  })
}

export function removeTransactions(
  transactions: Transaction[],
  idsToRemove: Set<string>
): Transaction[] {
  return transactions.filter((tx) => !idsToRemove.has(tx.id))
}
