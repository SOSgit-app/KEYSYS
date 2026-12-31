import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { join } from 'path'
import { writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { getAppIconPath } from './iconPath'
import type {
  AddKeyRequest,
  CheckoutRequest,
  DeleteTransactionsRequest,
  HandReceiptRequest,
  RemoveKeysRequest,
  ReturnRequest,
  UpdateKeyRequest
} from '../shared/types'
import { buildHandReceiptData, defaultHandReceiptFilename } from '../shared/receiptUtils'
import { generateHandReceiptPdf } from '../shared/receiptPdf'
import { defaultCsvFilename, keysToCsv } from '../shared/csvUtils'
import { createKeysysOperations } from '../shared/keysysService'
import { findIssuance } from '../shared/issuanceUtils'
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
import { createApplicationMenu } from './menu'
import {
  checkForUpdates,
  checkForUpdatesOnStartup,
  getUpdateStatus,
  installAvailableUpdate,
  setupAutoUpdater
} from './updater'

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

const operations = createKeysysOperations({
  getInventory: async () => readInventory(),
  setInventory: async (data) => writeInventory(data),
  getTransactions: async () => readTransactions(),
  setTransactions: async (transactions) => writeTransactions(transactions),
  getIssuances: async () => readIssuances(),
  setIssuances: async (issuances) => writeIssuances(issuances)
})

function registerIpcHandlers(): void {
  ipcMain.handle('inventory:get', () => operations.getInventory())

  ipcMain.handle('transactions:get', () => operations.getTransactions())

  ipcMain.handle('issuances:get', () => operations.getIssuedForms())

  ipcMain.handle('transactions:delete', (_event, request: DeleteTransactionsRequest) =>
    operations.deleteTransactions(request)
  )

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

  ipcMain.handle('keys:search', (_event, query: string) => operations.searchKeys(query))

  ipcMain.handle('keys:checkout', (_event, request: CheckoutRequest) =>
    operations.checkoutKey(request)
  )

  ipcMain.handle('keys:return', (_event, request: ReturnRequest) => operations.returnKey(request))

  ipcMain.handle('keys:update', (_event, request: UpdateKeyRequest) => operations.updateKey(request))

  ipcMain.handle('keys:add', (_event, request: AddKeyRequest) => operations.addKey(request))

  ipcMain.handle('keys:remove', (_event, request: RemoveKeysRequest) => operations.removeKeys(request))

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

  ipcMain.handle('app:getVersion', () => ({
    version: app.getVersion(),
    packaged: app.isPackaged
  }))

  ipcMain.handle('update:getStatus', () => getUpdateStatus())

  ipcMain.handle('update:check', () => checkForUpdates({ silent: false }))

  ipcMain.handle('update:install', () => installAvailableUpdate())

  ipcMain.handle('receipt:save', async (_event, request: HandReceiptRequest) => {
    const { pdfBytes, filename } = await buildReceiptPdfForIssuance(request.issuanceId)
    const parentWindow = getParentWindow()
    const { canceled, filePath } = await dialog.showSaveDialog(parentWindow, {
      title: 'Save Key Hand Receipt',
      defaultPath: join(app.getPath('documents'), filename),
      filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
    })

    if (canceled || !filePath) {
      return { canceled: true }
    }

    writeFileSync(filePath, pdfBytes)
    return { canceled: false, filePath }
  })

  ipcMain.handle('receipt:print', async (_event, request: HandReceiptRequest) => {
    const { pdfBytes } = await buildReceiptPdfForIssuance(request.issuanceId)
    const tempPath = join(tmpdir(), `keysys-hand-receipt-${Date.now()}.pdf`)
    writeFileSync(tempPath, pdfBytes)

    const printWindow = new BrowserWindow({
      show: false,
      webPreferences: {
        sandbox: true
      }
    })

    try {
      await printWindow.loadFile(tempPath)
      const result = await new Promise<{ printed: boolean; canceled?: boolean }>((resolve, reject) => {
        printWindow.webContents.print({ silent: false, printBackground: true }, (success, failureReason) => {
          if (!success && failureReason && failureReason !== 'cancelled') {
            reject(new Error(failureReason))
            return
          }
          resolve({ printed: success, canceled: !success })
        })
      })
      return result
    } finally {
      if (!printWindow.isDestroyed()) printWindow.close()
    }
  })
}

async function buildReceiptPdfForIssuance(issuanceId: string): Promise<{
  pdfBytes: Uint8Array
  filename: string
}> {
  const issuance = findIssuance(readIssuances(), issuanceId)
  if (!issuance) throw new Error('Issued key form not found.')

  const inventory = readInventory()
  const currentKey = inventory.keys.find((key) => key.id === issuance.keyId) ?? null
  const receiptData = buildHandReceiptData(issuance, currentKey)
  const pdfBytes = await generateHandReceiptPdf(receiptData)

  return {
    pdfBytes,
    filename: defaultHandReceiptFilename(issuance.keyNumber, issuance.checkedOutAt)
  }
}

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.keysys.app')
  }

  registerIpcHandlers()
  setupAutoUpdater()
  createApplicationMenu()
  createWindow()
  void checkForUpdatesOnStartup()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

export { readInventory, readTransactions, writeInventory, writeTransactions }
