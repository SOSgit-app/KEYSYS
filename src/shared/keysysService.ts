import type {
  AddKeyRequest,
  CheckoutRequest,
  DeleteTransactionsRequest,
  DeleteTransactionsResult,
  InventoryData,
  IssuedKeyForm,
  KeyRecord,
  RemoveKeysRequest,
  ReturnRequest,
  Transaction,
  UpdateKeyRequest
} from './types'
import {
  applyCheckout,
  applyDescriptionUpdate,
  applyReturn,
  canCheckout,
  canReturn,
  createKeyRecord,
  filterKeys,
  normalizeDescription,
  syncReportInfo,
  validateAddKeyRequest,
  validateCheckoutRequest,
  validateUpdateKeyRequest
} from './keyUtils'
import {
  applyReturnToIssuance,
  createIssuedKeyForm,
  findIssuance,
  rebuildIssuancesFromTransactions
} from './issuanceUtils'
import {
  rebuildInventoryQuantities,
  removeTransactions,
  selectTransactionsForDeletion
} from './transactionUtils'

export interface KeysysDataStore {
  getInventory(): Promise<InventoryData>
  setInventory(data: InventoryData): Promise<void>
  getTransactions(): Promise<Transaction[]>
  setTransactions(transactions: Transaction[]): Promise<void>
  getIssuances(): Promise<IssuedKeyForm[]>
  setIssuances(issuances: IssuedKeyForm[]): Promise<void>
}

export interface KeysysOperations {
  getInventory: () => Promise<InventoryData>
  getTransactions: () => Promise<Transaction[]>
  getIssuedForms: () => Promise<IssuedKeyForm[]>
  searchKeys: (query: string) => Promise<KeyRecord[]>
  checkoutKey: (request: CheckoutRequest) => Promise<Transaction>
  returnKey: (request: ReturnRequest) => Promise<Transaction>
  addKey: (request: AddKeyRequest) => Promise<KeyRecord>
  updateKey: (request: UpdateKeyRequest) => Promise<KeyRecord>
  removeKeys: (request: RemoveKeysRequest) => Promise<{ removedCount: number }>
  deleteTransactions: (request: DeleteTransactionsRequest) => Promise<DeleteTransactionsResult>
}

export function createKeysysOperations(store: KeysysDataStore): KeysysOperations {
  async function syncDataAfterTransactionChange(remaining: Transaction[]): Promise<void> {
    await store.setTransactions(remaining)

    const inventory = await store.getInventory()
    inventory.keys = rebuildInventoryQuantities(inventory.keys, remaining)
    inventory.reportInfo = syncReportInfo(inventory.keys, inventory.reportInfo)
    await store.setInventory(inventory)

    await store.setIssuances(rebuildIssuancesFromTransactions(remaining))
  }

  return {
    getInventory: () => store.getInventory(),
    getTransactions: () => store.getTransactions(),
    getIssuedForms: () => store.getIssuances(),

    searchKeys: async (query: string) => {
      const inventory = await store.getInventory()
      return filterKeys(inventory.keys, query)
    },

    checkoutKey: async (request: CheckoutRequest) => {
      const validationError = validateCheckoutRequest(request)
      if (validationError) throw new Error(validationError)

      const inventory = await store.getInventory()
      const keyIndex = inventory.keys.findIndex((key) => key.id === request.keyId)
      if (keyIndex === -1) throw new Error('Key record not found.')

      const key = inventory.keys[keyIndex]
      if (!canCheckout(key, request.quantity)) {
        throw new Error(`Insufficient available keys. Only ${key.availableQty} available.`)
      }

      const updatedKey = applyCheckout(key, request.quantity)
      inventory.keys[keyIndex] = updatedKey
      await store.setInventory(inventory)

      const issuanceId = crypto.randomUUID()
      const timestamp = new Date().toISOString()
      const description = normalizeDescription(key.description)

      const transaction: Transaction = {
        id: crypto.randomUUID(),
        keyId: key.id,
        keyNumber: key.keyNumber,
        roomNumber: key.roomNumber,
        type: 'checkout',
        holderName: request.holderName.trim(),
        holderRank: request.holderRank.trim(),
        holderUnit: request.holderUnit.trim(),
        purpose: request.purpose.trim(),
        quantity: request.quantity,
        timestamp,
        notes: request.notes?.trim() ?? '',
        issuanceId,
        issuedBy: request.issuedBy.trim(),
        description,
        dutyPhone: request.dutyPhone?.trim() ?? '',
        orgAccountNumber: request.orgAccountNumber?.trim() ?? '',
        returnDate: request.returnDate?.trim() ?? ''
      }

      const issuances = await store.getIssuances()
      issuances.push(createIssuedKeyForm(key, request, issuanceId, timestamp))
      await store.setIssuances(issuances)

      const transactions = await store.getTransactions()
      transactions.unshift(transaction)
      await store.setTransactions(transactions)

      return transaction
    },

    returnKey: async (request: ReturnRequest) => {
      const inventory = await store.getInventory()
      const keyIndex = inventory.keys.findIndex((key) => key.id === request.keyId)
      if (keyIndex === -1) throw new Error('Key record not found.')

      const key = inventory.keys[keyIndex]
      if (!canReturn(key, request.quantity)) {
        throw new Error(`Cannot return ${request.quantity}. Only ${key.issuedQty} issued.`)
      }

      const updatedKey = applyReturn(key, request.quantity)
      inventory.keys[keyIndex] = updatedKey
      await store.setInventory(inventory)

      const currentIssuances = await store.getIssuances()
      const issuance = findIssuance(currentIssuances, request.issuanceId)
      const issuances = applyReturnToIssuance(currentIssuances, request.issuanceId, request.quantity)
      await store.setIssuances(issuances)

      const transaction: Transaction = {
        id: crypto.randomUUID(),
        keyId: key.id,
        keyNumber: key.keyNumber,
        roomNumber: key.roomNumber,
        type: 'return',
        holderName: request.holderName.trim(),
        holderRank: request.holderRank.trim(),
        holderUnit: issuance?.holderUnit ?? '',
        purpose: '',
        quantity: request.quantity,
        timestamp: new Date().toISOString(),
        notes: request.notes?.trim() ?? '',
        issuanceId: request.issuanceId,
        issuedBy: issuance?.issuedBy ?? '',
        description: issuance?.description ?? key.description
      }

      const transactions = await store.getTransactions()
      transactions.unshift(transaction)
      await store.setTransactions(transactions)

      return transaction
    },

    updateKey: async (request: UpdateKeyRequest) => {
      const validationError = validateUpdateKeyRequest(request)
      if (validationError) throw new Error(validationError)

      const inventory = await store.getInventory()
      const keyIndex = inventory.keys.findIndex((key) => key.id === request.keyId)
      if (keyIndex === -1) throw new Error('Key record not found.')

      const updatedKey = applyDescriptionUpdate(inventory.keys[keyIndex], request.description)
      inventory.keys[keyIndex] = updatedKey
      await store.setInventory(inventory)

      return updatedKey
    },

    addKey: async (request: AddKeyRequest) => {
      const validationError = validateAddKeyRequest(request)
      if (validationError) throw new Error(validationError)

      const inventory = await store.getInventory()
      const newKey = createKeyRecord(request, inventory.keys.length)
      inventory.keys.push(newKey)
      inventory.reportInfo = syncReportInfo(inventory.keys, inventory.reportInfo)
      await store.setInventory(inventory)

      return newKey
    },

    removeKeys: async (request: RemoveKeysRequest) => {
      const idsToRemove = new Set(request.keyIds)
      if (idsToRemove.size === 0) throw new Error('No keys selected for removal.')

      const inventory = await store.getInventory()
      const beforeCount = inventory.keys.length
      inventory.keys = inventory.keys.filter((key) => !idsToRemove.has(key.id))
      const removedCount = beforeCount - inventory.keys.length

      if (removedCount === 0) throw new Error('No matching key records found.')

      inventory.reportInfo = syncReportInfo(inventory.keys, inventory.reportInfo)
      await store.setInventory(inventory)

      return { removedCount }
    },

    deleteTransactions: async (request: DeleteTransactionsRequest) => {
      const transactions = await store.getTransactions()
      const selectedIds = new Set(request.transactionIds ?? [])
      const toDelete = selectTransactionsForDeletion(transactions, request.filter, selectedIds)

      if (toDelete.length === 0) {
        throw new Error('No transactions matched the selected delete filter.')
      }

      const idsToRemove = new Set(toDelete.map((tx) => tx.id))
      const remaining = removeTransactions(transactions, idsToRemove)
      await syncDataAfterTransactionChange(remaining)

      return { removedCount: toDelete.length }
    }
  }
}
