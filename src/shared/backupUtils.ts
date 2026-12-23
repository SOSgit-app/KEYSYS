import type { InventoryData, KeyRecord, ReportInfo, Transaction } from './types'
import type { IssuedKeyForm } from './types'

export const BACKUP_VERSION = 1 as const

export interface KeysysBackup {
  version: typeof BACKUP_VERSION
  savedAt: string
  inventory: {
    reportInfo: ReportInfo
    keys: Array<Omit<KeyRecord, 'id'>>
  }
  transactions: Transaction[]
  issuedForms?: IssuedKeyForm[]
}

export interface SaveBackupResult {
  filePath: string
  savedAt: string
  keyCount: number
  transactionCount: number
}

export interface RestoreBackupResult {
  filePath: string
  savedAt: string
  keyCount: number
  transactionCount: number
}

export interface ProfileInfo {
  profilePath: string
  currentPath: string
  backupsPath: string
  backupCount: number
}

export function backupFilename(date = new Date()): string {
  const stamp = date
    .toISOString()
    .replace(/[:.]/g, '-')
    .replace('T', '_')
    .slice(0, 19)
  return `keysys-backup-${stamp}.json`
}

export function createBackupPayload(
  inventory: InventoryData,
  transactions: Transaction[],
  issuedForms: IssuedKeyForm[] = [],
  savedAt = new Date().toISOString()
): KeysysBackup {
  return {
    version: BACKUP_VERSION,
    savedAt,
    inventory: {
      reportInfo: inventory.reportInfo,
      keys: inventory.keys.map(({ id: _id, ...rest }) => rest)
    },
    transactions,
    issuedForms
  }
}

export function validateBackup(raw: unknown): KeysysBackup {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid backup file: not a valid JSON object.')
  }

  const backup = raw as Partial<KeysysBackup>

  if (backup.version !== BACKUP_VERSION) {
    throw new Error('Unsupported backup file version.')
  }

  if (!backup.savedAt || typeof backup.savedAt !== 'string') {
    throw new Error('Invalid backup file: missing save timestamp.')
  }

  if (!backup.inventory?.reportInfo || !Array.isArray(backup.inventory.keys)) {
    throw new Error('Invalid backup file: missing inventory data.')
  }

  if (!Array.isArray(backup.transactions)) {
    throw new Error('Invalid backup file: missing transaction log.')
  }

  return backup as KeysysBackup
}
