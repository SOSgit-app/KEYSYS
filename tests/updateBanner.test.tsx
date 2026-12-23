import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UpdateBanner } from '../src/renderer/src/components/UpdateBanner'

describe('UpdateBanner', () => {
  it('tells the user when an update is available and starts install', async () => {
    const user = userEvent.setup()
    const onInstall = vi.fn()
    const onDismiss = vi.fn()

    render(
      <UpdateBanner
        status={{ state: 'available', version: '1.2.0', releaseNotes: 'Receipt fixes' }}
        onInstall={onInstall}
        onDismiss={onDismiss}
      />
    )

    expect(screen.getByText('KEYSYS 1.2.0 is available.')).toBeInTheDocument()
    expect(screen.getByText('Receipt fixes')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Install Update' }))
    expect(onInstall).toHaveBeenCalledTimes(1)
  })

  it('shows download progress and hides dismiss while installing', () => {
    render(
      <UpdateBanner
        status={{ state: 'downloading', version: '1.2.0', percent: 67 }}
        onInstall={vi.fn()}
        onDismiss={vi.fn()}
      />
    )

    expect(screen.getByText('Downloading KEYSYS 1.2.0… 67%')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument()
  })

  it('stays hidden when the app is already current', () => {
    const { container } = render(
      <UpdateBanner
        status={{ state: 'not-available', version: '1.0.0' }}
        onInstall={vi.fn()}
        onDismiss={vi.fn()}
      />
    )

    expect(container).toBeEmptyDOMElement()
  })
})
