import { useEffect, useMemo, useState } from 'react'
import type { IssuedKeyForm, KeyRecord } from '@shared/types'
import { displayOptional, formatHolderLabel, formatTimestamp } from '@shared/keyUtils'
import { filterIssuancesForKey, formatIssuanceOption } from '@shared/issuanceUtils'
import { formatReceiptDate } from '@shared/receiptUtils'

interface IssuedFormsPanelProps {
  keyRecord: KeyRecord | null
  issuances: IssuedKeyForm[]
  onStatus: (message: string) => void
  onError: (message: string) => void
}

export function IssuedFormsPanel({
  keyRecord,
  issuances,
  onStatus,
  onError
}: IssuedFormsPanelProps) {
  const keyIssuances = useMemo(() => {
    if (!keyRecord) return []
    return filterIssuancesForKey(issuances, keyRecord.id)
  }, [issuances, keyRecord])

  const [selectedId, setSelectedId] = useState<string>('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (keyIssuances.length === 0) {
      setSelectedId('')
      return
    }

    if (!keyIssuances.some((form) => form.id === selectedId)) {
      setSelectedId(keyIssuances[0].id)
    }
  }, [keyIssuances, selectedId])

  if (!keyRecord) {
    return (
      <section className="issued-forms-panel empty-issued-panel">
        <h2>Issued Key Forms</h2>
        <p className="muted">Select a key from the inventory to view its issued forms.</p>
      </section>
    )
  }

  const selectedForm = keyIssuances.find((form) => form.id === selectedId) ?? null

  const handleSaveReceipt = async () => {
    if (!selectedForm) return
    setBusy(true)
    try {
      const result = await window.keysys.saveHandReceipt({ issuanceId: selectedForm.id })
      if (!result.canceled) {
        onStatus(
          `Saved hand receipt for key ${selectedForm.keyNumber} to ${result.filePath ?? 'PDF file'}.`
        )
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save hand receipt.')
    } finally {
      setBusy(false)
    }
  }

  const handlePrintReceipt = async () => {
    if (!selectedForm) return
    setBusy(true)
    try {
      const result = await window.keysys.printHandReceipt({ issuanceId: selectedForm.id })
      if (result.printed) {
        onStatus(`Sent hand receipt for key ${selectedForm.keyNumber} to the printer.`)
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to print hand receipt.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="issued-forms-panel">
      <div className="issued-forms-header">
        <h2>Issued Key Forms</h2>
        <span className="mono issued-key-label">{keyRecord.keyNumber}</span>
        <span className="muted">
          {keyRecord.roomNumber ?? 'No room'} · {keyIssuances.length} active form
          {keyIssuances.length === 1 ? '' : 's'}
        </span>
      </div>

      {keyIssuances.length === 0 ? (
        <p className="muted">No active issuances for this key.</p>
      ) : (
        <>
          <label className="issued-form-select">
            <span>Select issued form</span>
            <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
              {keyIssuances.map((form) => (
                <option key={form.id} value={form.id}>
                  {formatIssuanceOption(form)}
                </option>
              ))}
            </select>
          </label>

          {selectedForm && (
            <>
              <dl className="issued-form-details">
                <div>
                  <dt>Rank</dt>
                  <dd>{selectedForm.holderRank || '—'}</dd>
                </div>
                <div>
                  <dt>Name</dt>
                  <dd>{selectedForm.holderName}</dd>
                </div>
                <div>
                  <dt>Holder</dt>
                  <dd>{formatHolderLabel(selectedForm.holderRank, selectedForm.holderName)}</dd>
                </div>
                <div>
                  <dt>Unit</dt>
                  <dd>{selectedForm.holderUnit || '—'}</dd>
                </div>
                <div>
                  <dt>Issued by</dt>
                  <dd>{displayOptional(selectedForm.issuedBy)}</dd>
                </div>
                <div>
                  <dt>Purpose</dt>
                  <dd>{selectedForm.purpose || '—'}</dd>
                </div>
                <div>
                  <dt>Quantity</dt>
                  <dd>{selectedForm.quantity}</dd>
                </div>
                <div>
                  <dt>Checked Out</dt>
                  <dd>{formatTimestamp(selectedForm.checkedOutAt)}</dd>
                </div>
                <div>
                  <dt>Return Date</dt>
                  <dd>{displayOptional(formatReceiptDate(selectedForm.returnDate) || selectedForm.returnDate)}</dd>
                </div>
                <div>
                  <dt>Duty Phone</dt>
                  <dd>{displayOptional(selectedForm.dutyPhone)}</dd>
                </div>
                <div>
                  <dt>Orgn Acct No.</dt>
                  <dd>{displayOptional(selectedForm.orgAccountNumber)}</dd>
                </div>
                <div className="detail-wide">
                  <dt>Description at issue</dt>
                  <dd>{displayOptional(selectedForm.description ?? keyRecord.description)}</dd>
                </div>
                <div className="detail-wide">
                  <dt>Notes</dt>
                  <dd>{selectedForm.notes || '—'}</dd>
                </div>
              </dl>

              <div className="issued-form-actions">
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  disabled={busy}
                  onClick={() => void handlePrintReceipt()}
                >
                  Print Receipt
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={busy}
                  onClick={() => void handleSaveReceipt()}
                >
                  Save Receipt PDF
                </button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}
