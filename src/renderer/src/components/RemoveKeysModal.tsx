import { useState } from 'react'
import type { KeyRecord } from '@shared/types'
import { summarizeKeysForRemoval } from '@shared/keyUtils'

interface RemoveKeysModalProps {
  keyRecords: KeyRecord[]
  onClose: () => void
  onSuccess: (message: string) => Promise<void>
}

function locationLabel(key: KeyRecord): string {
  if (key.roomNumber) return key.roomNumber
  return 'No room assigned'
}

export function RemoveKeysModal({ keyRecords, onClose, onSuccess }: RemoveKeysModalProps) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const summary = summarizeKeysForRemoval(keyRecords)
  const isBulk = keyRecords.length > 1

  const handleRemove = async () => {
    setSubmitting(true)
    setError(null)

    try {
      const result = await window.keysys.removeKeys({
        keyIds: keyRecords.map((key) => key.id)
      })

      const message = result.removedCount === 1
        ? `Key ${keyRecords[0].keyNumber} removed from inventory.`
        : `${result.removedCount} keys removed from inventory.`

      await onSuccess(message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove keys.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal modal-wide"
        role="dialog"
        aria-labelledby="remove-keys-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2 id="remove-keys-title">{isBulk ? 'Remove Selected Keys' : 'Remove Key'}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}

          {isBulk ? (
            <>
              <p className="confirm-text">
                Remove <strong>{summary.count}</strong> selected keys from the inventory?
              </p>
              <ul className="remove-preview-list">
                {keyRecords.slice(0, 8).map((key) => (
                  <li key={key.id}>
                    <span className="mono">{key.keyNumber}</span>
                    <span className="muted"> — {locationLabel(key)}</span>
                  </li>
                ))}
                {keyRecords.length > 8 && (
                  <li className="muted">…and {keyRecords.length - 8} more</li>
                )}
              </ul>
            </>
          ) : (
            <p className="confirm-text">
              Remove key <strong className="mono">{keyRecords[0].keyNumber}</strong> (
              {locationLabel(keyRecords[0])}) from the inventory?
            </p>
          )}

          <p className="muted confirm-warning">
            This action cannot be undone. All selected records will be removed
            {summary.issuedCount > 0
              ? `, including ${summary.issuedCount} issued ${summary.issuedCount === 1 ? 'copy' : 'copies'}.`
              : ` (${summary.availableCount} available ${summary.availableCount === 1 ? 'copy' : 'copies'}).`}
          </p>
        </div>

        <div className="modal-actions modal-actions-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={submitting}
            onClick={() => void handleRemove()}
          >
            {submitting
              ? 'Removing…'
              : isBulk
                ? `Remove ${summary.count} Keys`
                : 'Remove Key'}
          </button>
        </div>
      </div>
    </div>
  )
}
