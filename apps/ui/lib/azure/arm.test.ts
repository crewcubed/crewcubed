import { afterEach, describe, expect, it, vi } from 'vitest'

import { LINEAR_BUDGET_MS } from '@/test/time-budget'
import { listAiServicesAccounts } from './arm'

const accountWith = (endpoint: string) => ({ id: '/subscriptions/s1/resourceGroups/rg-ai/providers/Microsoft.CognitiveServices/accounts/acme', name: 'acme', kind: 'AIServices', location: 'swedencentral', properties: { provisioningState: 'Succeeded', endpoints: { 'AI Foundry API': endpoint } } })

function armAnswers(endpoint: string) {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ value: [accountWith(endpoint), { ...accountWith(endpoint), kind: 'OpenAI' }] })))
}

afterEach(() => vi.unstubAllGlobals())

describe('listAiServicesAccounts', () => {
    it('lists the Foundry resources with their address, without its last slash', async () => {
        armAnswers('https://acme.services.ai.azure.com/')
        expect(await listAiServicesAccounts('token', 's1')).toEqual([{ name: 'acme', resourceGroup: 'rg-ai', region: 'swedencentral', endpoint: 'https://acme.services.ai.azure.com', provisioningState: 'Succeeded' }])
    })

    it('reads an address with a long run of slashes in one pass', async () => {
        armAnswers(`https://acme.services.ai.azure.com/a${'/'.repeat(100_000)}b`)
        const started = performance.now()
        await listAiServicesAccounts('token', 's1')
        expect(performance.now() - started).toBeLessThan(LINEAR_BUDGET_MS)
    })
})
