import { beforeEach, describe, expect, it } from 'vitest'

import { forgetHubActionIds } from './hub-actions.js'
import { handle } from './router.js'

const HUB = 'https://hub.test'
const ENV = { HUB_ORIGIN: HUB, ORG_KEY_APP: 'rko_test' }
const SHARE_ACTION_ID = 'e'.repeat(42)
const SCOTT = '7f3c2a10-1b2c-4d5e-8f90-a1b2c3d4e5f6'

function fakeHub(answer: unknown) {
    const posts: { body: unknown; auth: string | null; action: string | null }[] = []
    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const url = new URL(String(input))
        const method = init?.method ?? 'GET'
        const json = (data: unknown, status = 200) => Response.json(data, { status })
        if (url.pathname === '/' && method === 'GET') return new Response('<script src="/_next/static/chunks/x.js"></script>')
        if (url.pathname === '/_next/static/chunks/x.js') return new Response(`(0,p.createServerReference)("${SHARE_ACTION_ID}",p.callServer,void 0,p.findSourceMapURL,"createAgentShareAction")`)
        if (url.pathname === '/' && method === 'POST') {
            const headers = new Headers(init?.headers)
            posts.push({ body: JSON.parse(String(init?.body)), auth: headers.get('authorization'), action: headers.get('next-action') })
            return new Response(`0:{"a":"$@1","f":"","b":"build"}\n1:${JSON.stringify(answer)}\n`, { headers: { 'content-type': 'text/x-component' } })
        }
        if (url.pathname === '/api/v1/me') return json({ user: { id: 'u', email: null, name: null, avatarUrl: null }, workspace: { id: 7, name: 'W', iconUrl: null, plan: 'x', subscribed: true, role: 'member' } })
        if (url.pathname === '/api/organization/v1/workspaces/7') return json({ id: 7, status: 'active', credit: { usedMicros: 0, leftMicros: 1, given: true } })
        return json({ error: 'unexpected' }, 500)
    }) as typeof fetch
    return { send, posts }
}

const copyLink = async (hub: ReturnType<typeof fakeHub>, id = SCOTT) => {
    const res = await handle(new Request(`https://service.test/v1/crew-members/${id}/copy-link`, { method: 'POST', headers: { authorization: 'Bearer user-token', 'x-workspace-id': '7' } }), ENV, hub.send)
    return { status: res.status, body: await res.json() }
}

describe("a Crew Member's copy link from the phone", () => {
    beforeEach(() => forgetHubActionIds())

    it("asks the hub for the desktop's link, with the person's session and nothing but the setup", async () => {
        const hub = fakeHub({ ok: true, url: 'https://app.crewcubed.com/?share=abc', warnings: [], reused: true })
        expect(await copyLink(hub)).toEqual({ status: 200, body: { url: 'https://app.crewcubed.com/?share=abc' } })
        expect(hub.posts).toEqual([{ body: [{ agentId: SCOTT, agentIds: [SCOTT], include: { memories: false, database: false, files: false } }], auth: 'Bearer user-token', action: SHARE_ACTION_ID }])
    })

    it("passes on the hub's refusal in its own words", async () => {
        const res = await copyLink(fakeHub({ ok: false, error: 'You can’t share this coworker.' }))
        expect(res).toEqual({ status: 403, body: { error: { code: 'noBoxAccess', message: 'You can’t share this coworker.' } } })
    })

    it('refuses an answer that is not a share link', async () => {
        for (const answer of [{ ok: true, url: 'http://app.crewcubed.com/?share=abc' }, { ok: true, url: 'https://app.crewcubed.com/' }, { done: true }]) {
            forgetHubActionIds()
            expect((await copyLink(fakeHub(answer))).body.error.code).toBe('hubChanged')
        }
    })

    it('refuses an id that is not a Crew Member', async () => {
        const hub = fakeHub({ ok: true, url: 'https://app.crewcubed.com/?share=abc' })
        expect((await copyLink(hub, 'c1')).body.error.code).toBe('crewMemberNotFound')
        expect(hub.posts).toEqual([])
    })
})
