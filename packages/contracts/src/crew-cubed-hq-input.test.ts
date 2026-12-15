import { describe, expect, it } from 'vitest'

import { agentStatusSchema } from './board.js'
import { COWORKER_DOCK_MOODS } from './desktop-shell.js'
import { HQ_CHIEF_OF_STAFF_ID, hqChief, hqChiefDept, hqChiefOfStaffStatusOf, hqStatusOf, type HqMember } from './crew-cubed-hq-input.js'

const member = (id: string, name: string, deptId: string | null, order: number): HqMember => ({ id, name, deptId, status: 'idle', order, picture: null, look: null })

describe('hqStatusOf', () => {
    it('maps every agent-list status', () => {
        const expected: Record<string, string> = { idle: 'idle', working: 'working', error: 'error', waiting_human: 'waiting', offline: 'offline' }
        for (const status of agentStatusSchema.options) expect(hqStatusOf(status, null, false)).toBe(expected[status])
    })

    it('maps every live mood, which wins over the list', () => {
        const expected: Record<string, string> = { idle: 'idle', working: 'working', error: 'error', waiting: 'waiting', asleep: 'offline' }
        for (const mood of COWORKER_DOCK_MOODS) expect(hqStatusOf('error', mood, false)).toBe(expected[mood])
    })

    it('shows a switched-off Crew Member off whatever its mood', () => {
        expect(hqStatusOf('working', 'working', true)).toBe('offline')
    })

    it('treats an unknown word as idle', () => {
        expect(hqStatusOf('dancing', undefined, false)).toBe('idle')
        expect(hqStatusOf(null, null, false)).toBe('idle')
    })

    it('keeps the Chief of Staff working or idle', () => {
        expect(hqChiefOfStaffStatusOf('working')).toBe('working')
        for (const mood of ['waiting', 'error', 'asleep', null]) expect(hqChiefOfStaffStatusOf(mood)).toBe('idle')
    })
})

describe('hqChief', () => {
    const members = [member('a', 'Front Desk', 'd1', 0), member('c1', ' Chief ', 'd2', 1), member('c2', 'chief', 'd1', 2)]

    it('is the Chief of Staff where the workspace has one, even beside a Crew Member named Chief', () => {
        expect(hqChief({ members, chiefOfStaff: { status: 'working' } })).toEqual({ id: HQ_CHIEF_OF_STAFF_ID, isChiefOfStaff: true, status: 'working' })
    })

    it('is otherwise the first Crew Member named Chief', () => {
        expect(hqChief({ members, chiefOfStaff: null })).toEqual({ id: 'c1', isChiefOfStaff: false, status: 'idle' })
        expect(hqChief({ members: [...members].reverse(), chiefOfStaff: null })?.id).toBe('c1')
    })

    it('is nobody without either', () => {
        expect(hqChief({ members: [members[0]], chiefOfStaff: null })).toBeNull()
    })
})

describe('hqChiefDept', () => {
    const depts = [
        { id: 'sales', name: 'Sales', createdAt: '2026-01-01' },
        { id: 'hq-new', name: 'Crew HQ', createdAt: '2026-03-01' },
        { id: 'hq-old', name: ' crew hq ', createdAt: '2026-02-01' },
    ]

    it("is the Dept. Chief belongs to", () => {
        const members = [member('c', 'Chief', 'sales', 0)]
        expect(hqChiefDept({ members, depts }, hqChief({ members, chiefOfStaff: null }))).toBe('sales')
    })

    it('is the oldest "Crew HQ" Dept. for the Chief of Staff', () => {
        expect(hqChiefDept({ members: [], depts }, hqChief({ members: [], chiefOfStaff: { status: 'idle' } }))).toBe('hq-old')
    })

    it('is the "Crew HQ" Dept. for a Chief whose Dept. is missing', () => {
        const members = [member('c', 'Chief', 'gone', 0)]
        expect(hqChiefDept({ members, depts }, hqChief({ members, chiefOfStaff: null }))).toBe('hq-old')
    })

    it('is null with no Chief, and with no Dept. to give him', () => {
        expect(hqChiefDept({ members: [], depts }, null)).toBeNull()
        expect(hqChiefDept({ members: [], depts: [depts[0]] }, hqChief({ members: [], chiefOfStaff: { status: 'idle' } }))).toBeNull()
    })
})
