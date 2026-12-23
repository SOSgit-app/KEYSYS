import { describe, expect, it } from 'vitest'
import {
  isUpdateActionable,
  normalizeReleaseNotes,
  updateBannerMessage
} from '../src/shared/updateUtils'

describe('updateUtils', () => {
  it('describes available, downloading, and ready updates', () => {
    expect(updateBannerMessage({ state: 'available', version: '1.1.0' })).toBe(
      'KEYSYS 1.1.0 is available.'
    )
    expect(updateBannerMessage({ state: 'downloading', version: '1.1.0', percent: 42.4 })).toBe(
      'Downloading KEYSYS 1.1.0… 42%'
    )
    expect(updateBannerMessage({ state: 'downloaded', version: '1.1.0' })).toContain('ready to install')
  })

  it('treats available and in-progress updates as actionable', () => {
    expect(isUpdateActionable({ state: 'available', version: '1.1.0' })).toBe(true)
    expect(isUpdateActionable({ state: 'downloading', percent: 10 })).toBe(true)
    expect(isUpdateActionable({ state: 'not-available', version: '1.0.0' })).toBe(false)
    expect(isUpdateActionable(null)).toBe(false)
  })

  it('normalizes GitHub release notes from strings or note objects', () => {
    expect(normalizeReleaseNotes('  Fixed checkout.  ')).toBe('Fixed checkout.')
    expect(normalizeReleaseNotes([{ note: 'Added receipts' }, { note: 'Issuer field' }])).toBe(
      'Added receipts\nIssuer field'
    )
    expect(normalizeReleaseNotes('')).toBeUndefined()
  })
})
