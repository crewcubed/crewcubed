import { describe, expect, it } from 'vitest'

import { HQ_HANDOFF_MAX_AGE_MS, HqHandoffTracker } from './crew-cubed-hq-events.js'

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
