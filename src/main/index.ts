import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { join } from 'path'
import { writeFileSync } from 'fs'
import { getAppIconPath } from './iconPath'
import type {
  AddKeyRequest,
  CheckoutRequest,
  DeleteTransactionsRequest,
  RemoveKeysRequest,
  ReturnRequest,
  Transaction
} from '../shared/types'
import {
  applyCheckout,
  applyReturn,
  canCheckout,
  canReturn,
  createKeyRecord,
  filterKeys,
  syncReportInfo,
  validateAddKeyRequest
} from '../shared/keyUtils'
import { defaultCsvFilename, keysToCsv } from '../shared/csvUtils'
import {
  getBackupsDir,
  getProfileDir,
  readInventory,
  readIssuances,
  readTransactions,
  restoreBackupFromFile,
  saveBackup,
  writeInventory,
  writeIssuances,
  writeTransactions,
  getProfileInfo
} from './profile'
import {
  applyReturnToIssuance,
  createIssuedKeyForm,
  rebuildIssuancesFromTransactions
} from '../shared/issuanceUtils'
import {
  rebuildInventoryQuantities,
  removeTransactions,
  selectTransactionsForDeletion
} from '../shared/transactionUtils'
import { createApplicationMenu } from './menu'

const isDev = !app.isPackaged

let mainWindow: BrowserWindow | null = null

function getParentWindow(): BrowserWindow {
  const window = BrowserWindow.getFocusedWindow() ?? mainWindow
  if (!window) throw new Error('No active window available.')
  return window
}

function notifyRenderer(channel: string, payload: unknown): void {
  BrowserWindow.getAllWindows().forEach((window) => {
    window.webContents.send(channel, payload)
  })
}

function createWindow(): void {
  const iconPath = getAppIconPath()

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 1024,
    minHeight: 700,
    title: 'KEYSYS — Key Control System',
    backgroundColor: '#0a1628',
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  if (isDev) {
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  }
}

function syncDataAfterTransactionChange(remaining: Transaction[]): void {
  writeTransactions(remaining)

  const inventory = readInventory()
  inventory.keys = rebuildInventoryQuantities(inventory.keys, remaining)
  inventory.reportInfo = syncReportInfo(inventory.keys, inventory.reportInfo)
  writeInventory(inventory)

  writeIssuances(rebuildIssuancesFromTransactions(remaining))
}

function registerIpcHandlers(): void {
  ipcMain.handle('inventory:get', () => readInventory())

  ipcMain.handle('transactions:get', () => readTransactions())

  ipcMain.handle('issuances:get', () => readIssuances())

  ipcMain.handle('transactions:delete', (_event, request: DeleteTransactionsRequest) => {
    const transactions = readTransactions()
    const selectedIds = new Set(request.transactionIds ?? [])
    const toDelete = selectTransactionsForDeletion(transactions, request.filter, selectedIds)

    if (toDelete.length === 0) {
      throw new Error('No transactions matched the selected delete filter.')
    }

    const idsToRemove = new Set(toDelete.map((tx) => tx.id))
    const remaining = removeTransactions(transactions, idsToRemove)
    syncDataAfterTransactionChange(remaining)

    return { removedCount: toDelete.length }
  })

  ipcMain.handle('profile:get', () => getProfileInfo())

  ipcMain.handle('backup:save', () => {
    const result = saveBackup()
    notifyRenderer('backup:saved', result)
    return result
  })

  ipcMain.handle('backup:restore', async () => {
    const parentWindow = getParentWindow()
    const { canceled, filePaths } = await dialog.showOpenDialog(parentWindow, {
      title: 'Restore Backup',
      defaultPath: getBackupsDir(),
      filters: [{ name: 'KEYSYS Backup', extensions: ['json'] }],
      properties: ['openFile']
    })

    if (canceled || filePaths.length === 0) {
      return { canceled: true }
    }

    const result = restoreBackupFromFile(filePaths[0])
    notifyRenderer('backup:restored', result)
    return { canceled: false, ...result }
  })

  ipcMain.handle('keys:search', (_event, query: string) => {
    const inventory = readInventory()
    return filterKeys(inventory.keys, query)
  })

  ipcMain.handle('keys:checkout', (_event, request: CheckoutRequest) => {
    const inventory = readInventory()
    const keyIndex = inventory.keys.findIndex((key) => key.id === request.keyId)
    if (keyIndex === -1) throw new Error('Key record not found.')

    const key = inventory.keys[keyIndex]
    if (!canCheckout(key, request.quantity)) {
      throw new Error(`Insufficient available keys. Only ${key.availableQty} available.`)
    }

    const updatedKey = applyCheckout(key, request.quantity)
    inventory.keys[keyIndex] = updatedKey
    writeInventory(inventory)

    const issuanceId = crypto.randomUUID()
    const timestamp = new Date().toISOString()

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
      issuanceId
    }

    const issuances = readIssuances()
    issuances.push(
      createIssuedKeyForm(key, request, issuanceId, timestamp)
    )
    writeIssuances(issuances)

    const transactions = readTransactions()
    transactions.unshift(transaction)
    writeTransactions(transactions)

    return transaction
  })

  ipcMain.handle('keys:return', (_event, request: ReturnRequest) => {
    const inventory = readInventory()
    const keyIndex = inventory.keys.findIndex((key) => key.id === request.keyId)
    if (keyIndex === -1) throw new Error('Key record not found.')

    const key = inventory.keys[keyIndex]
    if (!canReturn(key, request.quantity)) {
      throw new Error(`Cannot return ${request.quantity}. Only ${key.issuedQty} issued.`)
    }

    const updatedKey = applyReturn(key, request.quantity)
    inventory.keys[keyIndex] = updatedKey
    writeInventory(inventory)

    const issuances = applyReturnToIssuance(
      readIssuances(),
      request.issuanceId,
      request.quantity
    )
    writeIssuances(issuances)

    const transaction: Transaction = {
      id: crypto.randomUUID(),
      keyId: key.id,
      keyNumber: key.keyNumber,
      roomNumber: key.roomNumber,
      type: 'return',
      holderName: request.holderName.trim(),
      holderRank: request.holderRank.trim(),
      holderUnit: '',
      purpose: '',
      quantity: request.quantity,
      timestamp: new Date().toISOString(),
      notes: request.notes?.trim() ?? ''
    }

    const transactions = readTransactions()
    transactions.unshift(transaction)
    writeTransactions(transactions)

    return transaction
  })

  ipcMain.handle('keys:add', (_event, request: AddKeyRequest) => {
    const validationError = validateAddKeyRequest(request)
    if (validationError) throw new Error(validationError)

    const inventory = readInventory()
    const newKey = createKeyRecord(request, inventory.keys.length)
    inventory.keys.push(newKey)
    inventory.reportInfo = syncReportInfo(inventory.keys, inventory.reportInfo)
    writeInventory(inventory)

    return newKey
  })

  ipcMain.handle('keys:remove', (_event, request: RemoveKeysRequest) => {
    const idsToRemove = new Set(request.keyIds)
    if (idsToRemove.size === 0) throw new Error('No keys selected for removal.')

    const inventory = readInventory()
    const beforeCount = inventory.keys.length
    inventory.keys = inventory.keys.filter((key) => !idsToRemove.has(key.id))
    const removedCount = beforeCount - inventory.keys.length

    if (removedCount === 0) throw new Error('No matching key records found.')

    inventory.reportInfo = syncReportInfo(inventory.keys, inventory.reportInfo)
    writeInventory(inventory)

    return { removedCount }
  })

  ipcMain.handle('inventory:exportCsv', async () => {
    const inventory = readInventory()
    const csv = keysToCsv(inventory.keys)
    const parentWindow = getParentWindow()

    const { canceled, filePath } = await dialog.showSaveDialog(parentWindow, {
      title: 'Export Key Inventory',
      defaultPath: defaultCsvFilename(),
      filters: [{ name: 'CSV Files', extensions: ['csv'] }]
    })

    if (canceled || !filePath) {
      return { canceled: true }
    }

    writeFileSync(filePath, csv, 'utf-8')

    return {
      canceled: false,
      filePath,
      exportedCount: inventory.keys.length
    }
  })

  ipcMain.handle('profile:openFolder', async () => {
    const { shell } = await import('electron')
    await shell.openPath(getProfileDir())
  })
}

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.keysys.app')
  }

  registerIpcHandlers()
  createApplicationMenu()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

export { readInventory, readTransactions, writeInventory, writeTransactions }
