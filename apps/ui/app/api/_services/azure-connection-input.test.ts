import { describe, expect, it } from 'vitest'

import { azureProbeRefusal } from '@/app/api/_services/azure-connection-input'
import { EngineRequestError } from '@/lib/engine/client/errors'
import { LINEAR_BUDGET_MS, elapsedMs } from '@/test/time-budget'
import { AZURE_RESOURCE_TAKEN } from '@rerun/contracts'

const refused = (error: string) => new EngineRequestError('refused', 400, { method: 'POST', path: '/connections', body: { error } })
const takenName = (rest: string) => (azureProbeRefusal(refused(`${AZURE_RESOURCE_TAKEN}${rest}`))?.params as { name?: string } | undefined)?.name

describe('azureProbeRefusal on a resource already connected', () => {
    it('names the connection between the parentheses that end the line', () => {
        expect(takenName(' (Azure (prod))')).toBe('Azure (prod)')
        expect(takenName(' (prod)')).toBe('prod')
        expect(takenName(' (a)\n(b)')).toBe('b')
    })

    it('names nothing when no parenthesis closes the text', () => {
        expect(takenName('')).toBe('')
        expect(takenName(' (prod) later')).toBe('')
        expect(takenName(' ()')).toBe('')
        expect(takenName(' (a\nb)')).toBe('')
    })

    it('reads a long run of opening parentheses in one pass', () => {
        expect(elapsedMs(() => takenName(` ${'('.repeat(100_000)}x`))).toBeLessThan(LINEAR_BUDGET_MS)
        expect(elapsedMs(() => takenName(` ${'(a'.repeat(50_000)}\n)`))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})
