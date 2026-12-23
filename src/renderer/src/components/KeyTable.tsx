import type { KeyRecord } from '@shared/types'

interface KeyTableProps {
  keys: KeyRecord[]
  selectedIds: Set<string>
  viewedKeyId: string | null
  onSelectionChange: (ids: Set<string>) => void
  onViewKey: (key: KeyRecord) => void
  onCheckout: (key: KeyRecord) => void
  onReturn: (key: KeyRecord) => void
  onEdit: (key: KeyRecord) => void
}

function locationLabel(key: KeyRecord): string {
  if (key.roomNumber) return key.roomNumber
  return '—'
}

export function KeyTable({
  keys,
  selectedIds,
  viewedKeyId,
  onSelectionChange,
  onViewKey,
  onCheckout,
  onReturn,
  onEdit
}: KeyTableProps) {
  if (keys.length === 0) {
    return (
      <div className="empty-state">
        <p>No keys match your search.</p>
      </div>
    )
  }

  const allVisibleSelected = keys.every((key) => selectedIds.has(key.id))
  const someVisibleSelected = keys.some((key) => selectedIds.has(key.id))

  const toggleKey = (keyId: string) => {
    const next = new Set(selectedIds)
    if (next.has(keyId)) {
      next.delete(keyId)
    } else {
      next.add(keyId)
    }
    onSelectionChange(next)
  }

  const toggleAllVisible = () => {
    const next = new Set(selectedIds)
    if (allVisibleSelected) {
      keys.forEach((key) => next.delete(key.id))
    } else {
      keys.forEach((key) => next.add(key.id))
    }
    onSelectionChange(next)
  }

  return (
    <div className="table-wrap">
      <table className="key-table">
        <thead>
          <tr>
            <th className="select-col">
              <input
                type="checkbox"
                className="row-checkbox"
                aria-label="Select all visible keys"
                checked={allVisibleSelected}
                ref={(input) => {
                  if (input) input.indeterminate = someVisibleSelected && !allVisibleSelected
                }}
                onChange={toggleAllVisible}
              />
            </th>
            <th>Key #</th>
            <th>Room / Location</th>
            <th>Description</th>
            <th>Available</th>
            <th>Issued</th>
            <th>Total</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((key) => {
            const isSelected = selectedIds.has(key.id)
            const isViewed = viewedKeyId === key.id

            return (
              <tr
                key={key.id}
                className={[
                  isSelected ? 'row-selected' : undefined,
                  isViewed ? 'row-viewed' : undefined
                ]
                  .filter(Boolean)
                  .join(' ') || undefined}
                onClick={() => onViewKey(key)}
              >
                <td className="select-col" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    className="row-checkbox"
                    aria-label={`Select key ${key.keyNumber}`}
                    checked={isSelected}
                    onChange={() => toggleKey(key.id)}
                  />
                </td>
                <td className="mono">{key.keyNumber}</td>
                <td>{locationLabel(key)}</td>
                <td className="description-cell">{key.description ?? '—'}</td>
                <td>
                  <span className={`qty-badge ${key.availableQty > 0 ? 'available' : 'empty'}`}>
                    {key.availableQty}
                  </span>
                </td>
                <td>
                  <span className={`qty-badge ${key.issuedQty > 0 ? 'issued' : 'empty'}`}>
                    {key.issuedQty}
                  </span>
                </td>
                <td>{key.totalQty}</td>
                <td className="actions-cell" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => onEdit(key)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={key.availableQty === 0}
                    onClick={() => onCheckout(key)}
                  >
                    Check Out
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    disabled={key.issuedQty === 0}
                    onClick={() => onReturn(key)}
                  >
                    Return
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
