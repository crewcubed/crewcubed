// [CREW-CUBED] Crew Collab in the apps. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// How the desktop and the phone app let the person who is signed in into Crew Collab, without a second code:
// the app itself shows Collab the hub's short-lived access token, gets a ticket, and its view opens with it.
// No Electron, no React Native: each app hands in how it reads the token and what it does with its view.

export type CollabProof = { token: string; workspace: string; person: string; session: string; until: number }

export type CollabNotice = 'sign-in' | 'busy' | 'offline' | 'failed'

// `closed`: the view goes, with everything it kept. `page`: the view loads COLLAB_OPEN_PATH with the ticket as a header.
export type CollabScreen = { kind: 'closed' } | { kind: 'opening' } | { kind: 'page'; ticket: string } | { kind: 'notice'; why: CollabNotice }

type Answer = { status: number; body: Record<string, unknown> | null }
type Send = (url: string, init: { method: string; headers: Record<string, string>; signal: AbortSignal; redirect: 'error'; credentials: 'omit' }) => Promise<{ status: number; json: () => Promise<unknown> }>

export type CollabDoorOptions = {
    origin: string
    send: Send
    // Null when nobody is signed in. A rejection means it could not be read: nothing changes.
    proof: () => Promise<CollabProof | null>
    onAllowed: (allowed: boolean) => void
    // What Collab itself said about somebody. Signing out and another workspace are no answer.
    onAnswer?: (by: CollabProof, allowed: boolean) => void
    onScreen: (screen: CollabScreen) => void
    now?: () => number
    later?: (run: () => void, ms: number) => () => void
}

export type CollabDoor = {
    // The token, the person or the workspace may have changed. With nobody signed in any more, Collab is told
    // with the token the app had last: it stays good for that, whatever the hub has forgotten.
    check: () => Promise<void>
    want: (wanted: boolean) => void
    front: () => Promise<void>
    // The view's own page, and the status it came with where the app knows it.
    landed: (url: string, status?: number) => void
    lost: () => void
    // The page is no longer Collab's: it asked to sign in, went elsewhere or crashed. One new ticket, then Try again.
    dropped: () => void
    retry: () => void
    stop: () => void
}

export const COLLAB_OPEN_PATH = '/api/app/open'
export const COLLAB_TICKET_HEADER = 'x-collab-ticket'
export const COLLAB_FILES_PATH = '/api/files/'
const SIGN_IN_PATH = '/signin'

const ASK_TIMEOUT_MS = 15_000
const LEAVE_TIMEOUT_MS = 5_000
const LEAVE_AGAIN_MS = [5_000, 30_000, 120_000]
const RENEW_BEFORE_MS = 90_000
const LOOK_AGAIN_MS = 15_000
const KEEP_AGAIN_MS = 30_000
const BUSY_MS = 15 * 60_000
const PROBE_AGAIN_MS = [30_000, 60_000, 120_000, 300_000, 600_000]
const REFUSED_AGAIN_MS = 60 * 60_000
const WAIT_FOR_PROOF_MS = 20_000
// A page that held this long was really open: the next refusal gets its own new ticket.
const HELD_MS = 10 * 60_000

function parse(raw: string): URL | null {
    try {
        return new URL(raw)
    } catch {
        return null
    }
}

const isLoopback = (host: string) => host === 'localhost' || host === '127.0.0.1'

// Null when unset or unusable, which switches Collab off. Plain http only on the machine itself.
export function collabOrigin(configured: string | null | undefined): string | null {
    const url = configured?.trim() ? parse(configured.trim()) : null
    if (!url || url.username || url.password) return null
    return url.protocol === 'https:' || (url.protocol === 'http:' && isLoopback(url.hostname)) ? url.origin : null
}

export function collabProof(token: string | null, workspace: string | null): CollabProof | null {
    if (!token || !workspace || !/^[1-9]\d{0,15}$/.test(workspace)) return null
    try {
        const part = (token.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/')
        const claims = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '='))) as Record<string, unknown>
        const { sub, session_id: session, exp } = claims
        if (typeof sub !== 'string' || !sub || typeof session !== 'string' || !session || typeof exp !== 'number' || !Number.isFinite(exp)) return null
        return { token, workspace, person: sub, session, until: exp * 1000 }
    } catch {
        return null
    }
}

export type CollabLink = 'stay' | 'file' | 'outside' | 'deny'

export function collabLink(target: string, origin: string): CollabLink {
    const url = parse(target)
    if (!url) return 'deny'
    if (url.origin === origin) return url.pathname.startsWith(COLLAB_FILES_PATH) ? 'file' : 'stay'
    return url.protocol === 'https:' || url.protocol === 'http:' || url.protocol === 'mailto:' ? 'outside' : 'deny'
}

// Each sign-in is closed on its own: the next one's closing never takes the place of a retry.
type Timer = 'probe' | 'keep' | 'wait' | `leave ${string}`

const sameDoor = (a: CollabProof, b: CollabProof) => a.person === b.person && a.session === b.session && a.workspace === b.workspace

export function createCollabDoor({ origin, send, proof, onAllowed, onAnswer, onScreen, now = Date.now, later = (run, ms) => { const timer = setTimeout(run, ms); return () => clearTimeout(timer) } }: CollabDoorOptions): CollabDoor {
    let held: CollabProof | null = null
    // The last proof Collab may have opened something for: what signing out has to close.
    let given: CollabProof | null = null
    let allowed = false
    let refusedAt: number | null = null
    let probes = 0
    let wanted = false
    let isOpen = false
    let entering = false
    let waiting = false
    let retried = false
    let openedAt = 0
    let openUntil = 0
    let keptAt = 0
    let reads = 0
    // Moves on whenever another person or workspace takes over: an answer to an earlier turn counts for nothing.
    let turn = 0
    let stopped = false
    let current = new AbortController()
    let left: Promise<void> = Promise.resolve()
    const timers = new Map<Timer, () => void>()

    function cancel(name: Timer): void {
        timers.get(name)?.()
        timers.delete(name)
    }

    function after(name: Timer, ms: number, run: () => void): void {
        cancel(name)
        if (!stopped) timers.set(name, later(() => { timers.delete(name); run() }, ms))
    }

    async function ask(method: 'POST' | 'PUT' | 'DELETE', by: CollabProof, over: AbortSignal | null, timeoutMs: number): Promise<Answer> {
        const own = new AbortController()
        const end = () => own.abort()
        const cancelTimeout = later(end, timeoutMs)
        over?.addEventListener('abort', end)
        try {
            const response = await send(`${origin}/api/app`, { method, headers: { accept: 'application/json', authorization: `Bearer ${by.token}`, 'x-workspace-id': by.workspace }, signal: own.signal, redirect: 'error', credentials: 'omit' })
            const body = await response.json().catch(() => null)
            return { status: response.status, body: body && typeof body === 'object' ? (body as Record<string, unknown>) : null }
        } catch {
            return { status: 0, body: null }
        } finally {
            cancelTimeout()
            over?.removeEventListener('abort', end)
        }
    }

    function setAllowed(next: boolean): void {
        if (allowed === next) return
        allowed = next
        onAllowed(next)
    }

    // `newest`: a proof that was still on its way to Collab, which then holds that one and refuses the one before.
    async function tellLeft(by: CollabProof, newest: CollabProof, tries: number): Promise<void> {
        const { status } = await ask('DELETE', by, null, LEAVE_TIMEOUT_MS)
        if (status === 401 && by.token !== newest.token) return tellLeft(newest, newest, tries)
        const again = LEAVE_AGAIN_MS[tries]
        const isUnheard = status === 0 || status === 429 || status >= 500
        if (!isUnheard || again === undefined || newest.until <= now() + again) return
        after(`leave ${by.session} ${by.workspace}`, again, () => {
            if (given?.session !== by.session) void tellLeft(by, newest, tries + 1)
        })
    }

    function close(): void {
        turn++
        current.abort()
        current = new AbortController()
        for (const name of ['probe', 'keep', 'wait'] as const) cancel(name)
        const closing = given
        const newest = held ?? given
        held = given = refusedAt = null
        probes = 0
        isOpen = entering = waiting = retried = false
        setAllowed(false)
        onScreen({ kind: 'closed' })
        if (closing) left = tellLeft(closing, newest ?? closing, 0)
    }

    const whyOf = (status: number): CollabNotice => (status === 401 ? 'sign-in' : status === 429 ? 'busy' : status === 0 || status === 503 ? 'offline' : 'failed')

    function refuse({ status }: Answer): void {
        isOpen = false
        if (status === 403 || status === 404) {
            refusedAt = now()
            setAllowed(false)
            onScreen({ kind: 'closed' })
            if (held) onAnswer?.(held, false)
        } else if (status === 401 && held && held.until <= now() + RENEW_BEFORE_MS) waitForProof()
        else onScreen({ kind: 'notice', why: whyOf(status) })
    }

    // The token ran out (a computer that slept): the app gets a new one by itself, or it can't reach the hub.
    function waitForProof(): void {
        isOpen = false
        waiting = true
        onScreen({ kind: 'opening' })
        after('wait', WAIT_FOR_PROOF_MS, () => {
            waiting = false
            onScreen({ kind: 'notice', why: 'offline' })
        })
    }

    async function probe(): Promise<void> {
        const by = held
        const mine = turn
        if (!by) return
        if (by.until <= now()) return wanted ? waitForProof() : undefined
        cancel('probe')
        await left
        if (mine !== turn) return
        const answer = await ask('PUT', by, current.signal, ASK_TIMEOUT_MS)
        if (mine !== turn) return
        if (answer.status === 200) {
            if (answer.body?.open === true) given = by
            probes = 0
            refusedAt = null
            setAllowed(true)
            onAnswer?.(by, true)
            if (wanted && !isOpen) void enter()
            return
        }
        if (answer.status === 403 || answer.status === 404) {
            refusedAt = now()
            onAnswer?.(by, false)
            return
        }
        if (wanted) onScreen({ kind: 'notice', why: whyOf(answer.status) })
        if (answer.status !== 401) after('probe', answer.status === 429 ? BUSY_MS : PROBE_AGAIN_MS[Math.min(probes++, PROBE_AGAIN_MS.length - 1)]!, () => void probe())
    }

    async function enter(): Promise<void> {
        const by = held
        const mine = turn
        if (!by || !allowed || entering) return
        cancel('wait')
        waiting = false
        if (by.until <= now()) return waitForProof()
        entering = true
        onScreen({ kind: 'opening' })
        // Collab closes by the app's session: a sign-out still under way would close what opens now.
        await left
        if (mine !== turn) return
        given = by
        const answer = await ask('POST', by, current.signal, ASK_TIMEOUT_MS)
        if (mine !== turn) return
        entering = false
        const { ticket, until } = answer.body ?? {}
        if (answer.status !== 200) return refuse(answer)
        if (typeof ticket !== 'string' || !/^[\w-]{43}$/.test(ticket) || typeof until !== 'number' || !Number.isFinite(until)) return refuse({ status: 500, body: null })
        isOpen = true
        openedAt = keptAt = now()
        openUntil = until
        onScreen({ kind: 'page', ticket })
        plan()
    }

    async function keep(): Promise<void> {
        const by = held
        const mine = turn
        if (!by || !isOpen || by.until <= now()) return
        keptAt = now()
        const answer = await ask('PUT', by, current.signal, ASK_TIMEOUT_MS)
        if (mine !== turn || !isOpen) return
        if (answer.status === 200 && answer.body?.open === true) {
            given = by
            openUntil = typeof answer.body.until === 'number' ? answer.body.until : by.until
            plan()
        } else if (answer.status === 200) {
            isOpen = false
            if (wanted) void enter()
            else onScreen({ kind: 'closed' })
        } else if (answer.status === 403 || answer.status === 404) refuse(answer)
        // The page stays: Collab itself shuts it when the last proof it took runs out.
        else after('keep', answer.status === 429 ? BUSY_MS / 3 : KEEP_AGAIN_MS, () => void keep())
    }

    function plan(): void {
        after('keep', Math.max(LOOK_AGAIN_MS, openUntil - RENEW_BEFORE_MS - now()), () => {
            void check().then(() => {
                if (isOpen && !timers.has('keep') && now() < openUntil + BUSY_MS) plan()
            })
        })
    }

    async function check(): Promise<void> {
        const mine = ++reads
        let next: CollabProof | null
        try {
            next = await proof()
        } catch {
            return
        }
        if (mine !== reads || stopped) return
        if (held && (!next || !sameDoor(held, next))) close()
        if (!next) return
        const isNew = held?.token !== next.token
        const isFirst = !held
        held = next
        // One that came while a ticket was under way is shown later: Collab still holds the one before.
        if (isOpen && given?.token !== next.token && (isNew || now() - keptAt >= KEEP_AGAIN_MS)) return keep()
        if (!isNew) return
        if (isFirst || (!allowed && refusedAt === null)) return probe()
        if (waiting) return enter()
    }

    async function front(): Promise<void> {
        await check()
        if (!held) return
        if (isOpen && now() - keptAt >= KEEP_AGAIN_MS) return keep()
        if (!allowed && refusedAt !== null && now() - refusedAt >= REFUSED_AGAIN_MS) return probe()
    }

    function dropped(): void {
        if (!isOpen || !held) return
        isOpen = false
        if (held.until <= now()) return waitForProof()
        if (retried && now() - openedAt < HELD_MS) return onScreen({ kind: 'notice', why: 'failed' })
        retried = true
        void enter()
    }

    return {
        check,
        front,
        want(next) {
            wanted = next
            if (!next) return
            if (!allowed) {
                // Not answered yet, or not reachable the last time it was asked.
                if (held && refusedAt === null && timers.has('probe')) void probe()
            } else if (isOpen) void front()
            else void enter()
        },
        landed(url, status = 200) {
            const page = parse(url)
            if (page?.origin !== origin) return
            if (page.pathname === SIGN_IN_PATH || (page.pathname === COLLAB_OPEN_PATH && status >= 400)) dropped()
        },
        dropped,
        lost() {
            if (!isOpen) return
            isOpen = false
            onScreen({ kind: 'notice', why: 'offline' })
        },
        retry() {
            retried = false
            void check().then(() => (allowed ? enter() : probe()))
        },
        stop() {
            stopped = true
            turn++
            current.abort()
            for (const name of [...timers.keys()]) cancel(name)
        },
    }
}
