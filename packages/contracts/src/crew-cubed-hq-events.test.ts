import { describe, expect, it } from 'vitest'

import { HQ_HANDOFF_MAX_AGE_MS, HQ_HIRE_CONFIRM_MS, HqHandoffTracker, hqNewHires } from './crew-cubed-hq-events.js'

const NOW = Date.parse('2026-12-08T12:00:00Z')
const town = new Set(['ava', 'ben'])

function row(agentId: string, engineSessionId: string, origin: { id?: string | null; name?: string | null } = {}, createdAt = '2026-12-08T11:59:30Z') {
    return { agentId, pending: 0, latest: { id: null, agentId, engineSessionId, title: 'Job', status: 'idle', source: 'agent', updatedAt: createdAt, createdAt, originAgentId: origin.id ?? null, originAgentName: origin.name ?? null } }
}

describe('HqHandoffTracker', () => {
    it('only records on the first read, then reports a new conversation opened by another agent', () => {
        const tracker = new HqHandoffTracker()
        expect(tracker.next([row('ben', 's1', { id: 'ava', name: 'Ava' })], town, NOW)).toEqual([])
        const handoffs = tracker.next([row('ben', 's1', { id: 'ava' }), row('ben', 's2', { id: 'ava', name: 'Ava' })], town, NOW)
        expect(handoffs).toEqual([{ key: 'ben:s2', fromAgentId: 'ava', fromName: 'Ava', toAgentId: 'ben', at: '2026-12-08T11:59:30Z' }])
        expect(tracker.next([row('ben', 's2', { id: 'ava' })], town, NOW)).toEqual([])
    })

    it('drops a stale one and keeps an unknown caller as a courier', () => {
        const tracker = new HqHandoffTracker()
        tracker.first([])
        const old = new Date(NOW - HQ_HANDOFF_MAX_AGE_MS - 1000).toISOString()
        expect(tracker.next([row('ben', 'old', { id: 'ava' }, old)], town, NOW)).toEqual([])
        expect(tracker.next([row('ben', 's3', { id: 'gone', name: 'Gone' })], town, NOW)[0].fromAgentId).toBeNull()
        expect(tracker.next([row('ben', 's4')], town, NOW)).toEqual([])
    })
})

describe('hqNewHires', () => {
    it('takes the first read as the baseline and walks a new id in on the next read that still has it', () => {
        const base = hqNewHires(null, ['a', 'b'], 0)
        expect(base.walkIns).toEqual([])
        const seen = hqNewHires(base.state, ['a', 'b', 'c'], 1000)
        expect(seen.walkIns).toEqual([])
        expect(hqNewHires(seen.state, ['a', 'b', 'c'], 2000).walkIns).toEqual(['c'])
    })

    it('forgets a candidate not confirmed in three minutes or gone again', () => {
        const seen = hqNewHires(hqNewHires(null, ['a'], 0).state, ['a', 'c'], 1000)
        expect(hqNewHires(seen.state, ['a', 'c'], 1000 + HQ_HIRE_CONFIRM_MS + 1).walkIns).toEqual([])
        expect(hqNewHires(seen.state, ['a'], 2000).walkIns).toEqual([])
    })

    it('walks nobody in when more than three arrive in one read', () => {
        const seen = hqNewHires(hqNewHires(null, ['a'], 0).state, ['a', 'b', 'c', 'd', 'e'], 1000)
        expect(hqNewHires(seen.state, ['a', 'b', 'c', 'd', 'e'], 2000).walkIns).toEqual([])
    })
})
