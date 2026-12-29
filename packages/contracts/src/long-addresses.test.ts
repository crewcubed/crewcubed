import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedWarmMs } from '../test/time-budget'
import { azureFoundryHost } from './azure.js'
import { trimBaseUrl } from './base-url.js'
import { parseOpencodeCatalog } from './opencode.js'

const SLASHES = '/'.repeat(100_000)

const catalogOf = (baseUrl: string) => ({
    data: [
        {
            id: 'kimi-k3',
            name: 'Kimi K3',
            type: 'chat',
            capabilities: { tools: { supported: true } },
            limit: { context: 200_000, output: 32_000 },
            cost: { text: { input: { price: 1 }, output: { price: 2 } } },
            api: { 'chat-completions': { base_url: baseUrl } },
        },
    ],
})

describe('an address with a long run of slashes', () => {
    it('drops only the slashes it ends on', () => {
        expect(trimBaseUrl(' https://llm.example/v1// ')).toBe('https://llm.example/v1')
        expect(azureFoundryHost('https://gateway.example/openai//')).toBe('https://gateway.example/openai')
        expect(parseOpencodeCatalog(catalogOf('https://opencode.ai/zen/go/v1/'), 'go')[0]?.baseUrl).toBe('https://opencode.ai/zen/go/v1')
    })

    const cases: [string, () => unknown, () => unknown][] = [
        ['trimBaseUrl', () => trimBaseUrl(`https://llm.example/a${SLASHES}b`), () => trimBaseUrl('https://llm.example/v1/')],
        ['azureFoundryHost', () => azureFoundryHost(`https://gateway.example/a${SLASHES}b`), () => azureFoundryHost('https://gateway.example/openai/')],
        ['parseOpencodeCatalog', () => parseOpencodeCatalog(catalogOf(`https://opencode.ai/zen${SLASHES}v1`), 'go'), () => parseOpencodeCatalog(catalogOf('https://opencode.ai/zen/v1/'), 'go')],
    ]
    for (const [name, run, warm] of cases) {
        it(`${name} reads it in one pass`, () => {
            expect(elapsedWarmMs(run, warm)).toBeLessThan(LINEAR_BUDGET_MS)
        })
    }
})
