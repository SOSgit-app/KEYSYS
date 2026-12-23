import { useState } from 'react'

interface ReceiptPromptModalProps {
  issuanceId: string
  keyNumber: string
  onClose: () => void
  onStatus: (message: string) => void
  onError: (message: string) => void
}

export function ReceiptPromptModal({
  issuanceId,
  keyNumber,
  onClose,
  onStatus,
  onError
}: ReceiptPromptModalProps) {
  const [busy, setBusy] = useState(false)

  const handleSave = async () => {
    setBusy(true)
    try {
      const result = await window.keysys.saveHandReceipt({ issuanceId })
      if (!result.canceled) {
        onStatus(`Saved hand receipt for key ${keyNumber} to ${result.filePath ?? 'PDF file'}.`)
      }
      onClose()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save hand receipt.')
    } finally {
      setBusy(false)
    }
  }

  const handlePrint = async () => {
    setBusy(true)
    try {
      const result = await window.keysys.printHandReceipt({ issuanceId })
      if (result.printed) {
        onStatus(`Sent hand receipt for key ${keyNumber} to the printer.`)
      }
      onClose()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to print hand receipt.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-labelledby="receipt-prompt-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2 id="receipt-prompt-title">Hand Receipt</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <div className="modal-body">
          <p className="confirm-text">
            Key <strong className="mono">{keyNumber}</strong> was issued. Save or print the filled
            hand receipt for a wet signature.
          </p>
        </div>

        <div className="modal-actions modal-actions-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            Skip
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => void handlePrint()} disabled={busy}>
            Print
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void handleSave()} disabled={busy}>
            {busy ? 'Working…' : 'Save PDF'}
          </button>
        </div>
      </div>
    </div>
  )
}
