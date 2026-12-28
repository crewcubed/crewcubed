import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CLOSING_OPERATIONS, HubFailed, HubNotFound } from './hub.js'
import { closedOf, endedAlready, KEPT_MS } from './plan-end.js'
import type { StripeSubscription } from './stripe.js'
import { followPlan, sweepUpgrades, type UpgradeDeps } from './upgrades.js'
import { noteWorkspace } from './workspace-kind.js'

const DAY = 24 * 60 * 60 * 1000
const PLAN = 'sub_plan'
const MACHINE = 'sub_machine'
const ENDS = Date.UTC(2027, 0, 27, 20)
const DURING = Date.UTC(2027, 0, 1)

type At = { status: string; machineSize: string; externalId: string | null; credits: number }

function world({ closing = true } = {}) {
    const store = new Map<string, string>()
    const workspaces = new Map<number, At>([[7, { status: 'active', machineSize: 'small', externalId: 'cs_plan', credits: 0 }]])
    const subs = new Map<string, StripeSubscription>()
    const told: string[] = []
    const calls: string[] = []
    // Operation, workspace and how often the hub refuses it.
    const refusals: { act: string; times: number; error: () => Error }[] = []
    const state = { chiefFails: 0, link: 'plink_plan' }
    const kv = async ([command, key, field, value, ...flags]: (string | number)[]): Promise<unknown> => {
        const hash = (): Record<string, string> => JSON.parse(store.get(String(key)) ?? '{}')
        const put = (next: object) => void store.set(String(key), JSON.stringify(next))
        if (command === 'GET') return store.get(String(key)) ?? null
        if (command === 'DEL') return Number(store.delete(String(key)))
        if (command === 'SET') {
            if ([value, ...flags].includes('NX') && store.has(String(key))) return null
            return store.set(String(key), String(field)), 'OK'
        }
        if (command === 'HGET') return hash()[String(field)] ?? null
        if (command === 'HGETALL') return Object.entries(hash()).flat()
        if (command === 'HSET' || command === 'HSETNX') return command === 'HSETNX' && String(field) in hash() ? 0 : (put({ ...hash(), [String(field)]: String(value) }), 1)
        const { [String(field)]: _, ...rest } = hash()
        return put(rest), 1
    }
    const hub = async (operation: string, input: { params?: Record<string, string | number>; query?: Record<string, string>; body?: unknown } = {}): Promise<unknown> => {
        const id = Number(input.params?.workspaceId)
        if (operation === 'listWorkspaces') return { data: [...workspaces].filter(([, at]) => at.externalId === input.query?.externalId).map(([each, at]) => ({ id: each, externalId: at.externalId })) }
        if (operation === 'listCoworkers') return { agents: [{ id: 'hq', name: 'Chief', description: null }] }
        if (operation === 'getCredit') return { balanceMicros: 1e12 }
        if (operation === 'runWorkspaceTool') {
            if (state.chiefFails-- > 0) throw new HubFailed(500, undefined, 'down')
            return told.push((input.body as { message: string }).message.match(/nothing else: "(.*)"$/)![1]!), {}
        }
        const act = `${operation} ${id}`
        if (operation !== 'getWorkspace') calls.push(act)
        const refusal = refusals.find(each => each.act === act && each.times > 0)
        if (refusal) throw ((refusal.times -= 1), refusal.error())
        const at = workspaces.get(id)
        if (!at) throw new HubNotFound({ error: { reason: 'workspaceNotFound' } })
        if (operation === 'archiveWorkspace') at.status = 'archived'
        if (operation === 'restoreWorkspace') at.status = 'active'
        if (at.status === 'archived' && ['resizeWorkspace', 'allocateCredit'].includes(operation)) throw new HubFailed(422, 'workspaceArchived', 'archived')
        if (operation === 'resizeWorkspace') at.machineSize = (input.body as { size: string }).size
        if (operation === 'allocateCredit') at.credits += (input.body as { credits: number }).credits
        return { id, ...at }
    }
    const deps = {
        kv,
        org: hub,
        billingOrg: hub,
        closingOrg: closing ? hub : null,
        stripe: {
            subscription: async (id: string) => subs.get(id),
            sessionOf: async (id: string) => (id === PLAN ? { id: 'cs_plan', payment_link: state.link } : null),
            updateSubscription: async (id: string, body: object) => (subs.set(id, { ...subs.get(id)!, ...body }), subs.get(id)),
        },
        prices: { medium: 'price_medium' },
        creditPrices: [],
        planLink: 'plink_plan',
        planCredits: 500,
        alertWorkspace: 900,
        signUp: null,
    } as unknown as UpgradeDeps
    const plan = (over: Partial<StripeSubscription> = {}) =>
        subs.set(PLAN, { id: PLAN, status: 'active', customer: 'cus', metadata: {}, items: { data: [{ id: 'si', price: { id: 'price_plan' }, current_period_end: ENDS / 1000 }] }, pending_update: null, ...over })
    const at = (now: number) => vi.setSystemTime(now)
    const event = (over: Partial<StripeSubscription> = {}) => (plan(over), followPlan(deps, PLAN))
    const sweep = (now: number) => (at(now), sweepUpgrades(deps, now))
    const records = () => Object.values(JSON.parse(store.get('upgrades:v1:plan-ends') ?? '{}') as Record<string, string>).map(raw => JSON.parse(raw))
    const refuse = (act: string, times = 1, error = () => new HubFailed(503, undefined, 'down') as Error) => refusals.push({ act, times, error })
    const acts = () => calls.filter(call => /^(archive|restore)/.test(call))
    const withPersonal = async () => {
        workspaces.set(8, { status: 'active', machineSize: 'small', externalId: 'cs_plan:personal', credits: 0 })
        await noteWorkspace(kv, 'cs_plan', 'work', 7)
        await noteWorkspace(kv, 'cs_plan', 'personal', 8)
    }
    return { store, kv, workspaces, subs, told, calls, state, deps, plan, at, event, sweep, records, refuse, acts, withPersonal }
}

const status = (w: ReturnType<typeof world>, id = 7) => w.workspaces.get(id)!.status

describe('a plan that ends closes its workspaces', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(DURING)
        vi.spyOn(console, 'error').mockImplementation(() => {})
        return () => void (vi.useRealTimers(), vi.restoreAllMocks())
    })

    it('does nothing at all while switched off', async () => {
        const w = world({ closing: false })
        await w.event({ cancel_at: ENDS / 1000 })
        await w.event({ status: 'canceled' })
        await w.sweep(ENDS + KEPT_MS * 2)
        expect(status(w)).toBe('active')
        expect([w.acts(), w.records(), w.told]).toEqual([[], [], []])
    })

    it('tells the date when it is cancelled, closes when Stripe ends it, and reminds after 30 days', async () => {
        const w = world()
        await w.event({ cancel_at: ENDS / 1000 })
        await w.event({ cancel_at: ENDS / 1000 })
        await w.sweep(DURING + DAY)
        expect(status(w)).toBe('active')
        expect(w.told).toEqual(['A customer cancelled their Crew Cubed plan. It ends on January 27, 2027, and workspace 7 will close then. Nothing is deleted.'])
        w.at(ENDS)
        await w.event({ status: 'canceled' })
        await w.event({ status: 'canceled' })
        expect(status(w)).toBe('archived')
        expect(w.told[1]).toBe('A Crew Cubed plan has ended, so workspace 7 is closed: nobody can open it and its crew has stopped. The data is kept, and I will remind you on February 26, 2027.')
        await w.sweep(ENDS + KEPT_MS - DAY)
        expect(w.told).toHaveLength(2)
        await w.sweep(ENDS + KEPT_MS)
        await w.sweep(ENDS + KEPT_MS + DAY)
        expect(w.told).toHaveLength(3)
        expect(w.told[2]).toBe('The 30 days are over for workspace 7, closed on January 27, 2027 when the plan ended. If you agree, delete it in the Rerun console. Nothing is deleted until you do.')
        expect(w.acts()).toEqual(['archiveWorkspace 7'])
    })

    it('never closes on a date alone, or while Stripe still tries the card', async () => {
        const w = world()
        await w.event({ cancel_at: ENDS / 1000 })
        await w.sweep(ENDS + DAY)
        await w.event({ status: 'past_due' })
        await w.sweep(ENDS + 2 * DAY)
        expect(w.acts()).toEqual([])
    })

    it('closes at the sweep when the last event never came', async () => {
        const w = world()
        await w.event({ cancel_at: ENDS / 1000 })
        w.plan({ status: 'canceled' })
        await w.sweep(ENDS + 60_000)
        expect(status(w)).toBe('archived')
    })

    it('says so when the plan is kept after all', async () => {
        const w = world()
        await w.event({ cancel_at: ENDS / 1000 })
        await w.event()
        expect(w.told[1]).toBe('The customer who cancelled is keeping their Crew Cubed plan. Nothing changes for workspace 7.')
        expect([w.records(), w.acts()]).toEqual([[], []])
    })

    it('leaves another brand and a workspace of no plan alone', async () => {
        const w = world()
        w.workspaces.set(9, { status: 'active', machineSize: 'small', externalId: null, credits: 0 })
        w.state.link = 'plink_other'
        await w.event({ status: 'canceled' })
        w.state.link = 'plink_plan'
        await w.event({ status: 'canceled' })
        expect(w.acts()).toEqual(['archiveWorkspace 7'])
    })

    it('tries a refused closing again, though the hub already shows it archived, and tells Jason once a day', async () => {
        const w = world()
        w.refuse('archiveWorkspace 7', 3)
        await w.event({ status: 'canceled' })
        w.workspaces.get(7)!.status = 'archived'
        await w.sweep(DURING + 1000)
        expect(w.told).toEqual(['Workspace 7 could not be closed, though its plan has ended (503 down). I keep trying every 15 minutes.'])
        await w.sweep(DURING + DAY)
        expect(w.told).toHaveLength(2)
        await w.sweep(DURING + DAY + 1000)
        expect(w.told[2]).toContain('is closed')
        expect(w.acts()).toHaveLength(4)
    })

    it('takes only the hub\'s own "no such workspace" for gone', async () => {
        const w = world()
        w.refuse('archiveWorkspace 7', 1, () => new HubNotFound('<html>'))
        await w.event({ status: 'canceled' })
        expect(w.told[0]).toContain('could not be closed')
        await w.sweep(DURING + 1000)
        expect(status(w)).toBe('archived')
    })

    it('passes a message on later when Chief could not', async () => {
        const w = world()
        w.state.chiefFails = 1
        await w.event({ cancel_at: ENDS / 1000 })
        expect(w.told).toEqual([])
        await w.sweep(DURING + 1000)
        expect(w.told[0]).toContain('It ends on January 27, 2027')
    })

    it('closes both workspaces of one plan, also when the pair was never written down', async () => {
        for (const noted of [true, false]) {
            const w = world()
            await w.withPersonal()
            if (!noted) w.store.delete('workspace-pairs:v1')
            await w.event({ status: 'canceled' })
            expect([status(w, 7), status(w, 8)]).toEqual(['archived', 'archived'])
            expect(w.told[0]).toContain('workspaces 7 and 8 are closed')
        }
    })

    it('keeps a closed one closed once, when Jason opens it by hand', async () => {
        const w = world()
        await w.event({ status: 'canceled' })
        w.workspaces.get(7)!.status = 'active'
        await w.event({ status: 'canceled' })
        await w.sweep(DURING + KEPT_MS)
        expect(status(w)).toBe('active')
        expect(w.told).toHaveLength(1)
        expect(w.records()).toEqual([])
    })
})

describe('a plan that is paid after all', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(DURING)
        vi.spyOn(console, 'error').mockImplementation(() => {})
        return () => void (vi.useRealTimers(), vi.restoreAllMocks())
    })

    it('opens both again', async () => {
        const w = world()
        await w.withPersonal()
        await w.event({ status: 'unpaid' })
        await w.event()
        expect([status(w, 7), status(w, 8)]).toEqual(['active', 'active'])
        expect(w.told.at(-1)).toBe('A Crew Cubed plan that had ended is paid again, so workspaces 7 and 8 are open again.')
        expect(w.records()).toEqual([])
    })

    it('keeps trying when the hub refuses, and never says to delete it', async () => {
        const w = world()
        await w.event({ status: 'unpaid' })
        w.refuse('restoreWorkspace 7', 3, () => new HubFailed(422, 'organizationWorkspaceLimit', 'full'))
        await w.event()
        expect(w.told.at(-1)).toContain('could not be opened again, though its plan is paid (422 organizationWorkspaceLimit)')
        await w.sweep(DURING + DAY / 2)
        await w.sweep(DURING + KEPT_MS + DAY)
        expect(w.told.join()).not.toContain('30 days are over')
        await w.sweep(DURING + KEPT_MS + DAY + 1000)
        expect(status(w)).toBe('active')
    })

    it('opens at the sweep when the event of the payment was lost, however late', async () => {
        const w = world()
        await w.event({ status: 'unpaid' })
        await w.sweep(DURING + KEPT_MS)
        expect(w.told.at(-1)).toContain('Cancel the plan in Stripe first')
        w.plan()
        await w.sweep(DURING + KEPT_MS + DAY)
        expect(status(w)).toBe('active')
    })

    it('says so when the workspace was deleted meanwhile', async () => {
        const w = world()
        await w.event({ status: 'unpaid' })
        w.workspaces.delete(7)
        w.workspaces.set(8, { status: 'active', machineSize: 'small', externalId: 'cs_plan', credits: 0 })
        await w.event()
        expect(w.told.at(-1)).toBe('A Crew Cubed plan that had ended is paid again, but workspace 7 was deleted. The customer needs a new one, or a refund.')
    })

    it('brings the machine to what is paid for then, and moves the credits that waited', async () => {
        const w = world()
        w.workspaces.get(7)!.machineSize = 'medium'
        const record = { subscriptionId: MACHINE, status: 'canceled', paid: { machineSize: 'small', proApps: { whatsapp: 0, linkedin: 0, slack: 0 } } }
        w.store.set('upgrades:v1:7', JSON.stringify(record))
        w.store.set('upgrades:v1:problems', JSON.stringify({ '7:resize': JSON.stringify({ since: 0, alerted: true, detail: 'x' }), '7:credits': JSON.stringify({ since: 0, alerted: true, detail: 'x' }) }))
        await w.event({ status: 'unpaid' })
        w.store.set('upgrades:v1:credits-due:7', JSON.stringify({ in_2: JSON.stringify({ sessionId: 'plan:in_2', credits: 500 }) }))
        await w.sweep(DURING + 1000)
        // Neither is a problem while it is closed.
        expect(JSON.parse(w.store.get('upgrades:v1:problems')!)).toEqual({})
        expect(w.calls).not.toContain('resizeWorkspace 7')
        expect(w.told).toHaveLength(1)
        expect(w.workspaces.get(7)).toMatchObject({ machineSize: 'medium', credits: 0 })
        await w.event()
        expect(w.workspaces.get(7)).toMatchObject({ status: 'active', machineSize: 'small', credits: 500 })
    })

    it('leaves a bigger machine nobody bought alone', async () => {
        const w = world()
        w.workspaces.get(7)!.machineSize = 'medium'
        await w.event({ status: 'unpaid' })
        await w.event()
        expect(w.workspaces.get(7)!.machineSize).toBe('medium')
    })
})

describe('around a sign-up', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(DURING)
        vi.spyOn(console, 'error').mockImplementation(() => {})
        return () => void (vi.useRealTimers(), vi.restoreAllMocks())
    })

    it('closes a workspace made just after its plan was refunded and cancelled', async () => {
        const w = world()
        const mine = w.workspaces.get(7)!
        w.workspaces.clear()
        await w.event({ status: 'canceled' })
        expect(await endedAlready(w.kv, 'cs_plan')).toBe(true)
        w.workspaces.set(7, mine)
        await w.sweep(DURING + 1000)
        expect(status(w)).toBe('archived')
        // And the Personal one that came after that.
        await w.withPersonal()
        await w.sweep(DURING + 2000)
        expect(status(w, 8)).toBe('archived')
    })

    it('forgets after a day when no workspace ever came', async () => {
        const w = world()
        w.workspaces.clear()
        await w.event({ status: 'canceled' })
        await w.sweep(DURING + DAY)
        expect(w.records()).toEqual([])
    })

    it('knows the closed ones of a customer who buys again', async () => {
        const w = world()
        expect(await closedOf(w.kv, 'cs_plan')).toEqual([])
        await w.event({ status: 'canceled' })
        expect(await closedOf(w.kv, 'cs_plan')).toEqual([7])
        expect(await closedOf(w.kv, 'cs_other')).toEqual([])
    })
})

it('can never delete a workspace', () => {
    expect([...CLOSING_OPERATIONS]).toEqual(['getWorkspace', 'archiveWorkspace', 'restoreWorkspace'])
})
