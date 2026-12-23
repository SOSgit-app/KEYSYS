import type { UpdateStatus } from './types'

export function isUpdateActionable(status: UpdateStatus | null): boolean {
  if (!status) return false
  return status.state === 'available' || status.state === 'downloading' || status.state === 'downloaded'
}

export function updateBannerMessage(status: UpdateStatus): string {
  switch (status.state) {
    case 'checking':
      return 'Checking GitHub Releases for a KEYSYS update…'
    case 'available':
      return `KEYSYS ${status.version ?? 'update'} is available.`
    case 'downloading': {
      const percent = Math.max(0, Math.min(100, Math.round(status.percent ?? 0)))
      return `Downloading KEYSYS ${status.version ?? 'update'}… ${percent}%`
    }
    case 'downloaded':
      return `KEYSYS ${status.version ?? 'update'} is ready to install. The app will restart.`
    case 'not-available':
      return `KEYSYS ${status.version ?? ''} is up to date.`.replace('  ', ' ')
    case 'unavailable':
      return status.message ?? 'Updates are available in the installed Windows app.'
    case 'error':
      return status.message ?? 'Could not check for updates.'
    default:
      return ''
  }
}

export function normalizeReleaseNotes(notes: unknown): string | undefined {
  if (typeof notes === 'string') {
    const trimmed = notes.trim()
    return trimmed.length > 0 ? trimmed : undefined
  }

  if (Array.isArray(notes)) {
    const text = notes
      .map((entry) => {
        if (typeof entry === 'string') return entry
        if (entry && typeof entry === 'object' && 'note' in entry && typeof entry.note === 'string') {
          return entry.note
        }
        return ''
      })
      .filter(Boolean)
      .join('\n')
      .trim()
    return text.length > 0 ? text : undefined
  }

  return undefined
}
