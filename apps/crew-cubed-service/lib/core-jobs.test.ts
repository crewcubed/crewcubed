import type { OrganizationTemplate } from '@rerun/contracts'
import { describe, expect, it, vi } from 'vitest'

import { lacksJobs, withJobs } from './core-jobs.js'

const template = (name: string, roles: Record<string, string>, sourceWorkspaceId: number | null = 99): OrganizationTemplate => ({ id: 't', name, description: '', coworkers: Object.entries(roles).map(([member, role]) => ({ name: member, role })), sourceWorkspaceId, reach: { kind: 'all' }, installCount: 0, capturedAt: 'x' })
const studio = vi.fn(async (operation: string, input?: { params?: Record<string, unknown> }) => {
    if (input?.params?.workspaceId !== 99) throw new Error('wrong workspace')
    if (operation === 'listBoxes') return { boxes: [{ id: 'b', name: 'Barbershops' }, { id: 'c', name: 'Core Crew' }] }
    return {
        agents: [
            { name: 'Grace', description: 'Sorts the questions\n about prices.', space_id: 'b' },
            { name: 'Grace', description: 'Something else.', space_id: 'c' },
            { name: 'Leo', description: 'Keeps track of bills.', space_id: 'c' },
            { name: 'Stella', description: null, space_id: 'b' },
        ],
    }
})

describe('the real jobs of a Core Crew', () => {
    it('come from the Dept. of its own line, on one line, and none is made up', async () => {
        expect((await withJobs(studio, template('Core Crew · Barbershops', { Grace: '', Stella: '', Nobody: '' }))).coworkers).toEqual([
            { name: 'Grace', role: 'Sorts the questions about prices.' },
            { name: 'Stella', role: '' },
            { name: 'Nobody', role: '' },
        ])
        expect((await withJobs(studio, template('Core Crew', { Leo: '' }))).coworkers).toEqual([{ name: 'Leo', role: 'Keeps track of bills.' }])
    })

    it('reads nothing when the roles are there or the source is gone, and fails out loud', async () => {
        studio.mockClear()
        for (const known of [template('Core Crew', { Leo: 'Bookkeeper' }), template('Core Crew', { Leo: '' }, null)]) {
            expect(lacksJobs(known)).toBe(false)
            expect(await withJobs(studio, known)).toEqual(known)
        }
        expect(studio).not.toHaveBeenCalled()
        await expect(withJobs(studio, template('Core Crew', { Leo: '' }, 5))).rejects.toThrow()
    })
})
