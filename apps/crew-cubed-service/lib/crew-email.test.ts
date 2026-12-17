import { describe, expect, it } from 'vitest'

import { EMAIL_PAGE_SLUG, mergeLines, readLines, refreshEmailPage, renderPage } from './crew-email'
import type { OrgCall } from './hub'
import type { KvCommand } from './kv'

const kvStore = (): KvCommand => {
    const data = new Map<string, string>()
    return (async ([name, key, value, ...rest]) => {
        if (name === 'SET' && rest.includes('NX') && data.has(String(key))) return null
        data.set(String(key), String(value))
        return 'OK'
    }) as KvCommand
}

const crew = [
    { id: 'a1', name: 'Chief' },
    { id: 'a2', name: 'Nora' },
]

function hubWith(addresses: Record<string, string>, page: { content: string; hash: string } | null) {
    const writes: Record<string, unknown>[] = []
    const org = (async (operation: string, input?: { params?: { tool?: string }; body?: Record<string, unknown> }) => {
        if (operation === 'listCoworkers') return { agents: crew }
        if (input?.params?.tool === 'get_brain_page') {
            if (!page) throw new Error('No page')
            return page
        }
        if (input?.params?.tool === 'write_brain_page') {
            writes.push(input.body ?? {})
            return {}
        }
        throw new Error(`unexpected ${operation}`)
    }) as unknown as OrgCall
    const send = (async (url: URL) => {
        const id = url.pathname.split('/')[4]
        return addresses[id] ? Response.json({ address: addresses[id] }) : new Response('{}', { status: 403 })
    }) as unknown as typeof fetch
    return { org, writes, hub: { origin: 'https://hub.test', token: 't', send } }
}

describe('the email address page', () => {
    it('reads back the lines it writes', () => {
        const lines = [{ id: 'a2', name: 'Nora', address: 'nora.k7f2@email.crewcubed.com' }, { id: 'a1', name: 'Chief', address: 'chief.tgdd@email.crewcubed.com' }]
        expect(readLines(renderPage(lines))).toEqual([lines[1], lines[0]])
    })

    it("keeps lines a member's partial view did not read, and lets an admin's view replace them", () => {
        const old = [{ id: 'x', name: 'Gone', address: 'gone@e.com' }, { id: 'a2', name: 'Nora', address: 'old@e.com' }]
        const read = [{ id: 'a2', name: 'Nora', address: 'nora@e.com' }]
        expect(mergeLines(old, read, false)).toEqual([old[0], read[0]])
        expect(mergeLines(old, read, true)).toEqual(read)
    })

    it('creates the page from an admin open, once an hour', async () => {
        const { org, writes, hub } = hubWith({ a1: 'chief.tgdd@email.crewcubed.com', a2: 'nora.k7f2@email.crewcubed.com' }, null)
        const kv = kvStore()
        const caller = { workspaceId: 7, userId: 'u', admin: true }
        expect(await refreshEmailPage(org, kv, caller, hub)).toBe('written')
        expect(writes[0]).toMatchObject({ slug: EMAIL_PAGE_SLUG, baseHash: null })
        expect(writes[0].content).toContain('- **Nora**: nora.k7f2@email.crewcubed.com <!-- a2 -->')
        expect(await refreshEmailPage(org, kv, caller, hub)).toBe('recent')
    })

    it('leaves an unchanged page alone and adds only what a member could read', async () => {
        const content = renderPage([{ id: 'a1', name: 'Chief', address: 'chief.tgdd@email.crewcubed.com' }])
        const same = hubWith({ a1: 'chief.tgdd@email.crewcubed.com' }, { content, hash: 'h' })
        expect(await refreshEmailPage(same.org, kvStore(), { workspaceId: 7, userId: 'u', admin: false }, same.hub)).toBe('unchanged')
        const more = hubWith({ a2: 'nora.k7f2@email.crewcubed.com' }, { content, hash: 'h' })
        expect(await refreshEmailPage(more.org, kvStore(), { workspaceId: 7, userId: 'u', admin: false }, more.hub)).toBe('written')
        expect(readLines(String(more.writes[0].content)).map(line => line.id)).toEqual(['a1', 'a2'])
        expect(more.writes[0].baseHash).toBe('h')
    })
})
