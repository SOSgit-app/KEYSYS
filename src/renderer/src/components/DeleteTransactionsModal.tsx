import { useMemo, useState } from 'react'
import type { Transaction, TransactionDeleteFilter } from '@shared/types'
import {
  getDeleteFilterLabel,
  selectTransactionsForDeletion
} from '@shared/transactionUtils'

interface DeleteTransactionsModalProps {
  transactions: Transaction[]
  filter: TransactionDeleteFilter
  selectedIds: Set<string>
  onClose: () => void
  onSuccess: (message: string) => Promise<void>
}

export function DeleteTransactionsModal({
  transactions,
  filter,
  selectedIds,
  onClose,
  onSuccess
}: DeleteTransactionsModalProps) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const matchingTransactions = useMemo(
    () => selectTransactionsForDeletion(transactions, filter, selectedIds),
    [transactions, filter, selectedIds]
  )

  const handleDelete = async () => {
    setSubmitting(true)
    setError(null)

    try {
      const result = await window.keysys.deleteTransactions({
        filter,
        transactionIds: filter === 'selected' ? [...selectedIds] : undefined
      })

      await onSuccess(
        `${result.removedCount} ${result.removedCount === 1 ? 'transaction' : 'transactions'} deleted. Inventory counts were recalculated.`
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete transactions.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-labelledby="delete-transactions-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2 id="delete-transactions-title">Delete Transactions</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}

          <p className="confirm-text">
            Delete <strong>{matchingTransactions.length}</strong>{' '}
            {matchingTransactions.length === 1 ? 'transaction' : 'transactions'} (
            {getDeleteFilterLabel(filter)})?
          </p>
          <p className="muted confirm-warning">
            This cannot be undone. Key available/issued counts and active issued forms will be
            recalculated from the remaining log entries.
          </p>
        </div>

        <div className="modal-actions modal-actions-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={submitting || matchingTransactions.length === 0}
            onClick={() => void handleDelete()}
          >
            {submitting ? 'Deleting…' : `Delete ${matchingTransactions.length}`}
          </button>
        </div>
      </div>
    </div>
  )
}
