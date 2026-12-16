// Run by hand against a real hub, read-only: HUB_LIVE_CHECK=https://app.crewcubed.com npx vitest run lib/hub-actions.live.test.ts
// It finds every action of HUB_ACTIONS in the hub's public scripts and calls none.
import { describe, expect, it } from 'vitest'

import { discoverActionId, HUB_ACTIONS } from './hub-actions.js'

const origin = process.env.HUB_LIVE_CHECK

describe.skipIf(!origin)('the live hub', () => {
    it.each(Object.values(HUB_ACTIONS))('still references $name in its scripts', async ({ name }) => {
        expect(await discoverActionId(origin as string, name)).toMatch(/^[0-9a-f]{40,}$/)
    }, 60_000)
})
