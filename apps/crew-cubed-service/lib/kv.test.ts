import { describe, expect, it } from 'vitest'

import { forStripeMode, type KvCommand } from './kv.js'

function recorder() {
    const seen: (string | number)[][] = []
    const kv: KvCommand = async command => {
        seen.push(command)
        return null
    }
    return { kv, seen }
}

describe('forStripeMode', () => {
    it('keeps test-mode keys as they are', async () => {
        const { kv, seen } = recorder()
        await forStripeMode(kv, false)(['GET', 'upgrades:v1:26672'])
        expect(seen).toEqual([['GET', 'upgrades:v1:26672']])
    })

    it('moves a live key to its own names, with every other argument kept', async () => {
        const { kv, seen } = recorder()
        const live = forStripeMode(kv, true)
        await live(['GET', 'upgrades:v1:26672'])
        await live(['SET', 'upgrades:v1:lock:26672', '1', 'NX', 'EX', 60])
        await live(['DEL', 'upgrades:v1:credits-owed:26672'])
        expect(seen).toEqual([
            ['GET', 'upgrades:live:v1:26672'],
            ['SET', 'upgrades:live:v1:lock:26672', '1', 'NX', 'EX', 60],
            ['DEL', 'upgrades:live:v1:credits-owed:26672'],
        ])
    })

    it('leaves pay links and other stores alone', async () => {
        const { kv, seen } = recorder()
        const live = forStripeMode(kv, true)
        await live(['GET', 'upgrades:v1:pay:abc'])
        await live(['GET', 'pins:v1:1:2'])
        expect(seen).toEqual([['GET', 'upgrades:v1:pay:abc'], ['GET', 'pins:v1:1:2']])
    })
})
