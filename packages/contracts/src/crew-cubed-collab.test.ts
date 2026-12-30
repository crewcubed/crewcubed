// [CREW-CUBED] Crew Collab in the apps (crew-cubed-collab.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { collabLink, collabOrigin, collabProof, createCollabDoor, type CollabProof, type CollabScreen } from './crew-cubed-collab.js'

const ORIGIN = 'https://collab.example'
const HOUR = 3_600_000
const TICKET = 'T'.repeat(43)

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
const jwt = (claims: object) => `${encode({ alg: 'none' })}.${encode(claims)}.sig`

function proofOf({ person = 'ann', session = 'session-of-ann-1', workspace = '7', lasts = HOUR, n = 0 } = {}): CollabProof {
    return collabProof(jwt({ sub: person, session_id: session, exp: Math.floor((Date.now() + lasts) / 1000), n }), workspace)!
}

type Reply = { status: number; body?: unknown }

function setup(first: CollabProof | null = proofOf(), onAnswer?: (by: CollabProof, allowed: boolean) => void) {
    const calls: { method: string; token: string; workspace: string; headers: Record<string, string>; url: string }[] = []
    const screens: CollabScreen[] = []
    const allowed: boolean[] = []
    const world = {
        proof: first as CollabProof | null,
        unreadable: false,
        offline: false,
        open: false,
        reply: {} as Partial<Record<string, Reply | (() => Promise<Reply>)>>,
    }
    const usual = (method: string, until: number): Reply => (method === 'POST' ? { status: 200, body: { ticket: TICKET, until } } : method === 'PUT' ? { status: 200, body: { open: world.open, until } } : { status: 200, body: { ok: true } })
    const door = createCollabDoor({
        origin: ORIGIN,
        proof: async () => {
            if (world.unreadable) throw new Error('locked')
            return world.proof
        },
        send: async (url, init) => {
            const token = init.headers.authorization!.replace('Bearer ', '')
            calls.push({ method: init.method, token, workspace: init.headers['x-workspace-id']!, headers: init.headers, url })
            if (world.offline) throw new Error('offline')
            const given = world.reply[init.method]
            const aborted = new Promise<never>((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted'))))
            const reply = await Promise.race([aborted, typeof given === 'function' ? given() : Promise.resolve(given ?? usual(init.method, Date.now() + HOUR))])
            return { status: reply.status, json: async () => reply.body ?? { error: 'no' } }
        },
        onAllowed: (value) => allowed.push(value),
        onAnswer,
        onScreen: (screen) => screens.push(screen),
    })
    const settle = () => vi.advanceTimersByTimeAsync(0)
    return {
        door,
        world,
        calls,
        screens,
        allowed,
        settle,
        methods: () => calls.map((call) => call.method).join(' '),
        last: () => screens.at(-1),
        async opened() {
            await door.check()
            door.want(true)
            await settle()
            world.open = true
            door.landed(`${ORIGIN}/`)
        },
    }
}

beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-01-05T10:00:00Z') }))
afterEach(() => void vi.useRealTimers())

describe('the address of Collab', () => {
    it('is off when unset, and never plain http outside this machine', () => {
        for (const off of [undefined, null, '', '  ', 'nonsense', 'http://collab.example', 'ftp://collab.example', 'https://a:b@collab.example']) expect(collabOrigin(off)).toBeNull()
        expect(collabOrigin('https://collab.example/some/page?x=1')).toBe(ORIGIN)
        expect(collabOrigin('http://127.0.0.1:4100')).toBe('http://127.0.0.1:4100')
    })

    it('keeps the view on its own origin', () => {
        expect(collabLink(`${ORIGIN}/rooms/1`, ORIGIN)).toBe('stay')
        expect(collabLink(`${ORIGIN}/api/files/1?save`, ORIGIN)).toBe('file')
        expect(collabLink('https://collab.example.evil.test/', ORIGIN)).toBe('outside')
        expect(collabLink('mailto:a@b.test', ORIGIN)).toBe('outside')
        for (const bad of ['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,x', 'nope']) expect(collabLink(bad, ORIGIN)).toBe('deny')
    })
})

describe('the proof', () => {
    it('is read from the token, and is nothing without a person, a session, an end and a workspace', () => {
        expect(proofOf()).toMatchObject({ person: 'ann', session: 'session-of-ann-1', workspace: '7', until: Date.now() + HOUR })
        expect(collabProof(null, '7')).toBeNull()
        expect(collabProof(proofOf().token, null)).toBeNull()
        expect(collabProof(proofOf().token, '7; x')).toBeNull()
        expect(collabProof('not.a.token', '7')).toBeNull()
        expect(collabProof(jwt({ sub: 'ann', exp: 1 }), '7')).toBeNull()
    })
})

describe('getting in', () => {
    it('asks first, then opens with one ticket', async () => {
        const t = setup()
        await t.door.check()
        expect(t.methods()).toBe('PUT')
        expect(t.allowed).toEqual([true])
        t.door.want(true)
        await t.settle()
        expect(t.methods()).toBe('PUT POST')
        expect(t.last()).toEqual({ kind: 'page', ticket: TICKET })
        expect(t.calls[1]).toMatchObject({ url: `${ORIGIN}/api/app`, workspace: '7', token: t.world.proof!.token })
        expect(Object.keys(t.calls[1]!.headers)).not.toContain('origin')
    })

    it('does nothing at all while signed out', async () => {
        const t = setup(null)
        await t.door.check()
        t.door.want(true)
        await t.door.front()
        await vi.advanceTimersByTimeAsync(HOUR)
        expect(t.calls).toEqual([])
        expect(t.allowed).toEqual([])
        expect(t.screens).toEqual([])
    })

    it.each([403, 404])('stays hidden for somebody Collab says %i about, and asks again an hour later', async (status) => {
        const t = setup()
        t.world.reply.PUT = { status }
        await t.door.check()
        t.door.want(true)
        await t.door.front()
        expect(t.methods()).toBe('PUT')
        expect(t.allowed).toEqual([])
        t.world.reply = {}
        t.world.proof = proofOf({ lasts: 3 * HOUR, n: 1 })
        await vi.advanceTimersByTimeAsync(HOUR)
        await t.door.front()
        expect(t.allowed).toEqual([true])
    })

    it('asks again by itself when it was offline or the hub was away', async () => {
        const t = setup()
        t.world.offline = true
        await t.door.check()
        expect(t.allowed).toEqual([])
        t.world.offline = false
        t.world.reply.PUT = { status: 503 }
        await vi.advanceTimersByTimeAsync(30_000)
        expect(t.methods()).toBe('PUT PUT')
        t.world.reply = {}
        await vi.advanceTimersByTimeAsync(60_000)
        expect(t.allowed).toEqual([true])
    })

    it.each([
        [401, 'sign-in'],
        [429, 'busy'],
        [503, 'offline'],
        [500, 'failed'],
    ] as const)('says so once when the ticket is answered with %i, and tries again only when asked', async (status, why) => {
        const t = setup()
        await t.door.check()
        t.world.reply.POST = { status }
        t.door.want(true)
        await vi.advanceTimersByTimeAsync(10 * 60_000)
        expect(t.last()).toEqual({ kind: 'notice', why })
        expect(t.calls.filter((call) => call.method === 'POST')).toHaveLength(1)
        t.world.reply = {}
        t.door.retry()
        await t.settle()
        expect(t.last()).toEqual({ kind: 'page', ticket: TICKET })
    })

    it('goes away when the ticket is answered with 403', async () => {
        const t = setup()
        await t.door.check()
        t.world.reply.POST = { status: 403 }
        t.door.want(true)
        await t.settle()
        expect(t.allowed).toEqual([true, false])
        expect(t.last()).toEqual({ kind: 'closed' })
    })

    it('refuses a ticket that does not look like one', async () => {
        const t = setup()
        await t.door.check()
        t.world.reply.POST = { status: 200, body: { ticket: 'x\r\nevil: 1', until: Date.now() + HOUR } }
        t.door.want(true)
        await t.settle()
        expect(t.last()).toEqual({ kind: 'notice', why: 'failed' })
    })
})

describe('staying in', () => {
    it('shows a newer token as soon as there is one, and before the old one runs out', async () => {
        const t = setup()
        await t.opened()
        await vi.advanceTimersByTimeAsync(HOUR - 100_000)
        expect(t.methods()).toBe('PUT POST')
        t.world.proof = proofOf({ n: 1 })
        await vi.advanceTimersByTimeAsync(20_000)
        expect(t.methods()).toBe('PUT POST PUT')
        expect(t.calls.at(-1)!.token).toBe(t.world.proof.token)
        expect(t.last()).toEqual({ kind: 'page', ticket: TICKET })
    })

    it('shows a token that was renewed while the ticket was under way', async () => {
        const t = setup()
        await t.door.check()
        let answer!: (reply: Reply) => void
        t.world.reply.POST = () => new Promise((done) => (answer = done))
        t.door.want(true)
        await t.settle()
        t.world.proof = proofOf({ n: 1, lasts: 2 * HOUR })
        await t.door.check()
        t.world.open = true
        answer({ status: 200, body: { ticket: TICKET, until: Date.now() + 100_000 } })
        await vi.advanceTimersByTimeAsync(45_000)
        expect(t.methods()).toBe('PUT POST PUT')
        expect(t.calls.at(-1)!.token).toBe(t.world.proof.token)
    })

    it('shows its proof when it comes back to the front, not at every click', async () => {
        const t = setup()
        await t.opened()
        await t.door.front()
        expect(t.methods()).toBe('PUT POST')
        await vi.advanceTimersByTimeAsync(60_000)
        await t.door.front()
        await t.door.front()
        expect(t.methods()).toBe('PUT POST PUT')
    })

    it('gets a ticket when Collab has nothing open any more', async () => {
        const t = setup()
        await t.opened()
        t.world.open = false
        await vi.advanceTimersByTimeAsync(60_000)
        await t.door.front()
        await t.settle()
        expect(t.methods()).toBe('PUT POST PUT POST')
    })

    it.each([429, 503])('keeps the page through a %i and tries again later', async (status) => {
        const t = setup()
        await t.opened()
        t.world.reply.PUT = { status }
        await vi.advanceTimersByTimeAsync(60_000)
        await t.door.front()
        expect(t.last()).toEqual({ kind: 'page', ticket: TICKET })
        t.world.reply = {}
        await vi.advanceTimersByTimeAsync(5 * 60_000)
        expect(t.methods()).toBe('PUT POST PUT PUT')
    })

    it('closes when Collab says that they may not be there any more', async () => {
        const t = setup()
        await t.opened()
        t.world.reply.PUT = { status: 403 }
        await vi.advanceTimersByTimeAsync(60_000)
        await t.door.front()
        expect(t.last()).toEqual({ kind: 'closed' })
        expect(t.allowed).toEqual([true, false])
    })

    it('takes one new ticket when the page asks to sign in, then says so', async () => {
        const t = setup()
        await t.opened()
        t.door.landed(`${ORIGIN}/signin#room`)
        await t.settle()
        expect(t.methods()).toBe('PUT POST POST')
        t.door.landed(`${ORIGIN}/`)
        t.door.landed(`${ORIGIN}/signin`)
        await vi.advanceTimersByTimeAsync(30 * 60_000)
        expect(t.methods()).toBe('PUT POST POST')
        expect(t.last()).toEqual({ kind: 'notice', why: 'failed' })
        t.door.retry()
        await t.settle()
        expect(t.last()).toEqual({ kind: 'page', ticket: TICKET })
    })

    it('counts a ticket the page did not take as the same refusal, and other pages as none', async () => {
        const t = setup()
        await t.opened()
        t.door.landed('https://elsewhere.example/signin')
        t.door.landed(`${ORIGIN}/rooms/signin`)
        expect(t.methods()).toBe('PUT POST')
        t.door.landed(`${ORIGIN}/api/app/open`, 401)
        await t.settle()
        t.door.landed(`${ORIGIN}/api/app/open`, 401)
        await t.settle()
        expect(t.methods()).toBe('PUT POST POST')
        expect(t.last()).toEqual({ kind: 'notice', why: 'failed' })
    })

    it('waits for the app’s new token after a sleep instead of showing the old one', async () => {
        const t = setup()
        await t.opened()
        vi.setSystemTime(Date.now() + 2 * HOUR)
        t.door.landed(`${ORIGIN}/signin`)
        await t.settle()
        expect(t.methods()).toBe('PUT POST')
        expect(t.last()).toEqual({ kind: 'opening' })
        t.world.proof = proofOf({ n: 1 })
        await t.door.check()
        await t.settle()
        expect(t.methods()).toBe('PUT POST POST')
        expect(t.last()).toEqual({ kind: 'page', ticket: TICKET })
    })

    it('says that it can’t be reached when no new token comes, or the page did not load', async () => {
        const t = setup()
        await t.opened()
        t.door.lost()
        expect(t.last()).toEqual({ kind: 'notice', why: 'offline' })
        t.door.retry()
        await t.settle()
        vi.setSystemTime(Date.now() + 2 * HOUR)
        t.door.landed(`${ORIGIN}/signin`)
        await vi.advanceTimersByTimeAsync(20_000)
        expect(t.last()).toEqual({ kind: 'notice', why: 'offline' })
    })
})

describe('leaving', () => {
    it('tells Collab with the token it had, and closes the page first', async () => {
        const t = setup()
        await t.opened()
        const { token } = t.world.proof!
        t.world.proof = null
        await t.door.check()
        expect(t.last()).toEqual({ kind: 'closed' })
        expect(t.calls.at(-1)).toMatchObject({ method: 'DELETE', token })
        expect(t.allowed).toEqual([true, false])
    })

    it('says nothing to Collab when nothing was open there', async () => {
        const t = setup()
        await t.door.check()
        t.world.proof = null
        await t.door.check()
        await t.settle()
        expect(t.methods()).toBe('PUT')
    })

    it('takes the next person in with a ticket of their own', async () => {
        const t = setup()
        await t.opened()
        t.world.proof = null
        await t.door.check()
        await t.door.front()
        expect(t.methods()).toBe('PUT POST DELETE')
        t.world.proof = proofOf({ session: 'session-of-ann-2' })
        t.world.open = false
        await t.door.check()
        await t.settle()
        expect(t.methods()).toBe('PUT POST DELETE PUT POST')
    })

    it('never uses a ticket that was under way when they signed out', async () => {
        const t = setup()
        await t.door.check()
        let answer!: (reply: Reply) => void
        t.world.reply.POST = () => new Promise((done) => (answer = done))
        t.door.want(true)
        await t.settle()
        t.world.proof = null
        await t.door.check()
        answer({ status: 200, body: { ticket: TICKET, until: Date.now() + HOUR } })
        await t.settle()
        expect(t.screens.some((screen) => screen.kind === 'page')).toBe(false)
        expect(t.methods()).toBe('PUT POST DELETE')
    })

    it('does not hold up signing out offline, and tells Collab when it is back', async () => {
        const t = setup()
        await t.opened()
        t.world.offline = true
        t.world.proof = null
        await t.door.check()
        expect(t.last()).toEqual({ kind: 'closed' })
        t.world.offline = false
        await vi.advanceTimersByTimeAsync(5_000)
        expect(t.methods()).toBe('PUT POST DELETE DELETE')
        await vi.advanceTimersByTimeAsync(HOUR)
        expect(t.methods()).toBe('PUT POST DELETE DELETE')
    })

    it('does not wait for ever for an answer before the next person comes in', async () => {
        const t = setup()
        await t.opened()
        t.world.reply.DELETE = () => new Promise(() => {})
        t.world.proof = proofOf({ person: 'bo', session: 'session-of-bo-01' })
        t.world.open = false
        void t.door.check()
        await t.settle()
        expect(t.methods()).toBe('PUT POST DELETE')
        await vi.advanceTimersByTimeAsync(5_000)
        expect(t.methods()).toBe('PUT POST DELETE PUT POST')
    })

    it('closes one workspace before it asks for the next', async () => {
        const t = setup()
        await t.opened()
        t.world.proof = { ...t.world.proof!, workspace: '8' }
        t.world.open = false
        await t.door.check()
        await t.settle()
        expect(t.calls.map(({ method, workspace }) => `${method} ${workspace}`)).toEqual(['PUT 7', 'POST 7', 'DELETE 7', 'PUT 8', 'POST 8'])
        expect(t.screens.map((screen) => screen.kind)).toEqual(['opening', 'page', 'closed', 'opening', 'page'])
    })

    it('hides Collab in a workspace that may not use it', async () => {
        const t = setup()
        await t.opened()
        t.world.proof = { ...t.world.proof!, workspace: '8' }
        t.world.reply.PUT = { status: 403 }
        await t.door.check()
        await t.settle()
        expect(t.methods()).toBe('PUT POST DELETE PUT')
        expect(t.allowed).toEqual([true, false])
    })

    it('changes nothing when the token can’t be read for a moment', async () => {
        const t = setup()
        await t.opened()
        t.world.unreadable = true
        await t.door.check()
        expect(t.last()).toEqual({ kind: 'page', ticket: TICKET })
        expect(t.methods()).toBe('PUT POST')
    })

    it('tells what Collab said about somebody, and nothing when they sign out', async () => {
        const answers: string[] = []
        const t = setup(proofOf(), (by, allowed) => answers.push(`${by.person} ${by.workspace} ${allowed}`))
        await t.opened()
        t.world.reply.PUT = { status: 403 }
        t.world.proof = proofOf({ workspace: '8' })
        await t.door.check()
        await t.settle()
        t.world.proof = null
        await t.door.check()
        await t.settle()
        expect(answers).toEqual(['ann 7 true', 'ann 8 false'])
    })

    it('says so when somebody waits for it and Collab can’t be asked', async () => {
        const t = setup()
        t.world.offline = true
        t.door.want(true)
        await t.door.check()
        await t.settle()
        expect(t.last()).toEqual({ kind: 'notice', why: 'offline' })
        t.world.offline = false
        t.door.retry()
        await t.settle()
        expect(t.last()).toMatchObject({ kind: 'page' })
    })

    it('closes with the newest token when the one before is no longer Collab’s', async () => {
        const t = setup()
        await t.opened()
        const old = t.world.proof!.token
        const newer = proofOf({ n: 1 })
        t.world.reply.PUT = () => new Promise(() => {})
        t.world.proof = newer
        void t.door.check()
        await t.settle()
        t.world.reply.DELETE = async () => ({ status: t.calls.at(-1)!.token === old ? 401 : 200 })
        t.world.proof = null
        await t.door.check()
        await t.settle()
        expect(t.calls.filter((call) => call.method === 'DELETE').map((call) => call.token)).toEqual([old, newer.token])
    })

    it('closes two people who signed out offline, one after the other', async () => {
        const t = setup()
        await t.opened()
        t.world.reply.DELETE = { status: 0 }
        t.world.proof = proofOf({ person: 'bob', session: 'session-of-bob-1' })
        await t.door.check()
        await t.settle()
        t.world.proof = null
        await t.door.check()
        await t.settle()
        t.world.reply.DELETE = { status: 200 }
        const before = t.calls.length
        await vi.advanceTimersByTimeAsync(6_000)
        expect(t.calls.slice(before).map((call) => call.method)).toEqual(['DELETE', 'DELETE'])
        expect(new Set(t.calls.slice(before).map((call) => call.token)).size).toBe(2)
    })

    it('stops for good', async () => {
        const t = setup()
        await t.opened()
        t.door.stop()
        await vi.advanceTimersByTimeAsync(3 * HOUR)
        expect(t.methods()).toBe('PUT POST')
    })
})
