import { readFileSync } from 'fs'
import { resolve } from 'path'
import { describe, expect, it } from 'vitest'
import { createMemoryStore } from '../src/shared/memoryStore'
import { createKeysysOperations } from '../src/shared/keysysService'

const seed = JSON.parse(readFileSync(resolve(__dirname, '../key_inventory.json'), 'utf-8')) as unknown

function createOps() {
  return createKeysysOperations(createMemoryStore(seed))
}

describe('keysys operations', () => {
  it('seeds inventory from key_inventory.json', async () => {
    const ops = createOps()
    const inventory = await ops.getInventory()
    expect(inventory.keys.length).toBeGreaterThan(100)
    expect(inventory.keys[0]?.id).toBeTruthy()
  })

  it('checks a key out and back in', async () => {
    const ops = createOps()
    const inventory = await ops.getInventory()
    const key = inventory.keys.find((record) => record.availableQty > 0)
    expect(key).toBeTruthy()
    if (!key) return

    const checkout = await ops.checkoutKey({
      keyId: key.id,
      holderName: 'Tester, Web A',
      holderRank: 'SSgt',
      holderUnit: '42 TRS',
      purpose: 'Pages verification',
      quantity: 1,
      issuedBy: 'TSgt Rivera'
    })

    const afterCheckout = await ops.getInventory()
    const checkedOut = afterCheckout.keys.find((record) => record.id === key.id)
    expect(checkedOut?.availableQty).toBe(key.availableQty - 1)
    expect(checkedOut?.issuedQty).toBe(key.issuedQty + 1)
    expect(await ops.getIssuedForms()).toHaveLength(1)

    await ops.returnKey({
      keyId: key.id,
      issuanceId: checkout.issuanceId!,
      holderName: 'Tester, Web A',
      holderRank: 'SSgt',
      quantity: 1
    })

    const afterReturn = await ops.getInventory()
    const returned = afterReturn.keys.find((record) => record.id === key.id)
    expect(returned?.availableQty).toBe(key.availableQty)
    expect(returned?.issuedQty).toBe(key.issuedQty)
    expect(await ops.getIssuedForms()).toHaveLength(0)
    expect(await ops.getTransactions()).toHaveLength(2)
  })
})
