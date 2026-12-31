import type {
  HandReceiptRequest,
  KeysysAPI,
  RestoreBackupResult,
  SaveBackupResult,
  UpdateStatus
} from '@shared/types'
import { backupFilename, createBackupPayload, validateBackup } from '@shared/backupUtils'
import { defaultCsvFilename, keysToCsv } from '@shared/csvUtils'
import { findIssuance, rebuildIssuancesFromTransactions } from '@shared/issuanceUtils'
import { parseStoredInventory } from '@shared/inventoryFormat'
import { createKeysysOperations, type KeysysDataStore } from '@shared/keysysService'
import { buildHandReceiptData, defaultHandReceiptFilename } from '@shared/receiptUtils'
import { generateHandReceiptPdf } from '@shared/receiptPdf'
import { createEventBus } from './eventBus'
import { downloadBlob, downloadText, pdfBlob, pickFile, printPdfBytes } from './download'
import { WEB_PROFILE_INFO } from './indexedDbStore'

const WEB_UPDATE_STATUS: UpdateStatus = {
  state: 'unavailable',
  message: 'In-app updates apply to the installed desktop app.'
}

export function createBrowserKeysysApi(store: KeysysDataStore, version: string): KeysysAPI {
  const operations = createKeysysOperations(store)
  const backupSaved = createEventBus<SaveBackupResult>()
  const backupRestored = createEventBus<RestoreBackupResult>()
  const backupError = createEventBus<{ message: string }>()
  const updateStatus = createEventBus<UpdateStatus>()

  async function buildReceiptPdf(issuanceId: string): Promise<{ pdfBytes: Uint8Array; filename: string }> {
    const issuance = findIssuance(await store.getIssuances(), issuanceId)
    if (!issuance) throw new Error('Issued key form not found.')

    const inventory = await store.getInventory()
    const currentKey = inventory.keys.find((key) => key.id === issuance.keyId) ?? null
    const receiptData = buildHandReceiptData(issuance, currentKey)
    const pdfBytes = await generateHandReceiptPdf(receiptData)

    return {
      pdfBytes,
      filename: defaultHandReceiptFilename(issuance.keyNumber, issuance.checkedOutAt)
    }
  }

  return {
    ...operations,

    async getProfileInfo() {
      return { ...WEB_PROFILE_INFO }
    },

    async saveBackup() {
      try {
        const inventory = await store.getInventory()
        const transactions = await store.getTransactions()
        const issuedForms = await store.getIssuances()
        const savedAt = new Date().toISOString()
        const backup = createBackupPayload(inventory, transactions, issuedForms, savedAt)
        const filePath = backupFilename(new Date(savedAt))
        downloadText(filePath, JSON.stringify(backup, null, 2), 'application/json')

        const result: SaveBackupResult = {
          filePath,
          savedAt,
          keyCount: inventory.keys.length,
          transactionCount: transactions.length
        }
        backupSaved.emit(result)
        return result
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to save backup.'
        backupError.emit({ message })
        throw error
      }
    },

    async restoreBackup() {
      try {
        const file = await pickFile('application/json,.json')
        if (!file) return { canceled: true }

        const raw = JSON.parse(await file.text()) as unknown
        const backup = validateBackup(raw)
        const inventory = parseStoredInventory(backup.inventory)
        await store.setInventory(inventory)
        await store.setTransactions(backup.transactions)
        await store.setIssuances(
          backup.issuedForms ?? rebuildIssuancesFromTransactions(backup.transactions)
        )

        const result: RestoreBackupResult = {
          canceled: false,
          filePath: file.name,
          savedAt: backup.savedAt,
          keyCount: inventory.keys.length,
          transactionCount: backup.transactions.length
        }
        backupRestored.emit(result)
        return result
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to restore backup.'
        backupError.emit({ message })
        throw error
      }
    },

    async openProfileFolder() {
      // Browser storage has no profile folder to open.
    },

    async exportCsv() {
      const inventory = await store.getInventory()
      const csv = keysToCsv(inventory.keys)
      const filePath = defaultCsvFilename()
      downloadText(filePath, csv, 'text/csv;charset=utf-8')
      return {
        canceled: false,
        filePath,
        exportedCount: inventory.keys.length
      }
    },

    async saveHandReceipt(request: HandReceiptRequest) {
      const { pdfBytes, filename } = await buildReceiptPdf(request.issuanceId)
      downloadBlob(filename, pdfBlob(pdfBytes))
      return { canceled: false, filePath: filename }
    },

    async printHandReceipt(request: HandReceiptRequest) {
      const { pdfBytes } = await buildReceiptPdf(request.issuanceId)
      return printPdfBytes(pdfBytes)
    },

    async getAppVersion() {
      return { version, packaged: false }
    },

    async getUpdateStatus() {
      return WEB_UPDATE_STATUS
    },

    async checkForUpdates() {
      return WEB_UPDATE_STATUS
    },

    async installUpdate() {
      throw new Error('Updates are available in the installed desktop app.')
    },

    onBackupSaved: (callback) => backupSaved.subscribe(callback),
    onBackupRestored: (callback) => backupRestored.subscribe(callback),
    onBackupError: (callback) => backupError.subscribe(callback),
    onUpdateStatus: (callback) => updateStatus.subscribe(callback)
  }
}
