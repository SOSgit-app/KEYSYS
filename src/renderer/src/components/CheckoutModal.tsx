import { FormEvent, useState } from 'react'
import type { KeyRecord } from '@shared/types'
import { formatHolderLabel } from '@shared/keyUtils'

interface CheckoutModalProps {
  keyRecord: KeyRecord
  onClose: () => void
  onSuccess: (message: string) => Promise<void>
}

export function CheckoutModal({ keyRecord, onClose, onSuccess }: CheckoutModalProps) {
  const [holderRank, setHolderRank] = useState('')
  const [holderName, setHolderName] = useState('')
  const [holderUnit, setHolderUnit] = useState('')
  const [purpose, setPurpose] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await window.keysys.checkoutKey({
        keyId: keyRecord.id,
        holderName,
        holderRank,
        holderUnit,
        purpose,
        quantity,
        notes
      })
      const holder = formatHolderLabel(holderRank, holderName)
      await onSuccess(`Key ${keyRecord.keyNumber} checked out to ${holder}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-labelledby="checkout-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2 id="checkout-title">Check Out Key</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <div className="modal-key-info">
          <span className="mono">{keyRecord.keyNumber}</span>
          <span>{keyRecord.roomNumber ?? 'No room assigned'}</span>
          <span className="muted">{keyRecord.availableQty} available</span>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          {error && <div className="alert alert-error">{error}</div>}

          <div className="form-row">
            <label>
              Rank *
              <input
                required
                value={holderRank}
                onChange={(e) => setHolderRank(e.target.value)}
                placeholder="e.g. SSgt, Capt"
              />
            </label>

            <label>
              Name *
              <input
                required
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                placeholder="Last, First MI"
              />
            </label>
          </div>

          <label>
            Unit / Organization *
            <input
              required
              value={holderUnit}
              onChange={(e) => setHolderUnit(e.target.value)}
              placeholder="e.g. 42 TRS / AU"
            />
          </label>

          <label>
            Purpose of Issue *
            <input
              required
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Reason for key issue"
            />
          </label>

          <label>
            Quantity
            <input
              type="number"
              min={1}
              max={keyRecord.availableQty}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
            />
          </label>

          <label>
            Notes
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Optional remarks"
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Processing…' : 'Issue Key'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
