import type { UpdateStatus } from '@shared/types'
import { isUpdateActionable, updateBannerMessage } from '@shared/updateUtils'

interface UpdateBannerProps {
  status: UpdateStatus | null
  onInstall: () => void
  onDismiss: () => void
}

export function UpdateBanner({ status, onInstall, onDismiss }: UpdateBannerProps) {
  if (!status || status.state === 'idle' || status.state === 'checking') {
    return null
  }

  if (status.state === 'not-available' || status.state === 'unavailable') {
    return null
  }

  const canInstall = status.state === 'available' || status.state === 'downloaded'
  const message = updateBannerMessage(status)

  return (
    <div className={`alert ${status.state === 'error' ? 'alert-error' : 'alert-update'}`} role="status">
      <div className="update-banner">
        <div>
          <strong>{message}</strong>
          {status.releaseNotes && isUpdateActionable(status) && (
            <p className="update-notes">{status.releaseNotes}</p>
          )}
        </div>
        <div className="update-banner-actions">
          {canInstall && (
            <button type="button" className="btn btn-sm btn-primary" onClick={onInstall}>
              {status.state === 'downloaded' ? 'Restart and Install' : 'Install Update'}
            </button>
          )}
          {status.state !== 'downloading' && (
            <button type="button" className="btn btn-sm btn-secondary" onClick={onDismiss}>
              Dismiss
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
