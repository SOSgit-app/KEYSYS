import { FormEvent, useEffect, useMemo, useState } from 'react'
import type { IssuedKeyForm, KeyRecord } from '@shared/types'
import { displayOptional, formatHolderLabel } from '@shared/keyUtils'
import { filterIssuancesForKey } from '@shared/issuanceUtils'

interface ReturnModalProps {
  keyRecord: KeyRecord
  issuances: IssuedKeyForm[]
  onClose: () => void
  onSuccess: (message: string) => Promise<void>
}

export function ReturnModal({ keyRecord, issuances, onClose, onSuccess }: ReturnModalProps) {
  const keyIssuances = useMemo(
    () => filterIssuancesForKey(issuances, keyRecord.id),
    [issuances, keyRecord.id]
  )

  const [issuanceId, setIssuanceId] = useState(keyIssuances[0]?.id ?? '')
  const [holderRank, setHolderRank] = useState(keyIssuances[0]?.holderRank ?? '')
  const [holderName, setHolderName] = useState(keyIssuances[0]?.holderName ?? '')
  const [quantity, setQuantity] = useState(1)
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedIssuance = keyIssuances.find((form) => form.id === issuanceId) ?? null
  const maxQuantity = selectedIssuance?.quantity ?? keyRecord.issuedQty

  useEffect(() => {
    if (!selectedIssuance) return
    setHolderRank(selectedIssuance.holderRank)
    setHolderName(selectedIssuance.holderName)
    setQuantity(1)
  }, [issuanceId, selectedIssuance])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      if (!issuanceId) throw new Error('Select an issued key form to return.')

      await window.keysys.returnKey({
        keyId: keyRecord.id,
        issuanceId,
        holderName,
        holderRank,
        quantity,
        notes
      })
      const holder = formatHolderLabel(holderRank, holderName)
      await onSuccess(`Key ${keyRecord.keyNumber} returned by ${holder}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Return failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-labelledby="return-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2 id="return-title">Return Key</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <div className="modal-key-info">
          <span className="mono">{keyRecord.keyNumber}</span>
          <span>{keyRecord.roomNumber ?? 'No room assigned'}</span>
          <span className="muted">{keyRecord.issuedQty} issued out</span>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          {error && <div className="alert alert-error">{error}</div>}

          {keyIssuances.length > 0 && (
            <label>
              Issued Key Form *
              <select
                required
                value={issuanceId}
                onChange={(e) => setIssuanceId(e.target.value)}
              >
                {keyIssuances.map((form) => (
                  <option key={form.id} value={form.id}>
                    {formatHolderLabel(form.holderRank, form.holderName)} — Qty {form.quantity}
                  </option>
                ))}
              </select>
            </label>
          )}

          <p className="readonly-field">
            <span>Issued by</span>
            <strong>{displayOptional(selectedIssuance?.issuedBy)}</strong>
          </p>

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
            Quantity
            <input
              type="number"
              min={1}
              max={maxQuantity}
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
              placeholder="Condition, remarks, etc."
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Processing…' : 'Accept Return'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
