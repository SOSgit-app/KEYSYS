import type { InventoryData, IssuedKeyForm, Transaction } from './types'
import type { KeysysDataStore } from './keysysService'
import { parseStoredInventory, serializeInventory } from './inventoryFormat'
import { rebuildIssuancesFromTransactions } from './issuanceUtils'

export function createMemoryStore(seedInventory: unknown): KeysysDataStore {
  let inventory = parseStoredInventory(seedInventory)
  let transactions: Transaction[] = []
  let issuances: IssuedKeyForm[] | null = null

  return {
    async getInventory() {
      return parseStoredInventory(serializeInventory(inventory))
    },
    async setInventory(data: InventoryData) {
      inventory = parseStoredInventory(serializeInventory(data))
    },
    async getTransactions() {
      return transactions.map((tx) => ({ ...tx }))
    },
    async setTransactions(next: Transaction[]) {
      transactions = next.map((tx) => ({ ...tx }))
    },
    async getIssuances() {
      if (!issuances) {
        issuances = rebuildIssuancesFromTransactions(transactions)
      }
      return issuances.map((form) => ({ ...form }))
    },
    async setIssuances(next: IssuedKeyForm[]) {
      issuances = next.map((form) => ({ ...form }))
    }
  }
}
