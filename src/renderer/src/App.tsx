import { useCallback, useEffect, useMemo, useState } from 'react'
import type {
  InventoryData,
  IssuedKeyForm,
  KeyRecord,
  Transaction,
  TransactionDeleteFilter,
  UpdateStatus
} from '@shared/types'
import { computeStats, filterKeys } from '@shared/keyUtils'
import { selectTransactionsForDeletion } from '@shared/transactionUtils'
import { Header } from './components/Header'
import { StatsBar } from './components/StatsBar'
import { KeyTable } from './components/KeyTable'
import { TransactionPanel } from './components/TransactionPanel'
import { HistoryPanel } from './components/HistoryPanel'
import { CheckoutModal } from './components/CheckoutModal'
import { ReturnModal } from './components/ReturnModal'
import { AddKeyModal } from './components/AddKeyModal'
import { RemoveKeysModal } from './components/RemoveKeysModal'
import { IssuedFormsPanel } from './components/IssuedFormsPanel'
import { EditKeyModal } from './components/EditKeyModal'
import { ReceiptPromptModal } from './components/ReceiptPromptModal'
import { UpdateBanner } from './components/UpdateBanner'

import { DeleteTransactionsModal } from './components/DeleteTransactionsModal'
import { isWebRuntime } from './web/install'

type Tab = 'inventory' | 'history'
type ModalMode = 'checkout' | 'return' | 'add' | 'edit' | 'remove' | 'deleteTransactions'

export default function App() {
  const [inventory, setInventory] = useState<InventoryData | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [issuedForms, setIssuedForms] = useState<IssuedKeyForm[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<Tab>('inventory')
  const [viewedKeyId, setViewedKeyId] = useState<string | null>(null)
  const [selectedKey, setSelectedKey] = useState<KeyRecord | null>(null)
  const [selectedKeyIds, setSelectedKeyIds] = useState<Set<string>>(() => new Set())
  const [selectedTransactionIds, setSelectedTransactionIds] = useState<Set<string>>(() => new Set())
  const [transactionDeleteFilter, setTransactionDeleteFilter] =
    useState<TransactionDeleteFilter>('selected')
  const [keysToRemove, setKeysToRemove] = useState<KeyRecord[]>([])
  const [pendingReceipt, setPendingReceipt] = useState<{ issuanceId: string; keyNumber: string } | null>(
    null
  )
  const [modalMode, setModalMode] = useState<ModalMode | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null)

  const refreshData = useCallback(async () => {
    try {
      setError(null)
      const [inventoryData, transactionData, issuanceData] = await Promise.all([
        window.keysys.getInventory(),
        window.keysys.getTransactions(),
        window.keysys.getIssuedForms()
      ])
      setInventory(inventoryData)
      setTransactions(transactionData)
      setIssuedForms(issuanceData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshData()
  }, [refreshData])

  useEffect(() => {
    const showStatus = (message: string) => {
      setStatusMessage(message)
      setTimeout(() => setStatusMessage(null), 5000)
    }

    const unsubSaved = window.keysys.onBackupSaved((result) => {
      const fileName = result.filePath.split(/[/\\]/).pop() ?? 'backup'
      showStatus(
        `Backup saved: ${fileName} (${result.keyCount} keys, ${result.transactionCount} transactions).`
      )
    })

    const unsubRestored = window.keysys.onBackupRestored((result) => {
      void refreshData().then(() => {
        setSelectedKeyIds(new Set())
        const fileName = result.filePath?.split(/[/\\]/).pop() ?? 'backup'
        showStatus(
          `Restored from ${fileName} (${result.keyCount ?? 0} keys, ${result.transactionCount ?? 0} transactions).`
        )
      })
    })

    const unsubError = window.keysys.onBackupError((err) => {
      setError(err.message)
    })

    const unsubUpdate = window.keysys.onUpdateStatus((status) => {
      setUpdateStatus(status)
    })

    void window.keysys.getUpdateStatus().then((status) => {
      if (status.state !== 'idle') setUpdateStatus(status)
    })

    return () => {
      unsubSaved()
      unsubRestored()
      unsubError()
      unsubUpdate()
    }
  }, [refreshData])

  const filteredKeys = useMemo(() => {
    if (!inventory) return []
    return filterKeys(inventory.keys, searchQuery)
  }, [inventory, searchQuery])

  const selectedKeys = useMemo(() => {
    if (!inventory) return []
    return inventory.keys.filter((key) => selectedKeyIds.has(key.id))
  }, [inventory, selectedKeyIds])

  const viewedKey = useMemo(() => {
    if (!inventory || !viewedKeyId) return null
    return inventory.keys.find((key) => key.id === viewedKeyId) ?? null
  }, [inventory, viewedKeyId])

  const stats = useMemo(() => {
    if (!inventory) {
      return { totalRecords: 0, availableKeys: 0, issuedKeys: 0, activeCheckouts: 0 }
    }
    const checkoutCount = transactions.filter((t) => t.type === 'checkout').length
    return computeStats(inventory.keys, checkoutCount)
  }, [inventory, transactions])

  const openCheckout = (key: KeyRecord) => {
    setSelectedKey(key)
    setModalMode('checkout')
  }

  const openReturn = (key: KeyRecord) => {
    setViewedKeyId(key.id)
    setSelectedKey(key)
    setModalMode('return')
  }

  const viewKey = (key: KeyRecord) => {
    setViewedKeyId(key.id)
  }

  const openRemove = (keys: KeyRecord[]) => {
    setKeysToRemove(keys)
    setModalMode('remove')
  }

  const openBulkRemove = () => {
    openRemove(selectedKeys)
  }

  const openAdd = () => {
    setSelectedKey(null)
    setModalMode('add')
  }

  const openEdit = (key: KeyRecord) => {
    setSelectedKey(key)
    setModalMode('edit')
  }

  const closeModal = () => {
    setModalMode(null)
    setSelectedKey(null)
    setKeysToRemove([])
  }

  const clearSelection = () => {
    setSelectedKeyIds(new Set())
  }

  const clearTransactionSelection = () => {
    setSelectedTransactionIds(new Set())
  }

  const deleteMatchCount = useMemo(
    () =>
      selectTransactionsForDeletion(
        transactions,
        transactionDeleteFilter,
        selectedTransactionIds
      ).length,
    [transactions, transactionDeleteFilter, selectedTransactionIds]
  )

  const openDeleteTransactions = () => {
    setModalMode('deleteTransactions')
  }

  const handleTransactionDeleteSuccess = async (message: string) => {
    setStatusMessage(message)
    setModalMode(null)
    clearTransactionSelection()
    await refreshData()
    setTimeout(() => setStatusMessage(null), 5000)
  }

  const handleSuccess = async (message: string, issuanceId?: string) => {
    const issuedKeyNumber = selectedKey?.keyNumber
    setStatusMessage(message)
    closeModal()
    clearSelection()
    await refreshData()
    if (issuanceId && issuedKeyNumber) {
      setPendingReceipt({ issuanceId, keyNumber: issuedKeyNumber })
    }
    setTimeout(() => setStatusMessage(null), 4000)
  }

  const handleExportCsv = async () => {
    try {
      setError(null)
      const result = await window.keysys.exportCsv()

      if (result.canceled) return

      setStatusMessage(
        `Exported ${result.exportedCount ?? 0} keys to ${result.filePath ?? 'CSV file'}.`
      )
      setTimeout(() => setStatusMessage(null), 5000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export CSV.')
    }
  }

  const handleSaveBackup = async () => {
    try {
      setError(null)
      await window.keysys.saveBackup()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save backup.')
    }
  }

  const handleRestoreBackup = async () => {
    try {
      setError(null)
      const result = await window.keysys.restoreBackup()
      if (result.canceled) return
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore backup.')
    }
  }

  useEffect(() => {
    if (!isWebRuntime()) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return
      const key = event.key.toLowerCase()
      if (key === 's') {
        event.preventDefault()
        void handleSaveBackup()
      }
      if (key === 'o') {
        event.preventDefault()
        void handleRestoreBackup()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  if (loading) {
    return (
      <div className="app-shell">
        <div className="loading-state">
          <div className="loading-emblem" aria-hidden="true" />
          <p>Initializing Key Control System…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <Header reportInfo={inventory?.reportInfo ?? null} />

      <main className="main-content">
        {isWebRuntime() && (
          <div className="web-storage-banner" role="note">
            Web version: data is stored in this browser only. Use Save Backup / Restore Backup to
            move records between machines.
            <div className="web-storage-actions">
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => void handleSaveBackup()}>
                Save Backup
              </button>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => void handleRestoreBackup()}
              >
                Restore Backup
              </button>
            </div>
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}
        {statusMessage && <div className="alert alert-success">{statusMessage}</div>}
        <UpdateBanner
          status={updateStatus}
          onInstall={() => {
            void window.keysys.installUpdate().catch((err: unknown) => {
              setError(err instanceof Error ? err.message : 'Failed to install the update.')
            })
          }}
          onDismiss={() => setUpdateStatus(null)}
        />

        <StatsBar stats={stats} />

        <nav className="tab-nav" aria-label="Main navigation">
          <button
            type="button"
            className={activeTab === 'inventory' ? 'tab active' : 'tab'}
            onClick={() => setActiveTab('inventory')}
          >
            Key Inventory
          </button>
          <button
            type="button"
            className={activeTab === 'history' ? 'tab active' : 'tab'}
            onClick={() => setActiveTab('history')}
          >
            Transaction Log
          </button>
        </nav>

        {activeTab === 'inventory' ? (
          <>
            <div className="toolbar">
              <label className="search-field">
                <span className="sr-only">Search keys</span>
                <input
                  type="search"
                  placeholder="Search by key number, room, or description…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </label>
              <button type="button" className="btn btn-primary" onClick={openAdd}>
                + Add Key
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => void handleExportCsv()}>
                Export CSV
              </button>
              <span className="result-count">{filteredKeys.length} records</span>
            </div>

            {selectedKeys.length > 0 && (
              <div className="selection-bar">
                <span>{selectedKeys.length} selected</span>
                <div className="selection-actions">
                  <button type="button" className="btn btn-sm btn-danger" onClick={openBulkRemove}>
                    Remove Selected
                  </button>
                  <button type="button" className="btn btn-sm btn-secondary" onClick={clearSelection}>
                    Clear Selection
                  </button>
                </div>
              </div>
            )}

            <KeyTable
              keys={filteredKeys}
              selectedIds={selectedKeyIds}
              viewedKeyId={viewedKeyId}
              onSelectionChange={setSelectedKeyIds}
              onViewKey={viewKey}
              onCheckout={openCheckout}
              onReturn={openReturn}
              onEdit={openEdit}
            />

            <IssuedFormsPanel
              keyRecord={viewedKey}
              issuances={issuedForms}
              onStatus={(message) => {
                setStatusMessage(message)
                setTimeout(() => setStatusMessage(null), 5000)
              }}
              onError={setError}
            />

            <TransactionPanel />
          </>
        ) : (
          <>
            <div className="toolbar">
              <label className="filter-field">
                <span>Delete range</span>
                <select
                  value={transactionDeleteFilter}
                  onChange={(e) =>
                    setTransactionDeleteFilter(e.target.value as TransactionDeleteFilter)
                  }
                >
                  <option value="selected">Selected only</option>
                  <option value="last24h">Last 24 hours</option>
                  <option value="olderThan24h">Older than 24 hours</option>
                  <option value="all">All transactions</option>
                </select>
              </label>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deleteMatchCount === 0}
                onClick={openDeleteTransactions}
              >
                Delete ({deleteMatchCount})
              </button>
              <span className="result-count">{transactions.length} records</span>
            </div>

            {transactionDeleteFilter === 'selected' && selectedTransactionIds.size > 0 && (
              <div className="selection-bar">
                <span>{selectedTransactionIds.size} selected</span>
                <div className="selection-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={openDeleteTransactions}
                  >
                    Delete Selected
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={clearTransactionSelection}
                  >
                    Clear Selection
                  </button>
                </div>
              </div>
            )}

            <HistoryPanel
              transactions={transactions}
              selectedIds={selectedTransactionIds}
              onSelectionChange={setSelectedTransactionIds}
            />
          </>
        )}
      </main>

      {modalMode === 'checkout' && selectedKey && (
        <CheckoutModal
          keyRecord={selectedKey}
          onClose={closeModal}
          onSuccess={handleSuccess}
        />
      )}

      {modalMode === 'return' && selectedKey && (
        <ReturnModal
          keyRecord={selectedKey}
          issuances={issuedForms}
          onClose={closeModal}
          onSuccess={handleSuccess}
        />
      )}

      {modalMode === 'add' && (
        <AddKeyModal onClose={closeModal} onSuccess={handleSuccess} />
      )}

      {modalMode === 'edit' && selectedKey && (
        <EditKeyModal keyRecord={selectedKey} onClose={closeModal} onSuccess={handleSuccess} />
      )}

      {pendingReceipt && (
        <ReceiptPromptModal
          issuanceId={pendingReceipt.issuanceId}
          keyNumber={pendingReceipt.keyNumber}
          onClose={() => setPendingReceipt(null)}
          onStatus={(message) => {
            setStatusMessage(message)
            setTimeout(() => setStatusMessage(null), 5000)
          }}
          onError={setError}
        />
      )}

      {modalMode === 'remove' && keysToRemove.length > 0 && (
        <RemoveKeysModal
          keyRecords={keysToRemove}
          onClose={closeModal}
          onSuccess={handleSuccess}
        />
      )}

      {modalMode === 'deleteTransactions' && (
        <DeleteTransactionsModal
          transactions={transactions}
          filter={transactionDeleteFilter}
          selectedIds={selectedTransactionIds}
          onClose={closeModal}
          onSuccess={handleTransactionDeleteSuccess}
        />
      )}
    </div>
  )
}
