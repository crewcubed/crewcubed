import { personsTimeZone } from '@rerun/contracts'
import { beforeEach, describe, expect, it } from 'vitest'

import { changeTimeZone, giveCrewZone, readTimeZone } from './crew-zone.js'
import { forgetHubActionIds } from './hub-actions.js'
import type { OrgCall } from './hub.js'

const LA = 'America/Los_Angeles'
const SAVE_ID = 'c'.repeat(42)
const CHECK_IN = { slug: 'daily-check-in', name: 'Daily check-in', cron: '0 9 * * 1-5', timezone: null as string | null }

function world({ schedules = [CHECK_IN] as unknown[], chief = true, fail = false, own = null as string | null, members = [{ userId: 'u1', role: 'admin' }], hubDown = false, saves = true } = {}) {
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
    const saved: unknown[] = []
    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const { pathname } = new URL(String(input))
        if (init?.method === 'POST') {
            const form = init.body as FormData
            saved.push({ args: form.get('0'), name: form.get('_1_name'), timezone: form.get('_1_timezone'), workspace: new Headers(init.headers).get('x-workspace-id') })
            return new Response(`0:{"a":"$@1"}\n1:${JSON.stringify(saves ? { ok: true } : { ok: false, error: 'no' })}\n`, { headers: { 'content-type': 'text/x-component' } })
        }
        if (pathname === '/') return new Response('<script src="/_next/static/x.js"></script>')
        if (pathname.endsWith('.js')) return new Response(`(0,p.createServerReference)("${SAVE_ID}",p.callServer,void 0,p.findSourceMapURL,"updateWorkspaceAction")`)
        asked.push(String(input))
        if (hubDown) return Response.json({}, { status: 500 })
        return Response.json(pathname === '/api/v1/me' ? { workspace: { name: 'The Shop' } } : { detail: { config: { timezone: own } } })
    }) as typeof fetch
    const hub = { origin: 'https://hub.test', token: 't', send }
    const caller = (admin: boolean) => ({ workspaceId: 7, userId: 'u1', admin })
    const give = (sent: string | null, admin = true) => giveCrewZone(org, kv, caller(admin), hub, sent)
    return { give, store, writes, reads, asked, saved, read: () => readTimeZone(org, caller(true), hub), change: (body: unknown, admin = true) => changeTimeZone(caller(admin), hub, body) }
}

beforeEach(forgetHubActionIds)

describe("the crew's time zone", () => {
    it("becomes the admin's device's when the workspace has none, under the name it has", async () => {
        const w = world()
        expect(await w.give(LA)).toBe('set')
        expect(w.saved).toEqual([{ args: '["$K1"]', name: 'The Shop', timezone: LA, workspace: '7' }])
        expect([...w.store.values()]).toEqual(['done'])
    })

    it.each(['Europe/Paris', 'UTC'])('is left alone once set, to %s', async own => {
        const w = world({ own })
        await w.give(LA)
        expect(w.saved).toEqual([])
    })

    it('is asked for again later when the hub did not save it', async () => {
        const w = world({ saves: false })
        await expect(w.give(LA)).rejects.toThrow()
        expect(w.writes).toEqual([])
        expect([...w.store.values()]).toEqual(['looking'])
    })
})

describe('Time Zone on the phone', () => {
    it('shows an admin the one in use and those to pick from, by their names of today', async () => {
        const { timeZone, zones } = await world({ own: LA }).read()
        expect(timeZone).toBe(LA)
        expect(zones).toEqual(expect.arrayContaining(['UTC', 'Asia/Kolkata', 'Europe/Kyiv', LA]))
        expect(zones).not.toContain('Asia/Calcutta')
        expect(new Set(zones).size).toBe(zones.length)
    })

    it('saves the one picked, for an admin only, and never one that does not exist', async () => {
        const w = world({ own: LA })
        expect(await w.change({ timeZone: 'Asia/Tokyo' })).toEqual({ timeZone: 'Asia/Tokyo' })
        expect(w.saved).toHaveLength(1)
        await expect(w.change({ timeZone: 'Mars/Olympus' })).rejects.toThrow()
        await expect(w.change({ timeZone: LA }, false)).rejects.toThrow()
        expect(w.saved).toHaveLength(1)
    })
})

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
            const w = world({ own: LA, schedules: [{ ...CHECK_IN, timezone }] })
            expect(await w.give(LA)).toBe('hasOne')
            expect(w.writes).toEqual([])
        }
    })

    it.each([
        ['no schedule', { schedules: [] }],
        ['only another schedule', { schedules: [{ ...CHECK_IN, slug: 'x', name: 'Morning Brief' }] }],
        ['a check-in that runs once', { schedules: [{ ...CHECK_IN, cron: null }] }],
    ])('leaves a workspace with %s alone, and looks again later', async (_, given) => {
        const w = world({ own: LA, ...given })
        expect(await w.give(LA)).toBe('hasOne')
        expect(w.writes).toEqual([])
        expect([...w.store.values()]).toEqual(['looking'])
    })

    it('waits for Chief', async () => {
        const w = world({ chief: false })
        expect(await w.give(LA)).toBe('noChief')
        expect(w.saved).toEqual([])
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
