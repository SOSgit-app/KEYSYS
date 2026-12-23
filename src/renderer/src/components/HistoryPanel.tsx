import type { Transaction } from '@shared/types'
import { displayOptional, formatTimestamp } from '@shared/keyUtils'

interface HistoryPanelProps {
  transactions: Transaction[]
  selectedIds: Set<string>
  onSelectionChange: (ids: Set<string>) => void
}

export function HistoryPanel({
  transactions,
  selectedIds,
  onSelectionChange
}: HistoryPanelProps) {
  if (transactions.length === 0) {
    return (
      <div className="empty-state">
        <p>No transactions recorded yet.</p>
        <p className="muted">Check out or return a key to begin the transaction log.</p>
      </div>
    )
  }

  const allSelected = transactions.every((tx) => selectedIds.has(tx.id))
  const someSelected = transactions.some((tx) => selectedIds.has(tx.id))

  const toggleTransaction = (transactionId: string) => {
    const next = new Set(selectedIds)
    if (next.has(transactionId)) {
      next.delete(transactionId)
    } else {
      next.add(transactionId)
    }
    onSelectionChange(next)
  }

  const toggleAll = () => {
    const next = new Set(selectedIds)
    if (allSelected) {
      transactions.forEach((tx) => next.delete(tx.id))
    } else {
      transactions.forEach((tx) => next.add(tx.id))
    }
    onSelectionChange(next)
  }

  return (
    <div className="table-wrap">
      <table className="key-table history-table">
        <thead>
          <tr>
            <th className="select-col">
              <input
                type="checkbox"
                className="row-checkbox"
                aria-label="Select all transactions"
                checked={allSelected}
                ref={(input) => {
                  if (input) input.indeterminate = someSelected && !allSelected
                }}
                onChange={toggleAll}
              />
            </th>
            <th>Date / Time</th>
            <th>Type</th>
            <th>Key #</th>
            <th>Room</th>
            <th>Rank</th>
            <th>Name</th>
            <th>Unit</th>
            <th>Issued by</th>
            <th>Qty</th>
            <th>Purpose / Notes</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((tx) => {
            const isSelected = selectedIds.has(tx.id)

            return (
              <tr key={tx.id} className={isSelected ? 'row-selected' : undefined}>
                <td className="select-col">
                  <input
                    type="checkbox"
                    className="row-checkbox"
                    aria-label={`Select transaction ${tx.keyNumber} ${tx.type}`}
                    checked={isSelected}
                    onChange={() => toggleTransaction(tx.id)}
                  />
                </td>
                <td>{formatTimestamp(tx.timestamp)}</td>
                <td>
                  <span className={`tx-badge tx-${tx.type}`}>
                    {tx.type === 'checkout' ? 'CHECK OUT' : 'RETURN'}
                  </span>
                </td>
                <td className="mono">{tx.keyNumber}</td>
                <td>{tx.roomNumber ?? '—'}</td>
                <td>{tx.holderRank || '—'}</td>
                <td>{tx.holderName}</td>
                <td>{tx.holderUnit || '—'}</td>
                <td>{displayOptional(tx.issuedBy)}</td>
                <td>{tx.quantity}</td>
                <td>{tx.purpose || tx.notes || '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
