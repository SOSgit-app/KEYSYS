import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CheckoutModal } from '../src/renderer/src/components/CheckoutModal'
import { ReturnModal } from '../src/renderer/src/components/ReturnModal'
import { HistoryPanel } from '../src/renderer/src/components/HistoryPanel'
import { EditKeyModal } from '../src/renderer/src/components/EditKeyModal'
import { IssuedFormsPanel } from '../src/renderer/src/components/IssuedFormsPanel'
import type { IssuedKeyForm, KeyRecord, Transaction } from '../src/shared/types'

const mockKey: KeyRecord = {
  id: '126A1::102::0',
  keyNumber: '126A1',
  roomNumber: '102',
  description: 'Classroom',
  availableQty: 2,
  totalQty: 2,
  issuedQty: 1
}

const issuance: IssuedKeyForm = {
  id: 'issue-1',
  keyId: mockKey.id,
  keyNumber: mockKey.keyNumber,
  roomNumber: mockKey.roomNumber,
  holderName: 'Smith, John A',
  holderRank: 'SSgt',
  holderUnit: '42 TRS',
  purpose: 'Duty',
  quantity: 1,
  checkedOutAt: '2026-06-05T10:00:00.000Z',
  notes: '',
  issuedBy: 'TSgt Rivera'
}

beforeEach(() => {
  window.keysys = {
    checkoutKey: vi.fn().mockResolvedValue({ issuanceId: 'issue-1' }),
    returnKey: vi.fn().mockResolvedValue({}),
    updateKey: vi.fn().mockResolvedValue({ ...mockKey, description: 'Updated room' }),
    saveHandReceipt: vi.fn().mockResolvedValue({ canceled: false, filePath: '/tmp/receipt.pdf' }),
    printHandReceipt: vi.fn().mockResolvedValue({ printed: true })
  } as unknown as Window['keysys']
})

describe('CheckoutModal', () => {
  it('requires issued by and submits optional receipt fields', async () => {
    const user = userEvent.setup()
    const onSuccess = vi.fn().mockResolvedValue(undefined)

    render(<CheckoutModal keyRecord={mockKey} onClose={vi.fn()} onSuccess={onSuccess} />)

    expect(screen.getByLabelText('Issued by *')).toBeRequired()

    await user.type(screen.getByLabelText('Rank *'), 'SSgt')
    await user.type(screen.getByLabelText('Name *'), 'Smith, John A')
    await user.type(screen.getByLabelText('Unit / Organization *'), '42 TRS')
    await user.type(screen.getByLabelText('Purpose of Issue *'), 'Duty')
    await user.type(screen.getByLabelText('Issued by *'), 'TSgt Rivera')
    await user.type(screen.getByLabelText('Duty Phone'), '555-0100')
    await user.type(screen.getByLabelText('Orgn Acct No.'), 'AC-9')
    await user.type(screen.getByLabelText('Return Date'), '2026-06-12')
    await user.click(screen.getByRole('button', { name: 'Issue Key' }))

    expect(window.keysys.checkoutKey).toHaveBeenCalledWith(
      expect.objectContaining({
        issuedBy: 'TSgt Rivera',
        dutyPhone: '555-0100',
        orgAccountNumber: 'AC-9',
        returnDate: '2026-06-12'
      })
    )
    expect(onSuccess).toHaveBeenCalledWith(
      'Key 126A1 checked out to SSgt Smith, John A.',
      'issue-1'
    )
  })
})

describe('ReturnModal', () => {
  it('shows the original issuer as read-only', () => {
    render(
      <ReturnModal
        keyRecord={mockKey}
        issuances={[issuance]}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    )

    expect(screen.getByText('Issued by')).toBeInTheDocument()
    expect(screen.getByText('TSgt Rivera')).toBeInTheDocument()
  })

  it('shows an em dash when an older issuance has no issuer', () => {
    render(
      <ReturnModal
        keyRecord={mockKey}
        issuances={[{ ...issuance, issuedBy: undefined }]}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    )

    expect(screen.getByText('—')).toBeInTheDocument()
  })
})

describe('HistoryPanel', () => {
  it('shows issued by and an em dash for older records', () => {
    const transactions: Transaction[] = [
      {
        id: 'tx-1',
        keyId: mockKey.id,
        keyNumber: mockKey.keyNumber,
        roomNumber: mockKey.roomNumber,
        type: 'checkout',
        holderName: 'Smith, John A',
        holderRank: 'SSgt',
        holderUnit: '42 TRS',
        purpose: 'Duty',
        quantity: 1,
        timestamp: '2026-06-05T10:00:00.000Z',
        notes: '',
        issuedBy: 'TSgt Rivera'
      },
      {
        id: 'tx-2',
        keyId: mockKey.id,
        keyNumber: mockKey.keyNumber,
        roomNumber: mockKey.roomNumber,
        type: 'return',
        holderName: 'Smith, John A',
        holderRank: 'SSgt',
        holderUnit: '',
        purpose: '',
        quantity: 1,
        timestamp: '2026-06-06T10:00:00.000Z',
        notes: ''
      }
    ]

    render(
      <HistoryPanel
        transactions={transactions}
        selectedIds={new Set()}
        onSelectionChange={vi.fn()}
      />
    )

    expect(screen.getByText('Issued by')).toBeInTheDocument()
    expect(screen.getByText('TSgt Rivera')).toBeInTheDocument()
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })
})

describe('EditKeyModal', () => {
  it('saves a trimmed description', async () => {
    const user = userEvent.setup()
    const onSuccess = vi.fn().mockResolvedValue(undefined)

    render(<EditKeyModal keyRecord={mockKey} onClose={vi.fn()} onSuccess={onSuccess} />)

    const input = screen.getByLabelText('Description')
    await user.clear(input)
    await user.type(input, '  Updated room  ')
    await user.click(screen.getByRole('button', { name: 'Save Description' }))

    expect(window.keysys.updateKey).toHaveBeenCalledWith({
      keyId: mockKey.id,
      description: 'Updated room'
    })
    expect(onSuccess).toHaveBeenCalled()
  })
})

describe('IssuedFormsPanel', () => {
  it('shows issued by and reprint actions', async () => {
    const user = userEvent.setup()
    const onStatus = vi.fn()

    render(
      <IssuedFormsPanel
        keyRecord={mockKey}
        issuances={[issuance]}
        onStatus={onStatus}
        onError={vi.fn()}
      />
    )

    expect(screen.getByText('TSgt Rivera')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save Receipt PDF' }))
    expect(window.keysys.saveHandReceipt).toHaveBeenCalledWith({ issuanceId: 'issue-1' })
    expect(onStatus).toHaveBeenCalled()
  })
})
