import { FormEvent, useState } from 'react'

interface AddKeyModalProps {
  onClose: () => void
  onSuccess: (message: string) => Promise<void>
}

export function AddKeyModal({ onClose, onSuccess }: AddKeyModalProps) {
  const [keyNumber, setKeyNumber] = useState('')
  const [roomNumber, setRoomNumber] = useState('')
  const [description, setDescription] = useState('')
  const [totalQty, setTotalQty] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await window.keysys.addKey({
        keyNumber,
        roomNumber: roomNumber || undefined,
        description: description || undefined,
        totalQty
      })
      await onSuccess(`Key ${keyNumber.trim()} added to inventory.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add key.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-labelledby="add-key-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2 id="add-key-title">Add Key</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <form className="modal-form" onSubmit={handleSubmit}>
          {error && <div className="alert alert-error">{error}</div>}

          <label>
            Key Number *
            <input
              required
              value={keyNumber}
              onChange={(e) => setKeyNumber(e.target.value)}
              placeholder="e.g. 126A47"
            />
          </label>

          <label>
            Room / Location
            <input
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              placeholder="e.g. 204 or Submaster"
            />
          </label>

          <label>
            Description
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes"
            />
          </label>

          <label>
            Total Quantity
            <input
              type="number"
              min={1}
              value={totalQty}
              onChange={(e) => setTotalQty(Number(e.target.value))}
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Adding…' : 'Add Key'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
