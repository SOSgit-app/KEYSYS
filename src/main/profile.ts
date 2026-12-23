import { app } from 'electron'
import { join } from 'path'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync
} from 'fs'
import type { InventoryData, IssuedKeyForm, KeyRecord, Transaction } from '../shared/types'
import {
  backupFilename,
  createBackupPayload,
  type KeysysBackup,
  type ProfileInfo,
  type RestoreBackupResult,
  type SaveBackupResult,
  validateBackup
} from '../shared/backupUtils'
import { rebuildIssuancesFromTransactions } from '../shared/issuanceUtils'
import { normalizeKeyRecord } from '../shared/keyUtils'

function ensureDir(dir: string): string {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

export function getProfileDir(): string {
  return ensureDir(join(app.getPath('userData'), 'profile'))
}

export function getCurrentDir(): string {
  return ensureDir(join(getProfileDir(), 'current'))
}

export function getBackupsDir(): string {
  return ensureDir(join(getProfileDir(), 'backups'))
}

function getLegacyDataDir(): string {
  return join(app.getPath('userData'), 'data')
}

function getInventoryPath(): string {
  return join(getCurrentDir(), 'inventory.json')
}

function getTransactionsPath(): string {
  return join(getCurrentDir(), 'transactions.json')
}

function getIssuancesPath(): string {
  return join(getCurrentDir(), 'issuedForms.json')
}

function getSeedInventoryPath(): string {
  return join(app.getAppPath(), 'key_inventory.json')
}

function migrateLegacyDataIfNeeded(): void {
  const legacyDir = getLegacyDataDir()
  const legacyInventory = join(legacyDir, 'inventory.json')
  const currentInventory = getInventoryPath()

  if (!existsSync(currentInventory) && existsSync(legacyInventory)) {
    ensureDir(getCurrentDir())
    copyFileSync(legacyInventory, currentInventory)

    const legacyTransactions = join(legacyDir, 'transactions.json')
    if (existsSync(legacyTransactions)) {
      copyFileSync(legacyTransactions, getTransactionsPath())
    }
  }
}

export function seedInventoryIfNeeded(): void {
  migrateLegacyDataIfNeeded()

  const inventoryPath = getInventoryPath()
  if (existsSync(inventoryPath)) return

  const seedPath = getSeedInventoryPath()
  if (existsSync(seedPath)) {
    copyFileSync(seedPath, inventoryPath)
  }
}

export function readInventory(): InventoryData {
  seedInventoryIfNeeded()
  const raw = JSON.parse(readFileSync(getInventoryPath(), 'utf-8')) as {
    reportInfo: InventoryData['reportInfo']
    keys: Array<Omit<KeyRecord, 'id'>>
  }

  return {
    reportInfo: raw.reportInfo,
    keys: raw.keys.map((key, index) => normalizeKeyRecord(key, index))
  }
}

export function writeInventory(data: InventoryData): void {
  writeFileSync(
    getInventoryPath(),
    JSON.stringify(
      {
        reportInfo: data.reportInfo,
        keys: data.keys.map(({ id: _id, ...rest }) => rest)
      },
      null,
      2
    ),
    'utf-8'
  )
}

export function readTransactions(): Transaction[] {
  seedInventoryIfNeeded()
  const path = getTransactionsPath()
  if (!existsSync(path)) return []
  return JSON.parse(readFileSync(path, 'utf-8')) as Transaction[]
}

export function writeTransactions(transactions: Transaction[]): void {
  writeFileSync(getTransactionsPath(), JSON.stringify(transactions, null, 2), 'utf-8')
}

export function readIssuances(): IssuedKeyForm[] {
  seedInventoryIfNeeded()
  const path = getIssuancesPath()

  if (!existsSync(path)) {
    const rebuilt = rebuildIssuancesFromTransactions(readTransactions())
    writeIssuances(rebuilt)
    return rebuilt
  }

  return JSON.parse(readFileSync(path, 'utf-8')) as IssuedKeyForm[]
}

export function writeIssuances(issuances: IssuedKeyForm[]): void {
  writeFileSync(getIssuancesPath(), JSON.stringify(issuances, null, 2), 'utf-8')
}

export function getProfileInfo(): ProfileInfo {
  const backupsPath = getBackupsDir()
  const backupCount = existsSync(backupsPath)
    ? readdirSync(backupsPath).filter((name) => name.endsWith('.json')).length
    : 0

  return {
    profilePath: getProfileDir(),
    currentPath: getCurrentDir(),
    backupsPath,
    backupCount
  }
}

export function saveBackup(): SaveBackupResult {
  const inventory = readInventory()
  const transactions = readTransactions()
  const issuedForms = readIssuances()
  const savedAt = new Date().toISOString()
  const backup = createBackupPayload(inventory, transactions, issuedForms, savedAt)
  const filePath = join(getBackupsDir(), backupFilename(new Date(savedAt)))

  writeFileSync(filePath, JSON.stringify(backup, null, 2), 'utf-8')

  return {
    filePath,
    savedAt,
    keyCount: inventory.keys.length,
    transactionCount: transactions.length
  }
}

export function restoreBackupFromFile(filePath: string): RestoreBackupResult {
  const raw = JSON.parse(readFileSync(filePath, 'utf-8')) as unknown
  const backup = validateBackup(raw)

  writeFileSync(getInventoryPath(), JSON.stringify(backup.inventory, null, 2), 'utf-8')
  writeFileSync(getTransactionsPath(), JSON.stringify(backup.transactions, null, 2), 'utf-8')

  const issuedForms =
    backup.issuedForms ?? rebuildIssuancesFromTransactions(backup.transactions)
  writeIssuances(issuedForms)

  return {
    filePath,
    savedAt: backup.savedAt,
    keyCount: backup.inventory.keys.length,
    transactionCount: backup.transactions.length
  }
}

export function readBackupFromFile(filePath: string): KeysysBackup {
  const raw = JSON.parse(readFileSync(filePath, 'utf-8')) as unknown
  return validateBackup(raw)
}
