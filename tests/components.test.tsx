import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StatsBar } from '../src/renderer/src/components/StatsBar'
import { KeyTable } from '../src/renderer/src/components/KeyTable'
import type { KeyRecord } from '../src/shared/types'

const mockKey: KeyRecord = {
  id: '126A1::102::0',
  keyNumber: '126A1',
  roomNumber: '102',
  description: 'Classroom',
  availableQty: 2,
  totalQty: 2,
  issuedQty: 0
}

const mockKeyTwo: KeyRecord = {
  id: '126A2::104::1',
  keyNumber: '126A2',
  roomNumber: '104',
  description: null,
  availableQty: 1,
  totalQty: 1,
  issuedQty: 0
}

const tableProps = {
  selectedIds: new Set<string>(),
  viewedKeyId: null as string | null,
  onSelectionChange: vi.fn(),
  onViewKey: vi.fn(),
  onCheckout: vi.fn(),
  onReturn: vi.fn(),
  onEdit: vi.fn()
}

describe('StatsBar', () => {
  it('renders inventory statistics', () => {
    render(
      <StatsBar
        stats={{
          totalRecords: 266,
          availableKeys: 245,
          issuedKeys: 372,
          activeCheckouts: 10
        }}
      />
    )

    expect(screen.getByText('266')).toBeInTheDocument()
    expect(screen.getByText('245')).toBeInTheDocument()
    expect(screen.getByText('372')).toBeInTheDocument()
    expect(screen.getByText('10')).toBeInTheDocument()
    expect(screen.getByText('Key Records')).toBeInTheDocument()
  })
})

describe('KeyTable', () => {
  it('renders key rows and action buttons', () => {
    render(<KeyTable keys={[mockKey]} {...tableProps} />)

    expect(screen.getByText('126A1')).toBeInTheDocument()
    expect(screen.getByText('102')).toBeInTheDocument()
    expect(screen.getByText('Classroom')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Check Out' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Return' })).toBeDisabled()
  })

  it('calls onEdit when Edit is clicked', async () => {
    const user = userEvent.setup()
    const onEdit = vi.fn()

    render(<KeyTable keys={[mockKey]} {...tableProps} onEdit={onEdit} />)

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(onEdit).toHaveBeenCalledWith(mockKey)
  })

  it('calls onCheckout when Check Out is clicked', async () => {
    const user = userEvent.setup()
    const onCheckout = vi.fn()

    render(<KeyTable keys={[mockKey]} {...tableProps} onCheckout={onCheckout} />)

    await user.click(screen.getByRole('button', { name: 'Check Out' }))
    expect(onCheckout).toHaveBeenCalledWith(mockKey)
  })

  it('calls onViewKey when a row is clicked', async () => {
    const user = userEvent.setup()
    const onViewKey = vi.fn()

    render(<KeyTable keys={[mockKey]} {...tableProps} onViewKey={onViewKey} />)

    await user.click(screen.getByText('126A1'))
    expect(onViewKey).toHaveBeenCalledWith(mockKey)
  })

  it('toggles row selection via checkbox', async () => {
    const user = userEvent.setup()
    const onSelectionChange = vi.fn()

    render(
      <KeyTable
        keys={[mockKey, mockKeyTwo]}
        {...tableProps}
        onSelectionChange={onSelectionChange}
      />
    )

    await user.click(screen.getByRole('checkbox', { name: 'Select key 126A1' }))

    expect(onSelectionChange).toHaveBeenCalledWith(new Set(['126A1::102::0']))
  })

  it('selects all visible keys from header checkbox', async () => {
    const user = userEvent.setup()
    const onSelectionChange = vi.fn()

    render(
      <KeyTable
        keys={[mockKey, mockKeyTwo]}
        {...tableProps}
        onSelectionChange={onSelectionChange}
      />
    )

    await user.click(screen.getByRole('checkbox', { name: 'Select all visible keys' }))

    expect(onSelectionChange).toHaveBeenCalledWith(
      new Set(['126A1::102::0', '126A2::104::1'])
    )
  })

  it('shows empty state when no keys match', () => {
    render(<KeyTable keys={[]} {...tableProps} />)
    expect(screen.getByText('No keys match your search.')).toBeInTheDocument()
  })
})
