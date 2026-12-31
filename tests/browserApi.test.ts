import { readFileSync } from 'fs'
import { resolve } from 'path'
import { describe, expect, it } from 'vitest'
import { createMemoryStore } from '../src/shared/memoryStore'
import { createBrowserKeysysApi } from '../src/renderer/src/web/browserApi'

const seed = JSON.parse(readFileSync(resolve(__dirname, '../key_inventory.json'), 'utf-8')) as unknown

describe('browser KEYSYS API', () => {
  it('loads inventory and records a checkout in the browser store', async () => {
    const api = createBrowserKeysysApi(createMemoryStore(seed), '1.0.0')
    const inventory = await api.getInventory()
    const key = inventory.keys.find((record) => record.availableQty > 0)
    expect(key).toBeTruthy()
    if (!key) return

    await api.checkoutKey({
      keyId: key.id,
      holderName: 'Tester, Web A',
      holderRank: 'SSgt',
      holderUnit: '42 TRS',
      purpose: 'Pages verification',
      quantity: 1,
      issuedBy: 'TSgt Rivera'
    })

    const updated = await api.getInventory()
    const checkedOut = updated.keys.find((record) => record.id === key.id)
    expect(checkedOut?.issuedQty).toBe(key.issuedQty + 1)
    expect(await api.getIssuedForms()).toHaveLength(1)
  })

  it('reports desktop-only updates as unavailable', async () => {
    const api = createBrowserKeysysApi(createMemoryStore(seed), '1.0.0')
    await expect(api.getUpdateStatus()).resolves.toMatchObject({ state: 'unavailable' })
    await expect(api.getAppVersion()).resolves.toEqual({ version: '1.0.0', packaged: false })
    await expect(api.getProfileInfo()).resolves.toMatchObject({
      profilePath: 'This browser (IndexedDB)'
    })
  })
})
