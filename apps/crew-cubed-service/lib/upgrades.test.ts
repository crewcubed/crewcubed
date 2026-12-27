import { describe, expect, it } from 'vitest'

import { requestIdOf } from './credits.js'
import { handle } from './router.js'
import { stripeForm, verifyStripeSignature } from './stripe.js'

const ENV = {
    HUB_ORIGIN: 'https://hub.test',
    ORG_KEY_APP: 'rko_app',
    ORG_KEY_BILLING: 'rko_owner',
    KV_REST_API_URL: 'https://kv.test',
    KV_REST_API_TOKEN: 'kv-token',
    STRIPE_UPGRADES_KEY: 'rk_test_x',
    STRIPE_UPGRADES_WEBHOOK_SECRET: 'whsec_test',
    UPGRADE_PRICE_MEDIUM: 'price_medium',
    UPGRADE_PRICE_LARGE: 'price_large',
    UPGRADE_CREDIT_PRICES: 'price_credits_small, price_credits_big',
    UPGRADES_RETURN_URL: 'https://crewcubed.com/app?from=upgrades',
    UPGRADES_ALERT_WORKSPACE: '900',
    CRON_SECRET: 'cron-secret',
    PLAN_PAYMENT_LINK: 'plink_plan',
}

type Item = { id: string; quantity: number; price: { id: string }; current_period_end: number }
type Sub = { id: string; status: string; customer: string; cancel_at_period_end?: boolean; cancel_at?: number | null; metadata: Record<string, string>; items: { data: Item[] }; pending_update: unknown }

const item = (price: string): Item => ({ id: `si_${price}`, quantity: 1, price: { id: price }, current_period_end: 1_900_000_000 })
const sub = (price: string | null, over: Partial<Sub> = {}): Sub => ({ id: 'sub_1', status: 'active', customer: 'cus_1', metadata: { crewCubedWorkspaceId: '7' }, items: { data: price ? [item(price)] : [] }, pending_update: null, ...over })

function world({ stripeFails = 0, role = 'admin', machineSize = 'small', declines = 0, tooFull = false, badPrice = false, reserveMicros = 50_000_000, allocationFails = 0, chiefFails = 0, unspentCredits = 1_000_000, spentIds = 0 } = {}) {
    const kv = new Map<string, string>()
    const subs = new Map<string, Sub>()
    // Checkout session per subscription, and the workspace that carries each session id.
    const sessions = new Map<string, { id: string; payment_link: string | null }>()
    const externalIds = new Map<string, number>()
    const state = { stripeFails, machineSize, declines, checkouts: 0, keys: [] as string[], resizes: [] as string[], reserveMicros, allocationFails, chiefFails, unspentCredits, takenBack: [] as { credits: number; requestId: string }[], allocations: [] as { credits: number; requestId: string }[] }
    const calls: { method: string; url: string; body?: string }[] = []
    const dead = new Set<string>()
    const send = (async (input: URL | RequestInfo, init?: RequestInit) => {
        const url = new URL(String(input))
        const method = init?.method ?? 'GET'
        const headers = new Headers(init?.headers)
        calls.push({ method, url: url.pathname, body: init?.body ? String(init.body) : undefined })
        const json = (data: unknown, status = 200) => Response.json(data, { status })
        if (url.origin === 'https://kv.test') {
            const [command, key, value, ...flags] = JSON.parse(String(init?.body)) as string[]
            const hash = (): Record<string, string> => JSON.parse(kv.get(key) ?? '{}')
            if (command === 'HGET') return json({ result: hash()[value!] ?? null })
            if (command === 'HSET') return kv.set(key, JSON.stringify({ ...hash(), [value!]: flags[0]! })), json({ result: 1 })
            if (command === 'HSETNX') return value! in hash() ? json({ result: 0 }) : (kv.set(key, JSON.stringify({ ...hash(), [value!]: flags[0]! })), json({ result: 1 }))
            if (command === 'HDEL') {
                const next = hash()
                delete next[value!]
                kv.set(key, JSON.stringify(next))
                return json({ result: 1 })
            }
            if (command === 'HGETALL') return json({ result: Object.entries(hash()).flat() })
            if (command === 'GET') return json({ result: kv.get(key) ?? null })
            if (command === 'DEL') return json({ result: Number(kv.delete(key)) })
            if (flags.includes('NX') && kv.has(key)) return json({ result: null })
            kv.set(key, value)
            return json({ result: 'OK' })
        }
        if (url.origin === 'https://api.stripe.com') {
            const form = new URLSearchParams(String(init?.body ?? ''))
            if (url.pathname.startsWith('/v1/prices/')) {
                const id = url.pathname.split('/').pop()!
                if (badPrice && id === 'price_large') return json({ error: { message: 'No such price' } }, 404)
                if (id === 'price_credits_small') return json({ id, unit_amount: 1500, currency: 'usd', active: true, metadata: { crewCubedCredits: '1000' } })
                if (id === 'price_credits_big') return json({ id, unit_amount: 60000, currency: 'usd', active: true, metadata: { crewCubedCredits: '100000' } })
                return json({ id, unit_amount: { price_medium: 3000, price_large: 9000 }[id] ?? null, currency: 'usd', active: true })
            }
            if (url.pathname === '/v1/checkout/sessions' && method === 'GET') {
                const session = sessions.get(url.searchParams.get('subscription') ?? '')
                return json({ data: session ? [session] : [] })
            }
            if (url.pathname === '/v1/checkout/sessions/cs_plan') return json({ customer: 'cus_plan' })
            if (url.pathname === '/v1/checkout/sessions') {
                state.checkouts += 1
                return json({ id: `cs_${state.checkouts}`, url: `https://checkout.stripe.com/c/pay/cs_${state.checkouts}` })
            }
            if (url.pathname === '/v1/billing_portal/sessions') return json({ url: 'https://billing.stripe.test/p' })
            const subId = url.pathname.split('/').pop()!
            const current = subs.get(subId)
            if (!current) return json({ error: { message: 'none' } }, 404)
            if (method === 'GET') return json(current)
            if (state.stripeFails > 0) {
                state.stripeFails -= 1
                return json({ error: { message: 'down' } }, 500)
            }
            state.keys.push(headers.get('idempotency-key') ?? '')
            if (state.declines > 0) {
                state.declines -= 1
                return json({ ...current, pending_update: { expires_at: 1 } })
            }
            let items = [...current.items.data]
            for (let index = 0; form.has(`items[${index}][id]`) || form.has(`items[${index}][price]`); index++) {
                if (form.get(`items[${index}][deleted]`) === 'true') items = items.filter(each => each.id !== form.get(`items[${index}][id]`))
                else if (form.has(`items[${index}][price]`)) items.push(item(form.get(`items[${index}][price]`)!))
            }
            const next = { ...current, items: { data: items }, cancel_at_period_end: form.has('cancel_at_period_end') ? form.get('cancel_at_period_end') === 'true' : current.cancel_at_period_end }
            subs.set(subId, next)
            return json(next)
        }
        if (url.pathname === '/api/v1/me') return json({ user: { id: 'u', email: null, name: null, avatarUrl: null }, workspace: { id: 7, name: 'W', iconUrl: null, plan: 'x', subscribed: true, role } })
        if (url.pathname === '/api/organization/v1/workspaces/7' && method === 'GET') return json({ id: 7, externalId: [...externalIds].find(([, id]) => id === 7)?.[0] ?? null, status: 'active', machineSize: state.machineSize, credit: { usedMicros: 0, leftMicros: 2_500_000, given: true } })
        if (url.pathname === '/api/organization/v1/workspaces' && method === 'GET') {
            const externalId = url.searchParams.get('externalId') ?? ''
            const id = externalIds.get(externalId)
            return json({ data: id === undefined ? [] : [{ id, externalId }], nextCursor: null })
        }
        if (url.pathname === '/api/organization/v1/workspaces/900/coworkers') return json({ agents: [{ id: 'agt_scott', name: 'Scott', description: null }, { id: 'agt_chief', name: 'Chief', description: null }] })
        if (url.pathname === '/api/organization/v1/workspaces/900/tools/send_message') {
            if (state.chiefFails > 0) {
                state.chiefFails--
                return json({ error: { message: 'This workspace has no Chief of Staff: talk to one of its coworkers instead.' } }, 400)
            }
            return json({ content: [{ type: 'text', text: 'ok' }] })
        }
        if (url.pathname === '/api/organization/v1/credit') return json({ balanceMicros: state.reserveMicros, movements: [], nextCursor: null })
        if (url.pathname === '/api/organization/v1/workspaces/7/credit/take-back') {
            if (headers.get('authorization') !== 'Bearer rko_owner') return json({ error: { code: 'forbidden', message: 'wrong key' } }, 403)
            const change = JSON.parse(String(init?.body)) as { credits: number; requestId: string }
            const seen = state.takenBack.find(each => each.requestId === change.requestId)
            const moved = seen ? seen.credits : Math.min(change.credits, state.unspentCredits)
            if (!seen) {
                state.takenBack.push({ credits: moved, requestId: change.requestId })
                state.unspentCredits -= moved
            }
            return json({ micros: moved * 10_000, balanceMicros: state.reserveMicros })
        }
        if (url.pathname === '/api/organization/v1/workspaces/7/credit') {
            if (headers.get('authorization') !== 'Bearer rko_owner') return json({ error: { code: 'forbidden', message: 'wrong key' } }, 403)
            if (state.allocationFails > 0) {
                state.allocationFails -= 1
                return json({ error: { code: 'organizationCreditInsufficient', message: 'reserve too low' } }, 409)
            }
            const change = JSON.parse(String(init?.body)) as { credits: number; requestId: string }
            // The hub's own top-up failed: it answers this id the same from then on.
            if (dead.has(change.requestId) || dead.size < spentIds) return dead.add(change.requestId), json({ error: { code: 'refused', reason: 'organizationCreditFailed', message: 'x' } }, 422)
            if (!state.allocations.some(each => each.requestId === change.requestId)) state.allocations.push(change)
            return json({ balanceMicros: state.reserveMicros })
        }
        if (url.pathname === '/api/organization/v1/workspaces/7/resize') {
            if (headers.get('authorization') !== 'Bearer rko_owner') return json({ error: { code: 'forbidden', message: 'owner keys only' } }, 403)
            const size = JSON.parse(String(init?.body)).size
            if (tooFull && size === 'small') return json({ error: { code: 'refused', message: 'too big', reason: 'machineDataTooBig' } }, 422)
            state.resizes.push(size)
            state.machineSize = size
            return json({})
        }
        return json({ error: 'unexpected' }, 500)
    }) as typeof fetch
    return { send, calls, kv, subs, state, sessions, externalIds }
}

const req = (method: string, path: string, body?: unknown) =>
    new Request(`https://service.test${path}`, { method, headers: { authorization: 'Bearer user-token', 'x-workspace-id': '7', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })

// The Crew Cubed pay page an app opens: what it says, and where its button leads.
async function followPay(w: ReturnType<typeof world>, url: string) {
    expect(url).toMatch(/^https:\/\/service\.crewcubed\.com\/v1\/pay\/[0-9a-f-]{36}$/)
    const html = await (await handle(new Request(url), ENV, w.send)).text()
    return { html, target: html.match(/class="pay" href="([^"]+)"/)?.[1] ?? null }
}

const choice = (machineSize: string) => ({ machineSize, proApps: { whatsapp: 0, linkedin: 0, slack: 0 } })

async function signedEvent(event: unknown, secret = 'whsec_test', at = Math.floor(Date.now() / 1000)) {
    const raw = JSON.stringify(event)
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    const mac = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${at}.${raw}`)))].map(b => b.toString(16).padStart(2, '0')).join('')
    return new Request('https://service.test/v1/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': `t=${at},v1=${mac}` }, body: raw })
}

const subscriptionEvent = (id: string, type = 'customer.subscription.updated') => ({ id: `evt_${id}`, type, data: { object: { object: 'subscription', id } } })

async function deliver(w: ReturnType<typeof world>, subscription: Sub, type?: string) {
    w.subs.set(subscription.id, subscription)
    return handle(await signedEvent(subscriptionEvent(subscription.id, type)), ENV, w.send)
}

const updates = (w: ReturnType<typeof world>) => w.calls.filter(call => call.method === 'POST' && call.url.startsWith('/v1/subscriptions/')).map(call => new URLSearchParams(call.body))

describe('Stripe helpers', () => {
    it('encodes nested form fields the way Stripe reads them', () => {
        expect(stripeForm({ items: [{ price: 'p', quantity: 2 }], metadata: { crewCubedWorkspaceId: '7' }, skip: undefined }).toString()).toBe('items%5B0%5D%5Bprice%5D=p&items%5B0%5D%5Bquantity%5D=2&metadata%5BcrewCubedWorkspaceId%5D=7')
    })

    it('accepts a fresh signature and refuses a wrong or stale one', async () => {
        const now = 1_800_000_000
        const good = (await signedEvent({ a: 1 }, 'whsec_test', now)).headers.get('stripe-signature')
        expect(await verifyStripeSignature('{"a":1}', good, 'whsec_test', now)).toBe(true)
        expect(await verifyStripeSignature('{"a":2}', good, 'whsec_test', now)).toBe(false)
        expect(await verifyStripeSignature('{"a":1}', good, 'whsec_other', now)).toBe(false)
        expect(await verifyStripeSignature('{"a":1}', good, 'whsec_test', now + 600)).toBe(false)
        expect(await verifyStripeSignature('{"a":1}', null, 'whsec_test', now)).toBe(false)
    })
})

describe('GET /v1/upgrades', () => {
    it('shows a member the machine prices from Stripe, Pro apps not on sale, and that only an admin may change it', async () => {
        const w = world({ role: 'member' })
        const view = await (await handle(req('GET', '/v1/upgrades'), ENV, w.send)).json()
        expect(view).toMatchObject({ forSale: true, status: 'none', canChange: false, endsAtPeriodEnd: false, running: { machineSize: 'small' }, paid: choice('small') })
        expect(view.offer.machines.map((m: { size: string; unitCents: number | null }) => [m.size, m.unitCents])).toEqual([['small', 0], ['medium', 3000], ['large', 9000]])
        expect(view.offer.proApps.every((line: { unitCents: number | null }) => line.unitCents === null)).toBe(true)
    })

    it('sells no machine without an owner key, and survives a price id Stripe does not know', async () => {
        const noKey = await (await handle(req('GET', '/v1/upgrades'), { ...ENV, ORG_KEY_BILLING: undefined }, world().send)).json()
        expect(noKey.forSale).toBe(false)
        const bad = await (await handle(req('GET', '/v1/upgrades'), ENV, world({ badPrice: true }).send)).json()
        expect(bad.offer.machines.map((m: { unitCents: number | null }) => m.unitCents)).toEqual([0, 3000, null])
    })

    it('refuses a live Stripe key until UPGRADES_LIVE is on', async () => {
        const w = world()
        expect((await handle(req('GET', '/v1/upgrades'), { ...ENV, STRIPE_UPGRADES_KEY: 'rk_live_x' }, w.send)).status).toBe(503)
        expect(w.calls.some(call => call.url.startsWith('/v1/prices'))).toBe(false)
    })
})

describe('POST /v1/upgrades', () => {
    it('refuses a member with notAdmin, before Stripe', async () => {
        const w = world({ role: 'member' })
        const res = await handle(req('POST', '/v1/upgrades', choice('medium')), ENV, w.send)
        expect(res.status).toBe(403)
        expect((await res.json()).error.code).toBe('notAdmin')
        expect(w.state.checkouts).toBe(0)
    })

    it('refuses Pro app places: not on sale in v1', async () => {
        const res = await handle(req('POST', '/v1/upgrades', { machineSize: 'small', proApps: { whatsapp: 1, linkedin: 0, slack: 0 } }), ENV, world().send)
        expect((await res.json()).error.code).toBe('notForSale')
    })

    it('opens one hosted Checkout per workspace, tagged with it, and hands the same one to a second tap', async () => {
        const w = world()
        const first = await (await handle(req('POST', '/v1/upgrades', choice('medium')), ENV, w.send)).json()
        const second = await (await handle(req('POST', '/v1/upgrades', choice('large')), ENV, w.send)).json()
        const firstPage = await followPay(w, first.url)
        const secondPage = await followPay(w, second.url)
        expect(firstPage.target).toBe('https://checkout.stripe.com/c/pay/cs_1')
        expect(secondPage.target).toBe('https://checkout.stripe.com/c/pay/cs_1')
        expect(firstPage.html).toContain('Medium machine, $30.00 a month')
        expect(secondPage.html).toContain('Medium machine, $30.00 a month')
        expect(w.state.checkouts).toBe(1)
        const form = new URLSearchParams(w.calls.find(call => call.url === '/v1/checkout/sessions')!.body)
        expect(form.get('subscription_data[metadata][crewCubedWorkspaceId]')).toBe('7')
        expect(form.get('line_items[0][price]')).toBe('price_medium')
        expect(form.get('success_url')).toBe('https://crewcubed.com/app?from=upgrades&upgrades=paid')
        expect(w.state.machineSize).toBe('small')
    })

    it('charges a bigger machine at once, then grows it with the owner key', async () => {
        const w = world({ machineSize: 'medium' })
        await deliver(w, sub('price_medium'))
        const res = await handle(req('POST', '/v1/upgrades', choice('large')), ENV, w.send)
        expect(updates(w)[0].get('proration_behavior')).toBe('always_invoice')
        expect(updates(w)[0].get('payment_behavior')).toBe('pending_if_incomplete')
        expect(w.state.machineSize).toBe('large')
        expect((await res.json()).view).toMatchObject({ status: 'active', paid: { machineSize: 'large' } })
    })

    it('keeps everything as it was when the card declines, and a retry with a new card goes through', async () => {
        const w = world({ machineSize: 'medium', declines: 1 })
        await deliver(w, sub('price_medium'))
        const declined = await handle(req('POST', '/v1/upgrades', choice('large')), ENV, w.send)
        expect(declined.status).toBe(402)
        expect((await declined.json()).error.code).toBe('paymentDeclined')
        expect(w.state.machineSize).toBe('medium')
        expect((await handle(req('POST', '/v1/upgrades', choice('large')), ENV, w.send)).status).toBe(200)
        expect(w.state.machineSize).toBe('large')
        expect(new Set(w.state.keys).size).toBe(2)
    })

    it('makes a smaller machine cheaper from the next invoice, with no refund, and keeps the size until then', async () => {
        const w = world({ machineSize: 'large' })
        await deliver(w, sub('price_large'))
        const view = await (await handle(req('POST', '/v1/upgrades', choice('medium')), ENV, w.send)).json()
        expect(updates(w)[0].get('proration_behavior')).toBe('none')
        expect(w.state.resizes).toEqual([])
        expect(view.view).toMatchObject({ status: 'active', paid: choice('medium'), scheduled: { machineSize: 'medium', at: new Date(1_900_000_000 * 1000).toISOString() } })
        // The period ended: the next look brings the machine down.
        const record = JSON.parse(w.kv.get('upgrades:v1:7')!)
        w.kv.set('upgrades:v1:7', JSON.stringify({ ...record, holdUntil: new Date(Date.now() - 1000).toISOString() }))
        const after = await (await handle(req('GET', '/v1/upgrades'), ENV, w.send)).json()
        expect(w.state.resizes).toEqual(['medium'])
        expect(after).toMatchObject({ status: 'active', scheduled: null, running: { machineSize: 'medium' } })
    })

    it('takes every upgrade off as a cancel at period end, and a later change undoes it', async () => {
        const w = world({ machineSize: 'medium', tooFull: true })
        await deliver(w, sub('price_medium'))
        const off = await (await handle(req('POST', '/v1/upgrades', choice('small')), ENV, w.send)).json()
        expect(updates(w)[0].get('cancel_at_period_end')).toBe('true')
        expect(off.view).toMatchObject({ endsAtPeriodEnd: true, paid: { machineSize: 'medium' } })
        expect(w.state.machineSize).toBe('medium')
        const back = await (await handle(req('POST', '/v1/upgrades', choice('medium')), ENV, w.send)).json()
        expect(back.view.endsAtPeriodEnd).toBe(false)
    })

    it('refuses a second change while one is on its way', async () => {
        const w = world({ machineSize: 'medium' })
        await deliver(w, sub('price_medium'))
        w.kv.set('upgrades:v1:lock:7', '1')
        expect((await (await handle(req('POST', '/v1/upgrades', choice('large')), ENV, w.send)).json()).error.code).toBe('upgradeInProgress')
    })
})

describe('Stripe webhook', () => {
    it('refuses a bad signature', async () => {
        const res = await handle(new Request('https://service.test/v1/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': 't=1,v1=00' }, body: '{}' }), ENV, world().send)
        expect(res.status).toBe(400)
    })

    it('applies a paid Checkout, even while the service is paused for writes', async () => {
        const w = world()
        w.subs.set('sub_1', sub('price_medium'))
        const res = await handle(await signedEvent({ id: 'evt', type: 'checkout.session.completed', data: { object: { object: 'checkout.session', subscription: 'sub_1' } } }), { ...ENV, SERVICE_PAUSED: 'writes' }, w.send)
        expect(res.status).toBe(200)
        expect(w.state.machineSize).toBe('medium')
    })

    it('brings a cancelled workspace back to Small, and answers 200 when the hub will not shrink it', async () => {
        const w = world({ machineSize: 'large' })
        await deliver(w, sub('price_large'))
        expect((await deliver(w, sub('price_large', { status: 'canceled' }), 'customer.subscription.deleted')).status).toBe(200)
        expect(w.state.machineSize).toBe('small')
        const full = world({ machineSize: 'large', tooFull: true })
        await deliver(full, sub('price_large'))
        expect((await deliver(full, sub('price_large', { status: 'canceled' }))).status).toBe(200)
        expect(full.state.machineSize).toBe('large')
    })

    it('ignores a second subscription while the one on record is active', async () => {
        const w = world({ machineSize: 'large' })
        await deliver(w, sub('price_large'))
        await deliver(w, sub('price_medium', { id: 'sub_2', status: 'canceled' }), 'customer.subscription.deleted')
        expect(w.state.machineSize).toBe('large')
    })

    it('keeps a renewed workspace on its size from invoice.paid, which names the subscription under parent', async () => {
        const w = world()
        w.subs.set('sub_1', sub('price_large', { id: 'sub_1' }))
        const event = { id: 'evt_inv', type: 'invoice.paid', data: { object: { object: 'invoice', parent: { type: 'subscription_details', subscription_details: { subscription: 'sub_1' } } } } }
        expect((await handle(await signedEvent(event), ENV, w.send)).status).toBe(200)
        expect(w.state.machineSize).toBe('large')
    })

    it('ignores a subscription of another brand on the same Stripe account', async () => {
        const w = world()
        await deliver(w, sub('price_other', { metadata: {} }))
        expect(w.kv.size).toBe(0)
    })
})

const creditsSession = (over: Record<string, unknown> = {}) => ({
    id: 'evt_cs',
    type: 'checkout.session.completed',
    data: { object: { object: 'checkout.session', id: 'cs_credits_1', mode: 'payment', payment_status: 'paid', subscription: null, metadata: { crewCubedWorkspaceId: '7', crewCubedKind: 'credits', crewCubedCredits: '1000' }, ...over } },
})

describe('AI credits', () => {
    const allPacks = [
        { priceId: 'price_credits_small', credits: 1000, cents: 1500 },
        { priceId: 'price_credits_big', credits: 100000, cents: 60000 },
    ]

    it('lists every pack, whatever the reserve holds, with what the workspace has left', async () => {
        const view = await (await handle(req('GET', '/v1/upgrades'), ENV, world({ role: 'member' }).send)).json()
        expect(view.credits).toEqual({ left: 250, packs: allPacks, owed: 0 })
        expect((await (await handle(req('GET', '/v1/upgrades'), ENV, world({ reserveMicros: 0 }).send)).json()).credits.packs).toEqual(allPacks)
    })

    it('sells no credits without the owner key', async () => {
        expect((await (await handle(req('GET', '/v1/upgrades'), { ...ENV, ORG_KEY_BILLING: undefined }, world().send)).json()).credits.packs).toEqual([])
    })

    it('opens a one-time checkout for an admin, and refuses a member or a pack not on sale', async () => {
        const w = world()
        const answer = await (await handle(req('POST', '/v1/upgrades/credits', { priceId: 'price_credits_small' }), ENV, w.send)).json()
        const pay = await followPay(w, answer.url)
        expect(pay.target).toBe('https://checkout.stripe.com/c/pay/cs_1')
        expect(pay.html).toContain('1,000 AI credits, $15.00 once')
        const form = new URLSearchParams(w.calls.find(call => call.url === '/v1/checkout/sessions')!.body)
        expect(form.get('mode')).toBe('payment')
        expect(form.get('metadata[crewCubedCredits]')).toBe('1000')
        expect(form.get('metadata[crewCubedKind]')).toBe('credits')
        expect((await handle(req('POST', '/v1/upgrades/credits', { priceId: 'price_credits_small' }), ENV, world({ role: 'member' }).send)).status).toBe(403)
        expect((await (await handle(req('POST', '/v1/upgrades/credits', { priceId: 'price_unknown' }), ENV, w.send)).json()).error.code).toBe('notForSale')
    })

    it('moves paid credits into the workspace once, however often Stripe says so', async () => {
        const w = world()
        expect((await handle(await signedEvent(creditsSession()), ENV, w.send)).status).toBe(200)
        expect((await handle(await signedEvent(creditsSession()), ENV, w.send)).status).toBe(200)
        expect(w.state.allocations).toHaveLength(1)
        expect(w.state.allocations[0]!.credits).toBe(1000)
        expect(w.state.allocations[0]!.requestId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    })

    it('waits for an unpaid session, and keeps credits owed until the hub can move them', async () => {
        const w = world({ allocationFails: 1 })
        await handle(await signedEvent(creditsSession({ payment_status: 'unpaid' })), ENV, w.send)
        expect(w.calls.some(call => call.url.endsWith('/credit'))).toBe(false)
        expect((await handle(await signedEvent(creditsSession()), ENV, w.send)).status).toBe(200)
        expect(w.state.allocations).toHaveLength(0)
        const view = await (await handle(req('GET', '/v1/upgrades'), ENV, w.send)).json()
        expect(view.credits.owed).toBe(0)
        expect(w.state.allocations).toHaveLength(1)
    })
})

describe('Back from Stripe', () => {
    const phone = { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)' }
    const returned = async (query: string, headers: Record<string, string> = {}) => (await handle(new Request(`https://service.crewcubed.com/v1/returned${query}`, { headers }), ENV, world().send)).text()

    it('says how the payment went, and offers the app on a phone only', async () => {
        const paid = await returned('?upgrades=paid', phone)
        expect(paid).toContain('Payment done')
        expect(paid).toContain('href="crewcubed://settings/upgrades"')
        expect(await returned('?credits=paid')).toContain('AI credits are added')
        expect(await returned('?upgrades=cancelled')).toContain('nothing was charged')
        expect(await returned('?upgrades=paid')).not.toContain('crewcubed://')
        expect(await returned('')).toContain('All done here')
    })

    it("sends Stripe back to it when no return address is set", async () => {
        const w = world()
        const { UPGRADES_RETURN_URL: _unset, ...env } = ENV
        await handle(req('POST', '/v1/upgrades', choice('medium')), { ...env, SERVICE_ORIGIN: 'https://service.crewcubed.com/' }, w.send)
        const form = new URLSearchParams(w.calls.find(call => call.url === '/v1/checkout/sessions')!.body)
        expect(form.get('success_url')).toBe('https://service.crewcubed.com/v1/returned?upgrades=paid')
        expect(form.get('cancel_url')).toBe('https://service.crewcubed.com/v1/returned?upgrades=cancelled')
    })
})

describe('Pay page', () => {
    it('explains where upgrades live, and says an unknown or old link has expired', async () => {
        const w = world()
        expect(await (await handle(new Request('https://service.crewcubed.com/v1/pay'), ENV, w.send)).text()).toContain('next to Templates or in Settings')
        const old = await handle(new Request('https://service.crewcubed.com/v1/pay/00000000-0000-0000-0000-000000000000'), ENV, w.send)
        expect(await old.text()).toContain('This payment link has expired')
        expect(old.headers.get('x-frame-options')).toBe('DENY')
    })

    it("sends the desktop's payment window straight on to Stripe, and an expired link nowhere", async () => {
        const w = world()
        const { url } = await (await handle(req('POST', '/v1/upgrades', choice('medium')), ENV, w.send)).json()
        const go = await handle(new Request(`${url}?go=1`), ENV, w.send)
        expect(go.status).toBe(303)
        expect(go.headers.get('location')).toBe('https://checkout.stripe.com/c/pay/cs_1')
        const old = await handle(new Request('https://service.crewcubed.com/v1/pay/00000000-0000-0000-0000-000000000000?go=1'), ENV, w.send)
        expect(old.status).toBe(200)
        expect(await old.text()).toContain('This payment link has expired')
        expect(await (await handle(new Request('https://service.crewcubed.com/v1/pay'), ENV, w.send)).text()).toContain('in the sidebar under Templates')
    })
})

describe('When the hub refuses after payment', () => {
    const sweep = (w: ReturnType<typeof world>, secret = 'cron-secret') => handle(new Request('https://service.test/v1/upgrades/sweep', { method: 'POST', headers: { authorization: `Bearer ${secret}` } }), ENV, w.send)
    const chief = (w: ReturnType<typeof world>) => w.calls.filter(call => call.url === '/api/organization/v1/workspaces/900/tools/send_message')

    it('runs only with the scheduler secret', async () => {
        expect((await sweep(world(), 'wrong')).status).toBe(401)
    })

    it('tells Jason at once when paid credits cannot move, again after a day, and no more', async () => {
        const w = world({ allocationFails: 100, reserveMicros: 1_000_000_000 })
        await handle(await signedEvent(creditsSession()), ENV, w.send)
        await sweep(w)
        expect(chief(w)).toHaveLength(1)
        expect(JSON.parse(chief(w)[0]!.body!).message).toContain('is owed 1,000 AI credits that could not be moved yet')
        const key = 'upgrades:v1:problems'
        const problems = JSON.parse(w.kv.get(key)!) as Record<string, string>
        const aged = { ...JSON.parse(problems['7:credits']!), since: Date.now() - 25 * 60 * 60 * 1000 }
        w.kv.set(key, JSON.stringify({ ...problems, '7:credits': JSON.stringify(aged) }))
        await sweep(w)
        await sweep(w)
        expect(chief(w)).toHaveLength(2)
        expect(JSON.parse(chief(w)[1]!.body!)).toMatchObject({ agentId: 'agt_chief' })
        expect(JSON.parse(chief(w)[1]!.body!).message).toContain('Workspace 7 still has not got AI credits')
    })

    it('tries the first alert again on the next sweep when Chief could not pass it on', async () => {
        const w = world({ allocationFails: 100, reserveMicros: 1_000_000_000, chiefFails: 1 })
        await handle(await signedEvent(creditsSession()), ENV, w.send)
        expect(chief(w)).toHaveLength(1)
        await sweep(w)
        await sweep(w)
        expect(chief(w)).toHaveLength(2)
        expect(JSON.parse(chief(w)[1]!.body!).message).toContain('is owed 1,000 AI credits that could not be moved yet')
    })

    const refunded = (amountRefunded: number, over: Record<string, unknown> = {}) => ({
        id: `evt_refund_${amountRefunded}`,
        type: 'charge.refunded',
        data: { object: { object: 'charge', id: 'ch_credits_1', amount: 1500, amount_refunded: amountRefunded, metadata: { crewCubedWorkspaceId: '7', crewCubedKind: 'credits', crewCubedCredits: '1000' }, ...over } },
    })

    it('takes the refunded share of a credit pack back to the reserve, once however often Stripe says so', async () => {
        const w = world()
        expect((await handle(await signedEvent(refunded(750)), ENV, w.send)).status).toBe(200)
        await handle(await signedEvent(refunded(750)), ENV, w.send)
        expect(w.state.takenBack.map(each => each.credits)).toEqual([500])
        await handle(await signedEvent(refunded(1500)), ENV, w.send)
        expect(w.state.takenBack.map(each => each.credits)).toEqual([500, 500])
        expect(chief(w)).toHaveLength(0)
    })

    it('tells Jason how many refunded credits had already been used', async () => {
        const w = world({ unspentCredits: 400 })
        await handle(await signedEvent(refunded(1500)), ENV, w.send)
        expect(w.state.takenBack.map(each => each.credits)).toEqual([400])
        expect(JSON.parse(chief(w)[0]!.body!).message).toContain('refunded for 1,000 AI credits; 400 came back to the reserve and 600 had already been used')
    })

    it('leaves a refund of anything else alone', async () => {
        const w = world()
        await handle(await signedEvent(refunded(2900, { metadata: {} })), ENV, w.send)
        expect(w.state.takenBack).toHaveLength(0)
    })

    it('clears the problem once the credits move', async () => {
        const w = world({ allocationFails: 1 })
        await handle(await signedEvent(creditsSession()), ENV, w.send)
        expect(JSON.parse(w.kv.get('upgrades:v1:problems') ?? '{}')['7:credits']).toBeDefined()
        expect(await (await sweep(w)).json()).toEqual({ problems: 0 })
        expect(w.state.allocations).toHaveLength(1)
    })

    it('tells Jason once a day when the reserve is under the buffer', async () => {
        const w = world({ reserveMicros: 0 })
        await sweep(w)
        await sweep(w)
        expect(chief(w)).toHaveLength(1)
        expect(JSON.parse(chief(w)[0]!.body!).message).toContain('reserve is down to 0 credits')
    })

    it('tries the reserve alert again at the next sweep when Chief could not pass it on', async () => {
        const w = world({ reserveMicros: 0, chiefFails: 1 })
        await sweep(w)
        await sweep(w)
        await sweep(w)
        expect(chief(w)).toHaveLength(2)
        expect(JSON.parse(chief(w)[1]!.body!).message).toContain('reserve is down to 0 credits')
    })
})

describe('the Crew Cubed plan ends', () => {
    const MACHINE_ENDS = 1_900_000_000
    const DAY = 86_400
    const plan = (over: Partial<Sub> = {}): Sub => ({ ...sub('price_plan'), id: 'sub_plan', metadata: {}, ...over })

    // Workspace 7 on Medium, made by Chief with the plan's Checkout id.
    async function onMedium({ link = 'plink_plan', linked = true, chiefFails = 0 } = {}) {
        const w = world({ chiefFails })
        w.sessions.set('sub_plan', { id: 'cs_plan', payment_link: link })
        if (linked) w.externalIds.set('cs_plan', 7)
        await deliver(w, sub('price_medium'))
        expect(w.state.machineSize).toBe('medium')
        return w
    }
    const machineCancels = (w: ReturnType<typeof world>) => w.subs.get('sub_1')!.cancel_at_period_end === true
    const chiefTold = (w: ReturnType<typeof world>) => w.calls.filter(call => call.url.endsWith('/tools/send_message')).length

    it('stops the machine renewing once the plan is cancelled, and keeps it until its paid month is over', async () => {
        const w = await onMedium()
        expect((await deliver(w, plan({ cancel_at_period_end: true }))).status).toBe(200)
        expect(machineCancels(w)).toBe(true)
        expect(w.state.machineSize).toBe('medium')
        expect(await (await handle(req('GET', '/v1/upgrades'), ENV, w.send)).json()).toMatchObject({ endsAtPeriodEnd: true, status: 'active' })
        await deliver(w, { ...w.subs.get('sub_1')!, status: 'canceled' }, 'customer.subscription.deleted')
        expect(w.state.machineSize).toBe('small')
    })

    it('reads a cancel that Stripe gives as a date', async () => {
        const w = await onMedium()
        await deliver(w, plan({ cancel_at: MACHINE_ENDS - DAY }))
        expect(machineCancels(w)).toBe(true)
    })

    it('lets a machine month that runs out before the plan renew, then stops it when the plan ends', async () => {
        const w = await onMedium()
        await deliver(w, plan({ cancel_at: MACHINE_ENDS + 5 * DAY }))
        expect(machineCancels(w)).toBe(false)
        await deliver(w, plan({ status: 'canceled' }), 'customer.subscription.deleted')
        expect(machineCancels(w)).toBe(true)
    })

    it('keeps the machine when the plan is kept after all, also after the machine sent its own event', async () => {
        const w = await onMedium()
        await deliver(w, plan({ cancel_at_period_end: true }))
        await deliver(w, w.subs.get('sub_1')!)
        await deliver(w, plan())
        expect(machineCancels(w)).toBe(false)
    })

    it('never undoes a cancel an admin chose, before or after the plan was cancelled', async () => {
        const before = await onMedium()
        await handle(req('POST', '/v1/upgrades', choice('small')), ENV, before.send)
        await deliver(before, plan({ cancel_at_period_end: true }))
        await deliver(before, plan())
        expect(machineCancels(before)).toBe(true)

        const after = await onMedium()
        await deliver(after, plan({ cancel_at_period_end: true }))
        await handle(req('POST', '/v1/upgrades', choice('small')), ENV, after.send)
        await deliver(after, plan())
        expect(machineCancels(after)).toBe(true)
    })

    it('changes nothing for a running plan, another brand, or a workspace with no bigger machine', async () => {
        const running = await onMedium()
        await deliver(running, plan())
        expect(updates(running)).toEqual([])

        const brand = await onMedium({ link: 'plink_other' })
        await deliver(brand, plan({ status: 'canceled' }), 'customer.subscription.deleted')
        expect(updates(brand)).toEqual([])
        expect(chiefTold(brand)).toBe(0)

        const small = world()
        small.sessions.set('sub_plan', { id: 'cs_plan', payment_link: 'plink_plan' })
        small.externalIds.set('cs_plan', 7)
        expect((await deliver(small, plan({ status: 'canceled' }), 'customer.subscription.deleted')).status).toBe(200)
        expect(updates(small)).toEqual([])
    })

    it('tells Jason once when no workspace carries the cancelled plan, and has Stripe try again if it could not', async () => {
        const w = await onMedium({ linked: false, chiefFails: 1 })
        await deliver(w, plan())
        expect(chiefTold(w)).toBe(0)
        const cancelled = () => deliver(w, plan({ cancel_at_period_end: true }))
        expect((await cancelled()).ok).toBe(false)
        expect((await cancelled()).status).toBe(200)
        expect((await deliver(w, plan({ status: 'canceled' }), 'customer.subscription.deleted')).status).toBe(200)
        expect(chiefTold(w)).toBe(2)
        expect(machineCancels(w)).toBe(false)
    })

    it('keeps the machine after all when Stripe failed the first time', async () => {
        const w = await onMedium()
        await deliver(w, plan({ cancel_at_period_end: true }))
        w.state.stripeFails = 1
        expect((await deliver(w, plan())).ok).toBe(false)
        expect(machineCancels(w)).toBe(true)
        expect((await deliver(w, plan())).status).toBe(200)
        expect(machineCancels(w)).toBe(false)
    })

    it('stops the machine after all when Stripe failed the first time', async () => {
        const w = await onMedium()
        w.state.stripeFails = 1
        expect((await deliver(w, plan({ cancel_at_period_end: true }))).ok).toBe(false)
        expect((await deliver(w, plan({ cancel_at_period_end: true }))).status).toBe(200)
        expect(machineCancels(w)).toBe(true)
    })

    it('sells or renews no bigger machine once the plan is cancelled, and does again when it is kept', async () => {
        const w = await onMedium()
        await deliver(w, plan({ status: 'canceled' }), 'customer.subscription.deleted')
        for (const size of ['medium', 'large']) {
            const refused = await handle(req('POST', '/v1/upgrades', choice(size)), ENV, w.send)
            expect(refused.status).toBe(409)
            expect((await refused.json()).error.message).toContain('Keep your plan first')
        }
        expect(machineCancels(w)).toBe(true)

        const none = world()
        none.sessions.set('sub_plan', { id: 'cs_plan', payment_link: 'plink_plan' })
        none.externalIds.set('cs_plan', 7)
        await deliver(none, plan({ cancel_at_period_end: true }))
        expect((await handle(req('POST', '/v1/upgrades', choice('medium')), ENV, none.send)).status).toBe(409)
        expect(none.state.checkouts).toBe(0)
        await deliver(none, plan())
        expect((await handle(req('POST', '/v1/upgrades', choice('medium')), ENV, none.send)).status).toBe(200)
    })

    it('leaves a machine cancelled by date alone, and does not restore it with the plan', async () => {
        const w = await onMedium()
        w.subs.set('sub_1', { ...w.subs.get('sub_1')!, cancel_at: MACHINE_ENDS - DAY })
        await deliver(w, plan({ cancel_at_period_end: true }))
        await deliver(w, plan())
        expect(updates(w)).toEqual([])
    })

    it('has Stripe send the event again while an admin change is on its way', async () => {
        const w = await onMedium()
        w.kv.set('upgrades:v1:lock:7', '1')
        expect((await deliver(w, plan({ cancel_at_period_end: true }))).ok).toBe(false)
        w.kv.delete('upgrades:v1:lock:7')
        expect((await deliver(w, plan({ cancel_at_period_end: true }))).status).toBe(200)
        expect(machineCancels(w)).toBe(true)
    })
})

describe('Settings → Billing', () => {
    const billing = (w: ReturnType<typeof world>, body: unknown) => handle(new Request('https://service.test/v1/upgrades/billing', { method: 'POST', headers: { authorization: 'Bearer t', 'x-workspace-id': '7', 'content-type': 'application/json' }, body: JSON.stringify(body) }), ENV, w.send)

    it("opens the plan's customer, and only when asked for the plan", async () => {
        const w = world()
        w.externalIds.set('cs_plan', 7)
        expect((await billing(w, { plan: true })).status).toBe(200)
        expect(w.calls.find(call => call.url === '/v1/billing_portal/sessions')?.body).toContain('customer=cus_plan')
        expect((await (await billing(w, {})).json()).error.code).toBe('notForSale')
    })

    it('says so when the workspace has neither a plan bought at Stripe nor upgrades', async () => {
        expect((await (await billing(world(), { plan: true })).json()).error.code).toBe('notForSale')
    })
})

describe('AI credits in the Crew Cubed plan', () => {
    const ON = { ...ENV, PLAN_MONTHLY_CREDITS: '500' }
    const HOUR = 60 * 60 * 1000
    const WAITING = 'upgrades:v1:plan-credits:waiting'
    const invoice = (id: string, billing_reason = 'subscription_cycle') => ({ id: `evt_${id}`, type: 'invoice.paid', data: { object: { object: 'invoice', id, billing_reason, parent: { subscription_details: { subscription: 'sub_plan' } } } } })
    const paid = async (w: ReturnType<typeof world>, event: unknown, env: Record<string, string> = ON) => handle(await signedEvent(event), env, w.send)
    const sweep = (w: ReturnType<typeof world>, env: Record<string, string> = ON) => handle(new Request('https://service.test/v1/upgrades/sweep', { method: 'POST', headers: { authorization: 'Bearer cron-secret' } }), env, w.send)
    const told = (w: ReturnType<typeof world>) => w.calls.filter(call => call.url.endsWith('/tools/send_message') && call.body?.includes('was paid a day ago')).length
    const waiting = (w: ReturnType<typeof world>) => JSON.parse(w.kv.get(WAITING) ?? '{}') as Record<string, string>
    const age = (w: ReturnType<typeof world>, id: string) => w.kv.set(WAITING, JSON.stringify({ ...waiting(w), [id]: JSON.stringify({ ...JSON.parse(waiting(w)[id]!), since: Date.now() - 25 * HOUR }) }))

    function bought({ link = 'plink_plan', made = true, checkout = true, ...over }: { link?: string; made?: boolean; checkout?: boolean; allocationFails?: number; spentIds?: number } = {}) {
        const w = world({ reserveMicros: 1_000_000_000, ...over })
        w.subs.set('sub_plan', { ...sub('price_plan'), id: 'sub_plan', metadata: {} })
        if (checkout) w.sessions.set('sub_plan', { id: 'cs_plan', payment_link: link })
        if (made) w.externalIds.set('cs_plan', 7)
        return w
    }

    it('gives a renewal its credits, once however often Stripe says so, and the next one too', async () => {
        const w = bought()
        for (const id of ['in_2', 'in_2', 'in_3']) expect((await paid(w, invoice(id))).status).toBe(200)
        expect(w.state.allocations.map(each => each.credits)).toEqual([500, 500])
    })

    it('keeps the first month until Chief has made the workspace, then gives it once', async () => {
        const w = bought({ made: false })
        await paid(w, invoice('in_1', 'subscription_create'))
        await sweep(w)
        expect(w.state.allocations).toEqual([])
        w.externalIds.set('cs_plan', 7)
        await sweep(w)
        await sweep(w)
        await paid(w, invoice('in_1', 'subscription_create'))
        expect(w.state.allocations).toEqual([{ credits: 500, requestId: await requestIdOf('plan:in_1') }])
        expect(waiting(w)).toEqual({})
    })

    const ready = (w: ReturnType<typeof world>, checkoutId: unknown) => handle(new Request('https://service.test/v1/plan-credits/ready', { method: 'POST', body: JSON.stringify({ checkoutId }) }), ON, w.send)

    it('gives the first month the moment the sign-up says the workspace is ready, once', async () => {
        const w = bought({ made: false })
        const id = 'cs_live_a1B2c3D4e5F6'
        w.sessions.set('sub_plan', { id, payment_link: 'plink_plan' })
        await paid(w, invoice('in_1', 'subscription_create'))
        await ready(w, id)
        expect(w.state.allocations).toEqual([])
        w.externalIds.set(id, 7)
        const before = w.calls.length
        expect((await ready(w, 'cs_live_somebodyElse')).status).toBe(200)
        // A month known to belong to another Checkout is not even looked up.
        expect(w.calls.slice(before).map(call => call.url)).toEqual(['/'])
        expect((await ready(w, id)).status).toBe(200)
        await ready(w, id)
        await sweep(w)
        expect(w.state.allocations.map(each => each.credits)).toEqual([500])
    })

    it('takes only a Checkout id', async () => {
        for (const id of ['', 'sub_plan', 7, 'cs_live_', undefined]) expect((await ready(bought(), id)).status).toBe(400)
    })

    it('waits when the Checkout does not name its subscription yet', async () => {
        const w = bought({ checkout: false })
        await paid(w, invoice('in_1', 'subscription_create'))
        w.sessions.set('sub_plan', { id: 'cs_plan', payment_link: 'plink_plan' })
        await sweep(w)
        expect(w.state.allocations).toHaveLength(1)
    })

    it('gives nothing to another brand, for another kind of invoice, or while switched off', async () => {
        const brand = bought({ link: 'plink_other' })
        await paid(brand, invoice('in_1', 'subscription_create'))
        expect([brand.state.allocations, waiting(brand)]).toEqual([[], {}])
        const change = bought()
        await paid(change, invoice('in_1', 'subscription_update'))
        await paid(change, invoice('in_2'), ENV)
        await paid(change, invoice('in_3'), { ...ENV, PLAN_MONTHLY_CREDITS: 'lots' })
        expect(change.state.allocations).toEqual([])
        // The bigger machine's own invoice.
        const machine = bought()
        machine.subs.set('sub_plan', { ...sub('price_medium'), id: 'sub_plan' })
        await paid(machine, invoice('in_1'))
        expect(machine.state.allocations).toEqual([])
    })

    it('owes a month the reserve cannot cover, and gives it later', async () => {
        const w = bought({ allocationFails: 1 })
        await paid(w, invoice('in_2'))
        expect(w.state.allocations).toEqual([])
        await sweep(w)
        expect(w.state.allocations.map(each => each.credits)).toEqual([500])
    })

    it('never asks under a new id after the hub failed itself, and has Jason look once', async () => {
        const w = bought({ spentIds: 1 })
        await paid(w, invoice('in_2'))
        await sweep(w)
        await sweep(w)
        expect(w.state.allocations).toEqual([])
        expect(w.calls.filter(call => call.url.endsWith('/tools/send_message') && call.body?.includes("balance first"))).toHaveLength(1)
        expect(JSON.parse(w.kv.get('upgrades:v1:credits-due:7')!)).toHaveProperty('plan:in_2')
    })

    it('does not give a month again when Stripe repeats it after the amount changed', async () => {
        const w = bought()
        await paid(w, invoice('in_2'))
        await paid(w, invoice('in_2'), { ...ENV, PLAN_MONTHLY_CREDITS: '600' })
        expect(w.state.allocations.map(each => each.credits)).toEqual([500])
    })

    it('keeps a month that came in while another was being moved', async () => {
        const w = bought({ allocationFails: 2 })
        await Promise.all([paid(w, invoice('in_2')), paid(w, invoice('in_3'))])
        await sweep(w)
        await sweep(w)
        expect(w.state.allocations).toHaveLength(2)
    })

    it('moves what the old list still owed', async () => {
        const w = bought()
        w.kv.set('upgrades:v1:credits-owed:7', JSON.stringify([{ sessionId: 'cs_old', credits: 1000 }]))
        await paid(w, invoice('in_2'))
        expect(w.state.allocations.map(each => each.credits).sort()).toEqual([1000, 500])
        expect(w.kv.has('upgrades:v1:credits-owed:7')).toBe(false)
    })

    it('gives waiting months though another workspace cannot be read', async () => {
        const w = bought()
        w.kv.set('upgrades:v1:problems', JSON.stringify({ '99:resize': JSON.stringify({ since: Date.now(), alerted: false, detail: 'x' }) }))
        w.kv.set('upgrades:v1:99', JSON.stringify({ subscriptionId: 'sub_x', status: 'active' }))
        w.kv.set(WAITING, JSON.stringify({ in_1: JSON.stringify({ planId: 'sub_plan', credits: 500, since: Date.now(), told: false }) }))
        expect((await sweep(w)).status).toBe(200)
        expect(w.state.allocations).toHaveLength(1)
    })

    it('tells Jason once after a day without a workspace, and still gives it when there is one', async () => {
        const w = bought({ made: false })
        await paid(w, invoice('in_1', 'subscription_create'))
        await sweep(w)
        expect(told(w)).toBe(0)
        age(w, 'in_1')
        await sweep(w)
        await sweep(w)
        expect(told(w)).toBe(1)
        w.externalIds.set('cs_plan', 7)
        await sweep(w)
        expect(w.state.allocations).toHaveLength(1)
    })

    it('forgets a subscription that never had a Checkout after a day', async () => {
        const w = bought({ checkout: false })
        await paid(w, invoice('in_1', 'subscription_create'))
        age(w, 'in_1')
        await sweep(w)
        expect([told(w), waiting(w)]).toEqual([0, {}])
    })
})
