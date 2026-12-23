export interface KeyRecord {
  id: string
  keyNumber: string
  roomNumber: string | null
  description: string | null
  availableQty: number
  totalQty: number
  issuedQty: number
}

export interface ReportInfo {
  title: string
  reportDate: string
  differentKeyCores: number
  totalKeys: number
  availableKeys: number
  issuedKeys: number
}

export interface InventoryData {
  reportInfo: ReportInfo
  keys: KeyRecord[]
}

export type TransactionType = 'checkout' | 'return'

export interface Transaction {
  id: string
  keyId: string
  keyNumber: string
  roomNumber: string | null
  type: TransactionType
  holderName: string
  holderRank: string
  holderUnit: string
  purpose: string
  quantity: number
  timestamp: string
  notes: string
  issuanceId?: string
  issuedBy?: string
  description?: string | null
  dutyPhone?: string
  orgAccountNumber?: string
  returnDate?: string
}

export interface IssuedKeyForm {
  id: string
  keyId: string
  keyNumber: string
  roomNumber: string | null
  holderName: string
  holderRank: string
  holderUnit: string
  purpose: string
  quantity: number
  checkedOutAt: string
  notes: string
  issuedBy?: string
  description?: string | null
  dutyPhone?: string
  orgAccountNumber?: string
  returnDate?: string
}

export interface CheckoutRequest {
  keyId: string
  holderName: string
  holderRank: string
  holderUnit: string
  purpose: string
  quantity: number
  notes?: string
  issuedBy: string
  dutyPhone?: string
  orgAccountNumber?: string
  returnDate?: string
}

export interface ReturnRequest {
  keyId: string
  issuanceId: string
  holderName: string
  holderRank: string
  quantity: number
  notes?: string
}

export interface AddKeyRequest {
  keyNumber: string
  roomNumber?: string
  description?: string
  totalQty: number
}

export interface UpdateKeyRequest {
  keyId: string
  description: string | null
}

export interface RemoveKeysRequest {
  keyIds: string[]
}

export type TransactionDeleteFilter = 'selected' | 'last24h' | 'olderThan24h' | 'all'

export interface DeleteTransactionsRequest {
  transactionIds?: string[]
  filter: TransactionDeleteFilter
}

export interface DeleteTransactionsResult {
  removedCount: number
}

export interface ExportCsvResult {
  canceled: boolean
  filePath?: string
  exportedCount?: number
}

export interface HandReceiptRequest {
  issuanceId: string
}

export interface HandReceiptSaveResult {
  canceled: boolean
  filePath?: string
}

export interface HandReceiptPrintResult {
  printed: boolean
  canceled?: boolean
}

export interface SaveBackupResult {
  filePath: string
  savedAt: string
  keyCount: number
  transactionCount: number
}

export interface RestoreBackupResult {
  canceled?: boolean
  filePath?: string
  savedAt?: string
  keyCount?: number
  transactionCount?: number
}

export interface ProfileInfo {
  profilePath: string
  currentPath: string
  backupsPath: string
  backupCount: number
}

export interface InventoryStats {
  totalRecords: number
  availableKeys: number
  issuedKeys: number
  activeCheckouts: number
}

export type UpdateState =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'unavailable'
  | 'error'

export interface UpdateStatus {
  state: UpdateState
  version?: string
  percent?: number
  message?: string
  releaseNotes?: string
}

export interface AppVersionInfo {
  version: string
  packaged: boolean
}

export interface KeysysAPI {
  getInventory: () => Promise<InventoryData>
  getTransactions: () => Promise<Transaction[]>
  getIssuedForms: () => Promise<IssuedKeyForm[]>
  getProfileInfo: () => Promise<ProfileInfo>
  saveBackup: () => Promise<SaveBackupResult>
  restoreBackup: () => Promise<RestoreBackupResult>
  openProfileFolder: () => Promise<void>
  checkoutKey: (request: CheckoutRequest) => Promise<Transaction>
  returnKey: (request: ReturnRequest) => Promise<Transaction>
  addKey: (request: AddKeyRequest) => Promise<KeyRecord>
  updateKey: (request: UpdateKeyRequest) => Promise<KeyRecord>
  removeKeys: (request: RemoveKeysRequest) => Promise<{ removedCount: number }>
  deleteTransactions: (request: DeleteTransactionsRequest) => Promise<DeleteTransactionsResult>
  exportCsv: () => Promise<ExportCsvResult>
  saveHandReceipt: (request: HandReceiptRequest) => Promise<HandReceiptSaveResult>
  printHandReceipt: (request: HandReceiptRequest) => Promise<HandReceiptPrintResult>
  searchKeys: (query: string) => Promise<KeyRecord[]>
  getAppVersion: () => Promise<AppVersionInfo>
  getUpdateStatus: () => Promise<UpdateStatus>
  checkForUpdates: () => Promise<UpdateStatus>
  installUpdate: () => Promise<void>
  onBackupSaved: (callback: (result: SaveBackupResult) => void) => () => void
  onBackupRestored: (callback: (result: RestoreBackupResult) => void) => () => void
  onBackupError: (callback: (error: { message: string }) => void) => () => void
  onUpdateStatus: (callback: (status: UpdateStatus) => void) => () => void
}

declare global {
  interface Window {
    keysys: KeysysAPI
  }
}
