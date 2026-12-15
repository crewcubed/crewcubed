import { describe, expect, it } from 'vitest'

import type { HqStatus } from './crew-cubed-hq-input.js'
import { hqFilterList, hqNeedsYou } from './crew-cubed-hq-list.js'

const entry = (id: string, status: HqStatus, createdOrder: number, boxLabel = 'Sales') => ({ id, name: `Agent ${id}`, status, boxLabel, createdOrder })

describe('hqNeedsYou', () => {
    it('puts Crew Members that need you first, then errors, each oldest first', () => {
        const agents = [entry('e1', 'error', 0), entry('w2', 'waiting', 2), entry('w1', 'waiting', 1), entry('i', 'idle', 3)]
        expect(hqNeedsYou(agents).map((a) => a.id)).toEqual(['w1', 'w2', 'e1'])
    })
})

describe('hqFilterList', () => {
    const sales = [entry('a', 'waiting', 0), entry('b', 'idle', 1)]
    const ops = [entry('c', 'idle', 2, 'Ops')]
    const sections = [
        { kind: 'dept' as const, agents: sales },
        { kind: 'dept' as const, agents: ops },
        { kind: 'dept' as const, agents: [] },
    ]
    const all = [...sales, ...ops]

    it('keeps every Dept., empty ones included, with no search', () => {
        const { shown, urgent } = hqFilterList(sections, all, '  ')
        expect(shown).toHaveLength(3)
        expect(urgent.map((a) => a.id)).toEqual(['a'])
    })

    it('matches the name or the Dept. word, and drops empty groups while searching', () => {
        expect(hqFilterList(sections, all, 'ops').shown.map((s) => s.agents.map((a) => a.id))).toEqual([['c']])
        const byName = hqFilterList(sections, all, 'agent b')
        expect(byName.shown.map((s) => s.agents.map((a) => a.id))).toEqual([['b']])
        expect(byName.urgent).toEqual([])
    })
})
