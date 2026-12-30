import { personsTimeZone } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'

import { giveCheckInZone } from './check-in-zone.js'
import type { OrgCall } from './hub.js'

const LA = 'America/Los_Angeles'
const CHECK_IN = { slug: 'daily-check-in', name: 'Daily check-in', cron: '0 9 * * 1-5', timezone: null as string | null }

function world({ schedules = [CHECK_IN] as unknown[], chief = true, fail = false, own = null as string | null, members = [{ userId: 'u1', role: 'admin' }], hubDown = false } = {}) {
    const store = new Map<string, string>()
    const writes: unknown[] = []
    const reads: string[] = []
    const kv = async (command: (string | number)[]) => {
        const [name, key, value, ...options] = command.map(String)
        if (name === 'GET') return store.get(key as string) ?? null
        if (options.includes('NX') && store.has(key as string)) return null
        store.set(key as string, value as string)
        return 'OK'
    }
    const org = (async (operation, input) => {
        reads.push(operation)
        if (operation === 'listWorkspaceMembers') return { members }
        if (operation === 'listCoworkers') return { agents: [{ id: 'c2', name: 'Ann' }, ...(chief ? [{ id: 'c1', name: 'Chief' }] : [])] }
        if (input?.params?.tool === 'list_schedules') return { schedules }
        if (fail) throw new Error('down')
        writes.push([input?.params, input?.body])
    }) as OrgCall
    const asked: string[] = []
    const send = (async (input: URL | RequestInfo) => {
        asked.push(String(input))
        return hubDown ? Response.json({}, { status: 500 }) : Response.json({ detail: { config: { timezone: own } } })
    }) as typeof fetch
    const give = (sent: string | null, admin = true) => giveCheckInZone(org, kv, { workspaceId: 7, userId: 'u1', admin }, { origin: 'https://hub.test', token: 't', send }, sent)
    return { give, store, writes, reads, asked }
}

describe("the time zone of Chief's check-in", () => {
    it('gives a check-in with none the zone of the admin, and nothing else of it', async () => {
        const w = world()
        expect(await w.give(LA)).toBe('set')
        expect(w.writes).toEqual([[{ workspaceId: 7, tool: 'upsert_schedule' }, { agentId: 'c1', slug: 'daily-check-in', timezone: LA }]])
        const looked = w.reads.length
        expect(await w.give('Europe/Paris')).toBe('notNow')
        expect(w.reads).toHaveLength(looked)
        expect(w.writes).toHaveLength(1)
    })

    it("prefers the time zone set in the workspace's settings to the device's", async () => {
        const w = world({ own: 'America/New_York' })
        expect(await w.give('Europe/Paris')).toBe('set')
        expect(w.writes[0]).toEqual([expect.anything(), { agentId: 'c1', slug: 'daily-check-in', timezone: 'America/New_York' }])
        expect(w.asked).toEqual(['https://hub.test/api/v1/agents/c1'])
    })

    it('guesses nothing when the settings cannot be read', async () => {
        const w = world({ hubDown: true })
        await expect(w.give(LA)).rejects.toThrow('500')
        expect(w.writes).toEqual([])
    })

    it.each([[[]], [[{ userId: 'u1', role: 'member' }]], [[{ userId: 'u2', role: 'admin' }]]])("leaves it to the workspace's own admins, and keeps their look for them: %j", async members => {
        const w = world({ members })
        expect(await w.give(LA)).toBe('notTheirs')
        expect(w.writes).toEqual([])
        expect(w.store.size).toBe(0)
    })

    it('does nothing for a member', async () => {
        const w = world()
        expect(await w.give(LA, false)).toBe('noZone')
        expect(w.reads).toEqual([])
    })

    it('never touches one that has a zone, UTC included', async () => {
        for (const timezone of ['Europe/Paris', 'UTC']) {
            const w = world({ schedules: [{ ...CHECK_IN, timezone }] })
            expect(await w.give(LA)).toBe('hasOne')
            expect(w.writes).toEqual([])
        }
    })

    it.each([
        ['no Chief', { chief: false }],
        ['no schedule', { schedules: [] }],
        ['only another schedule', { schedules: [{ ...CHECK_IN, slug: 'x', name: 'Morning Brief' }] }],
        ['a check-in that runs once', { schedules: [{ ...CHECK_IN, cron: null }] }],
    ])('leaves a workspace with %s alone, and looks again later', async (_, given) => {
        const w = world(given)
        expect(await w.give(LA)).toBe('noCheckIn')
        expect(w.writes).toEqual([])
        expect([...w.store.values()]).toEqual(['looking'])
    })

    it('looks again later after a failure', async () => {
        const w = world({ fail: true })
        await expect(w.give(LA)).rejects.toThrow('down')
        expect([...w.store.values()]).toEqual(['looking'])
    })

    it.each([null, '', 'UTC', 'Etc/GMT+8', 'GMT', '+08:00', 'Mars/Olympus', 'x'.repeat(200)])('asks nothing for %s', async sent => {
        const w = world()
        expect(personsTimeZone(sent)).toBeNull()
        expect(await w.give(sent)).toBe('noZone')
        expect(w.reads).toEqual([])
        expect(w.store.size).toBe(0)
    })
})
