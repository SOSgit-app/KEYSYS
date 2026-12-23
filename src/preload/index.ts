import { contextBridge, ipcRenderer } from 'electron'
import type {
  AddKeyRequest,
  CheckoutRequest,
  DeleteTransactionsRequest,
  RemoveKeysRequest,
  RestoreBackupResult,
  ReturnRequest,
  SaveBackupResult
} from '../shared/types'

function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const handler = (_event: Electron.IpcRendererEvent, payload: T) => callback(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const keysys = {
  getInventory: () => ipcRenderer.invoke('inventory:get'),
  getTransactions: () => ipcRenderer.invoke('transactions:get'),
  getIssuedForms: () => ipcRenderer.invoke('issuances:get'),
  getProfileInfo: () => ipcRenderer.invoke('profile:get'),
  saveBackup: () => ipcRenderer.invoke('backup:save'),
  restoreBackup: () => ipcRenderer.invoke('backup:restore'),
  openProfileFolder: () => ipcRenderer.invoke('profile:openFolder'),
  searchKeys: (query: string) => ipcRenderer.invoke('keys:search', query),
  checkoutKey: (request: CheckoutRequest) => ipcRenderer.invoke('keys:checkout', request),
  returnKey: (request: ReturnRequest) => ipcRenderer.invoke('keys:return', request),
  addKey: (request: AddKeyRequest) => ipcRenderer.invoke('keys:add', request),
  removeKeys: (request: RemoveKeysRequest) => ipcRenderer.invoke('keys:remove', request),
  deleteTransactions: (request: DeleteTransactionsRequest) =>
    ipcRenderer.invoke('transactions:delete', request),
  exportCsv: () => ipcRenderer.invoke('inventory:exportCsv'),
  onBackupSaved: (callback: (result: SaveBackupResult) => void) =>
    subscribe<SaveBackupResult>('backup:saved', callback),
  onBackupRestored: (callback: (result: RestoreBackupResult) => void) =>
    subscribe<RestoreBackupResult>('backup:restored', callback),
  onBackupError: (callback: (error: { message: string }) => void) =>
    subscribe<{ message: string }>('backup:error', callback)
}

contextBridge.exposeInMainWorld('keysys', keysys)
