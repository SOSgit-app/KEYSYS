import { FormEvent, useState } from 'react'
import type { KeyRecord } from '@shared/types'

interface EditKeyModalProps {
  keyRecord: KeyRecord
  onClose: () => void
  onSuccess: (message: string) => Promise<void>
}

export function EditKeyModal({ keyRecord, onClose, onSuccess }: EditKeyModalProps) {
  const [description, setDescription] = useState(keyRecord.description ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await window.keysys.updateKey({
        keyId: keyRecord.id,
        description: description.trim() || null
      })
      await onSuccess(`Description updated for key ${keyRecord.keyNumber}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update key.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-labelledby="edit-key-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2 id="edit-key-title">Edit Key Description</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <div className="modal-key-info">
          <span className="mono">{keyRecord.keyNumber}</span>
          <span>{keyRecord.roomNumber ?? 'No room assigned'}</span>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          {error && <div className="alert alert-error">{error}</div>}

          <label>
            Description
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes"
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving…' : 'Save Description'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
