import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs } from '../test/time-budget'
import { remoteParentOf } from './remote-paths.js'

describe('remoteParentOf', () => {
    it('ignores the separators a folder path ends on', () => {
        expect(remoteParentOf('/Users/claire/Exports//')).toBe('/Users/claire')
        expect(remoteParentOf('C:\\Exports\\Clips\\\\')).toBe('C:\\Exports')
    })

    it('reads a path given by a coworker in one pass', () => {
        expect(elapsedMs(() => remoteParentOf('/'.repeat(100_000) + 'a'))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})
