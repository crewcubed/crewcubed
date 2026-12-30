// [CREW-CUBED] Upgrades (docs/crew-cubed/upgrades.md): a workspace buys a bigger machine on Stripe
// (Praesepe AI LLC), and packs of AI credits (lib/credits.ts). The Stripe subscription on record is what was paid for; the service drives the
// workspace toward it. Webhooks are only a signal: every one rereads the subscription. Pro app places are
// shown, never sold, until the hub has an operation to set them.
import {
    MACHINE_SPECS,
    MICROS_PER_CREDIT,
    NO_UPGRADES,
    sameUpgradeChoice,
    UPGRADE_MACHINE_SIZES,
    UPGRADE_PRO_APPS,
    isIncludedApp,
    upgradeChoiceSchema,
    type UpgradeChoice,
    type UpgradeMachineSize,
    type UpgradeOffer,
    type UpgradesView,
} from '@rerun/contracts'

import { creditsView, grantPaidCredits, settleOwed, takeBackRefundedCredits, type CheckoutSession, type RefundedCharge } from './credits.js'
import { ServiceError } from './errors.js'
import type { BillingOperation, ClosingOperation, OrgCall } from './hub.js'
import { requireAdmin, type Caller } from './identity.js'
import type { KvCommand } from './kv.js'
import { payLink } from './pay-page.js'
import { followPlanEnd, sweepPlanEnds } from './plan-end.js'
import { givePlanMonth, giveWaitingMonths } from './plan-credits.js'
import type { StripeClient, StripeInvoice, StripeSubscription } from './stripe.js'
import { alertIfOverdue, alertLowReserve, clearProblem, noteProblem, openProblems, tellJason } from './upgrade-care.js'
import { pairOf, SECOND_ENDING } from './workspace-kind.js'

type PaidSize = Exclude<UpgradeMachineSize, 'small'>
export type UpgradePrices = Partial<Record<PaidSize, string>>

export type UpgradeDeps = {
    stripe: StripeClient
    kv: KvCommand
    // Reads go through the app key; a resize needs the owner key (`ORG_KEY_BILLING`), which reaches nothing else.
    org: OrgCall
    billingOrg: OrgCall<BillingOperation> | null
    prices: UpgradePrices
    // Stripe one-time prices of the AI credit packs, each with `metadata.crewCubedCredits`.
    creditPrices: readonly string[]
    returnUrl: string
    // Where the service's own pages are served: the pay page the apps open.
    payOrigin: string
    alertWorkspace: number | null
    // The Stripe payment link that sells the Crew Cubed plan (lib: followPlan).
    planLink: string
    // AI credits each paid month of the plan includes; 0 gives none (lib/plan-credits.ts).
    planCredits: number
    // A Checkout of the Crew Cubed plan is done: its workspace is made (lib/signup.ts). Null while that is switched off.
    signUp: ((checkoutId: string) => Promise<void>) | null
    // Closes the workspaces of a plan that ended (lib/plan-end.ts). Null while that is switched off.
    closingOrg: OrgCall<ClosingOperation> | null
}

export type UpgradeRecord = {
    customerId: string | null
    subscriptionId: string | null
    status: string
    paid: UpgradeChoice
    renewsAt: string | null
    endsAtPeriodEnd: boolean
    // A smaller size paid for from the next period: the machine keeps `holdSize` until `holdUntil`.
    holdSize: UpgradeMachineSize | null
    holdUntil: string | null
    // Cancelled because the Crew Cubed plan is ending, not by an admin: undone if the plan is kept after all.
    endsWithPlan: boolean
}

const KEEPS_UPGRADES = ['active', 'trialing', 'past_due']
const CHECKOUT_KEPT_SECONDS = 30 * 60
const LOCK_SECONDS = 60
const recordKey = (workspaceId: number) => `upgrades:v1:${workspaceId}`
const checkoutKey = (workspaceId: number) => `upgrades:v1:checkout:${workspaceId}`
// When the workspace's plan ends or ended: no bigger machine is sold or renewed past it (followPlan).
const planEndKey = (workspaceId: number) => `upgrades:v1:plan-end:${workspaceId}`
const lockKey = (workspaceId: number) => `upgrades:v1:lock:${workspaceId}`
// Longer than closing two workspaces may take.
const PLAN_LOCK_SECONDS = 300
const planLockKey = (planId: string) => `upgrades:v1:plan-lock:${planId}`
const EMPTY_RECORD: UpgradeRecord = { customerId: null, subscriptionId: null, status: 'none', paid: NO_UPGRADES, renewsAt: null, endsAtPeriodEnd: false, holdSize: null, holdUntil: null, endsWithPlan: false }

const sizeRank = (size: UpgradeMachineSize) => UPGRADE_MACHINE_SIZES.indexOf(size)

// The size the machine should have now: the paid one, or a bigger one still held until the period ends.
function targetSize(record: UpgradeRecord, now = Date.now()): UpgradeMachineSize {
    const held = record.holdSize && record.holdUntil && Date.parse(record.holdUntil) > now && sizeRank(record.holdSize) > sizeRank(record.paid.machineSize)
    return held ? record.holdSize! : record.paid.machineSize
}
const isPaidSize = (size: UpgradeMachineSize): size is PaidSize => size !== 'small'
const keepsUpgrades = (record: UpgradeRecord) => !!record.subscriptionId && KEEPS_UPGRADES.includes(record.status)

export async function loadRecord(kv: KvCommand, workspaceId: number): Promise<UpgradeRecord> {
    const raw = await kv(['GET', recordKey(workspaceId)])
    if (typeof raw !== 'string') return EMPTY_RECORD
    try {
        return { ...EMPTY_RECORD, ...(JSON.parse(raw) as Partial<UpgradeRecord>) }
    } catch {
        throw new ServiceError('storeUnavailable', 'Crew Cubed could not read your upgrades. Try again in a moment.')
    }
}

const saveRecord = (kv: KvCommand, workspaceId: number, record: UpgradeRecord) => kv(['SET', recordKey(workspaceId), JSON.stringify(record)])

// What a subscription pays for, read back through the price ids. A line it does not know stays out.
export function paidBy(subscription: StripeSubscription, prices: UpgradePrices): UpgradeChoice {
    if (!KEEPS_UPGRADES.includes(subscription.status)) return NO_UPGRADES
    let machineSize: UpgradeMachineSize = 'small'
    for (const item of subscription.items.data) {
        const size = (Object.entries(prices) as [PaidSize, string][]).find(([, id]) => id === item.price.id)?.[0]
        if (size && sizeRank(size) > sizeRank(machineSize)) machineSize = size
    }
    return { ...NO_UPGRADES, machineSize }
}

function renewsAtOf(subscription: StripeSubscription): string | null {
    const seconds = subscription.items.data[0]?.current_period_end ?? subscription.current_period_end
    return seconds ? new Date(seconds * 1000).toISOString() : null
}

const isCancelled = (subscription: StripeSubscription) => subscription.cancel_at_period_end === true || !!subscription.cancel_at

export async function offerOf(deps: UpgradeDeps): Promise<UpgradeOffer> {
    const priced = new Map<PaidSize, { cents: number | null; currency: string }>()
    await Promise.all(
        (Object.entries(deps.prices) as [PaidSize, string][]).map(async ([size, id]) => {
            const price = await deps.stripe.price(id).catch(() => null)
            if (price) priced.set(size, { cents: price.active ? price.unit_amount : null, currency: price.currency })
        }),
    )
    return {
        currency: [...priced.values()][0]?.currency ?? 'usd',
        proApps: UPGRADE_PRO_APPS.filter(app => !isIncludedApp(app)).map(app => ({ app, unitCents: null })),
        machines: UPGRADE_MACHINE_SIZES.map(size => {
            const { vcpus, memoryGib, diskGib } = MACHINE_SPECS[size]
            const unitCents = !isPaidSize(size) ? 0 : deps.billingOrg ? (priced.get(size)?.cents ?? null) : null
            return { size, vcpus, memoryGib, diskGib, unitCents }
        }),
    }
}

type HubWorkspace = { status?: string; machineSize?: UpgradeMachineSize; credit?: { leftMicros?: number } } | undefined

const readWorkspace = async (org: OrgCall, workspaceId: number) => (await org('getWorkspace', { params: { workspaceId } })) as HubWorkspace

const sizeOf = (workspace: HubWorkspace): UpgradeMachineSize => (workspace?.machineSize && UPGRADE_MACHINE_SIZES.includes(workspace.machineSize) ? workspace.machineSize : 'small')

export async function upgradesView(deps: UpgradeDeps, caller: Caller): Promise<UpgradesView> {
    const [offer, record, workspace] = await Promise.all([offerOf(deps), loadRecord(deps.kv, caller.workspaceId), readWorkspace(deps.org, caller.workspaceId)])
    const subscribed = keepsUpgrades(record)
    let running = sizeOf(workspace)
    const target = subscribed ? targetSize(record) : 'small'
    // A hold that ended with the period, when no webhook has brought the machine down yet.
    if (subscribed && running !== target && target === record.paid.machineSize && record.holdSize) {
        await bringToPaidSize(deps, caller.workspaceId, target)
        running = sizeOf(await readWorkspace(deps.org, caller.workspaceId))
    }
    const leftMicros = typeof workspace?.credit?.leftMicros === 'number' ? workspace.credit.leftMicros : null
    const credits = await creditsView(deps, caller.workspaceId, leftMicros)
    const paid = subscribed ? record.paid : NO_UPGRADES
    const status = !subscribed ? 'none' : record.status === 'past_due' ? 'pastDue' : running !== target ? 'settingUp' : 'active'
    const scheduled = subscribed && target !== paid.machineSize && record.holdUntil ? { machineSize: paid.machineSize, at: record.holdUntil } : null
    const forSale = offer.machines.some(machine => isPaidSize(machine.size) && machine.unitCents !== null) || credits.packs.length > 0
    return { forSale, offer, paid, running: { machineSize: running }, status, renewsAt: subscribed ? record.renewsAt : null, endsAtPeriodEnd: subscribed && record.endsAtPeriodEnd, scheduled, canChange: caller.admin, credits }
}

async function resize(deps: UpgradeDeps, workspaceId: number, size: UpgradeMachineSize): Promise<void> {
    if (!deps.billingOrg) throw new ServiceError('notForSale', 'Machine sizes are not on sale yet.')
    await deps.billingOrg('resizeWorkspace', { params: { workspaceId }, body: { size } })
}

function assertForSale(offer: UpgradeOffer, choice: UpgradeChoice): void {
    const placesAsked = UPGRADE_PRO_APPS.some(app => choice.proApps[app] > 0)
    const machinePrice = offer.machines.find(machine => machine.size === choice.machineSize)?.unitCents ?? null
    if (placesAsked || machinePrice === null) throw new ServiceError('notForSale', 'That upgrade is not on sale yet.')
}

function itemsFor(size: UpgradeMachineSize, prices: UpgradePrices, subscription: StripeSubscription | null) {
    const items: Record<string, string | number | boolean>[] = []
    for (const [line, priceId] of Object.entries(prices) as [PaidSize, string][]) {
        const existing = subscription?.items.data.find(item => item.price.id === priceId)
        if (existing && line !== size) items.push({ id: existing.id, deleted: true })
        else if (!existing && line === size) items.push({ price: priceId, quantity: 1 })
    }
    return items
}

function withQuery(url: string, name: string, value: string): string {
    const next = new URL(url)
    next.searchParams.set(name, value)
    return next.toString()
}

const withLock = <T>(kv: KvCommand, workspaceId: number, run: () => Promise<T>) => holding(kv, lockKey(workspaceId), LOCK_SECONDS, run)

async function holding<T>(kv: KvCommand, key: string, seconds: number, run: () => Promise<T>): Promise<T> {
    if ((await kv(['SET', key, '1', 'NX', 'EX', seconds])) !== 'OK') throw new ServiceError('upgradeInProgress', 'Another change to your upgrades is on its way. Try again in a minute.')
    try {
        return await run()
    } finally {
        await kv(['DEL', key]).catch(() => undefined)
    }
}

// One Checkout per workspace at a time: a second tap, device or admin gets the same page back.
const SIZE_NAMES: Record<UpgradeMachineSize, string> = { small: 'Small', medium: 'Medium', large: 'Large' }

export const money = (cents: number, currency: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100)

async function openCheckout(deps: UpgradeDeps, workspaceId: number, record: UpgradeRecord, size: PaidSize, offer: UpgradeOffer): Promise<string> {
    const summaryOf = (paidSize: PaidSize) => `${SIZE_NAMES[paidSize]} machine, ${money(offer.machines.find(machine => machine.size === paidSize)?.unitCents ?? 0, offer.currency)} a month`
    // The page kept from a first tap says what it charges, whatever was picked since.
    const kept = await deps.kv(['GET', checkoutKey(workspaceId)])
    if (typeof kept === 'string') {
        const { url, size: keptSize } = JSON.parse(kept) as { url: string; size: PaidSize }
        return payLink(deps.kv, deps.payOrigin, url, summaryOf(keptSize))
    }
    const metadata = { crewCubedWorkspaceId: String(workspaceId) }
    const session = await deps.stripe.checkout({
        mode: 'subscription',
        line_items: itemsFor(size, deps.prices, null),
        client_reference_id: String(workspaceId),
        customer: record.customerId ?? undefined,
        metadata,
        subscription_data: { metadata },
        expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_KEPT_SECONDS + 60,
        success_url: withQuery(deps.returnUrl, 'upgrades', 'paid'),
        cancel_url: withQuery(deps.returnUrl, 'upgrades', 'cancelled'),
    })
    await deps.kv(['SET', checkoutKey(workspaceId), JSON.stringify({ url: session.url, size }), 'EX', CHECKOUT_KEPT_SECONDS])
    return payLink(deps.kv, deps.payOrigin, session.url, summaryOf(size))
}

export async function changeUpgrades(deps: UpgradeDeps, caller: Caller, body: unknown): Promise<{ url: string | null; view: UpgradesView }> {
    requireAdmin(caller)
    const parsed = upgradeChoiceSchema.safeParse(body)
    if (!parsed.success) throw new ServiceError('badInput', parsed.error.issues[0]?.message ?? 'The request is not valid.')
    const choice = parsed.data
    const workspaceId = caller.workspaceId
    const offer = await offerOf(deps)
    assertForSale(offer, choice)

    const url = await withLock(deps.kv, workspaceId, async () => {
        if (isPaidSize(choice.machineSize) && (await deps.kv(['GET', planEndKey(workspaceId)]))) throw new ServiceError('notForSale', 'Your Crew Cubed plan is cancelled, so a bigger machine cannot be added. Keep your plan first, then try again.')
        const record = await loadRecord(deps.kv, workspaceId)
        if (!keepsUpgrades(record)) return isPaidSize(choice.machineSize) ? openCheckout(deps, workspaceId, record, choice.machineSize, offer) : null

        const subscription = await deps.stripe.subscription(record.subscriptionId!)
        const paid = paidBy(subscription, deps.prices)
        const attempt = `upgrades-${workspaceId}-${crypto.randomUUID()}`
        if (sameUpgradeChoice(choice, paid)) {
            if (record.endsAtPeriodEnd) await deps.stripe.updateSubscription(subscription.id, { cancel_at_period_end: false }, attempt)
        } else if (!isPaidSize(choice.machineSize)) {
            // Stripe keeps no subscription without items: back to Small is a cancel at the end of the period.
            // The admin's own choice now, so keeping the plan later does not undo it.
            await saveRecord(deps.kv, workspaceId, { ...record, endsWithPlan: false })
            await deps.stripe.updateSubscription(subscription.id, { cancel_at_period_end: true }, attempt)
        } else {
            const charges = sizeRank(choice.machineSize) > sizeRank(paid.machineSize)
            // Smaller: cheaper from the next invoice, no refund, and the machine keeps its size until then.
            if (!charges) await saveRecord(deps.kv, workspaceId, { ...record, holdSize: targetSize(record), holdUntil: renewsAtOf(subscription) })
            const updated = await deps.stripe.updateSubscription(
                subscription.id,
                { items: itemsFor(choice.machineSize, deps.prices, subscription), cancel_at_period_end: false, proration_behavior: charges ? 'always_invoice' : 'none', payment_behavior: charges ? 'pending_if_incomplete' : undefined },
                attempt,
            )
            if (updated.pending_update) throw new ServiceError('paymentDeclined', 'Your card was declined or needs a check. Update it under Billing and try again.')
        }
        await applySubscription(deps, await deps.stripe.subscription(subscription.id))
        return null
    })
    return { url, view: await upgradesView(deps, caller) }
}

// The workspace carries the Checkout that sold its plan as `externalId`; one made by hand carries none.
async function planCustomerOf(deps: UpgradeDeps, workspaceId: number): Promise<string | null> {
    const { externalId } = (await deps.org('getWorkspace', { params: { workspaceId } })) as { externalId?: string | null }
    return externalId?.startsWith('cs_') ? await deps.stripe.customerOfSession(externalId).catch(() => null) : null
}

// `plan: true` is Settings → Billing: the plan's own customer first, who is another one than the upgrades'.
export async function billingPortal(deps: UpgradeDeps, caller: Caller, body?: unknown): Promise<{ url: string }> {
    requireAdmin(caller)
    const forPlan = !!body && typeof body === 'object' && 'plan' in body && body.plan === true
    const planCustomer = forPlan ? await planCustomerOf(deps, caller.workspaceId) : null
    if (planCustomer) return deps.stripe.portal(planCustomer, deps.returnUrl)
    const record = await loadRecord(deps.kv, caller.workspaceId)
    if (!record.customerId) throw new ServiceError('notForSale', 'This workspace has no upgrades to manage yet.')
    return deps.stripe.portal(record.customerId, deps.returnUrl)
}

const workspaceOf = (subscription: StripeSubscription): number | null => {
    const id = Number(subscription.metadata?.crewCubedWorkspaceId)
    return Number.isInteger(id) && id > 0 ? id : null
}

// Store what the subscription on record pays for, then bring the machine to it. A resize the hub refuses
// never fails the caller: the customer has paid, the view says `settingUp`, and saving again retries it.
export async function applySubscription(deps: UpgradeDeps, subscription: StripeSubscription): Promise<void> {
    const workspaceId = workspaceOf(subscription)
    if (workspaceId === null) return
    const before = await loadRecord(deps.kv, workspaceId)
    if (keepsUpgrades(before) && before.subscriptionId !== subscription.id) {
        console.warn('[crew-cubed-service] upgrades: second subscription ignored', workspaceId, subscription.id)
        return
    }
    const paid = paidBy(subscription, deps.prices)
    const keeps = KEEPS_UPGRADES.includes(subscription.status)
    const record: UpgradeRecord = {
        customerId: subscription.customer,
        subscriptionId: subscription.id,
        status: subscription.status,
        paid,
        renewsAt: renewsAtOf(subscription),
        endsAtPeriodEnd: isCancelled(subscription),
        holdSize: keeps ? before.holdSize : null,
        holdUntil: keeps ? before.holdUntil : null,
        endsWithPlan: keeps && before.endsWithPlan && isCancelled(subscription),
    }
    if (targetSize(record) === paid.machineSize) Object.assign(record, { holdSize: null, holdUntil: null })
    await saveRecord(deps.kv, workspaceId, record)
    if (keeps) await deps.kv(['DEL', checkoutKey(workspaceId)])
    await bringToPaidSize(deps, workspaceId, targetSize(record))
}

const PLAN_ENDED = ['canceled', 'unpaid', 'incomplete_expired']
// Of those, the ones no payment brings back.
const PLAN_OVER = ['canceled', 'incomplete_expired']

// When the plan ends or ended, null while it goes on.
function planEndOf(plan: StripeSubscription): string | null {
    if (PLAN_ENDED.includes(plan.status)) return new Date().toISOString()
    if (plan.cancel_at) return new Date(plan.cancel_at * 1000).toISOString()
    return plan.cancel_at_period_end ? renewsAtOf(plan) : null
}

type PlanWorkspaces = { data?: { id: number; externalId: string | null }[] } | undefined

// The Crew Cubed plan is a subscription of its own. When it is cancelled, the bigger machine must not renew past
// its end (Jason, 2026-12-22). Chief makes each paid workspace with the plan's Checkout id as its `externalId`:
// that is the only link between the two. Anything thrown here makes Stripe send the event again.
export async function followPlan(deps: UpgradeDeps, planId: string): Promise<void> {
    const session = await deps.stripe.sessionOf(planId)
    if (session?.payment_link !== deps.planLink) return
    const withId = async (externalId: string) => ((await deps.org('listWorkspaces', { query: { externalId } })) as PlanWorkspaces)?.data?.find(workspace => workspace.externalId === externalId)?.id
    // Work and Personal are two workspaces on one plan (lib/workspace-kind.ts), the second named after the first's Checkout.
    const [first, second, pair] = await Promise.all([withId(session.id), withId(`${session.id}${SECOND_ENDING}`), pairOf(deps.kv, session.id)])
    const workspaceIds = first === undefined ? [] : [...new Set([first, second, pair.work, pair.personal])].filter(id => id !== undefined)

    // Before the machines: a plan's end is kept even when one of those fails, and Stripe sends the event again.
    const reopened = !deps.closingOrg
        ? []
        : await holding(deps.kv, planLockKey(planId), PLAN_LOCK_SECONDS, async () => {
              const plan = await deps.stripe.subscription(planId)
              return followPlanEnd(deps, { planId, checkoutId: session.id, workspaceIds, ends: planEndOf(plan), ended: PLAN_ENDED.includes(plan.status), final: PLAN_OVER.includes(plan.status) })
          })
    if (first === undefined) {
        if (planEndOf(await deps.stripe.subscription(planId))) await tellUnlinkedPlan(deps, planId)
        return
    }
    for (const id of workspaceIds) await machineFollowsPlan(deps, planId, id)
    // While closed, its machine kept the size it had, and its credits waited.
    for (const id of reopened) {
        await machineAsPaid(deps, id)
        if (deps.billingOrg) await settleOwed(deps, id)
    }
}

// The size its upgrade pays for now, Small once that ended. One that never had an upgrade is left alone.
async function machineAsPaid(deps: UpgradeDeps, workspaceId: number): Promise<void> {
    const record = await loadRecord(deps.kv, workspaceId)
    if (record.subscriptionId) await bringToPaidSize(deps, workspaceId, keepsUpgrades(record) ? targetSize(record) : 'small')
    else await clearProblem(deps, workspaceId, 'resize')
}

async function machineFollowsPlan(deps: UpgradeDeps, planId: string, workspaceId: number): Promise<void> {
    await withLock(deps.kv, workspaceId, async () => {
        // Read under the lock: an older event handled late must not act on what the plan was then.
        const plan = await deps.stripe.subscription(planId)
        const planEnd = planEndOf(plan)
        await deps.kv(planEnd ? ['SET', planEndKey(workspaceId), planEnd] : ['DEL', planEndKey(workspaceId)])

        const record = await loadRecord(deps.kv, workspaceId)
        if (!keepsUpgrades(record)) return
        const machine = await deps.stripe.subscription(record.subscriptionId!)
        const update = async (cancel: boolean) =>
            applySubscription(deps, await deps.stripe.updateSubscription(machine.id, { cancel_at_period_end: cancel }, `plan-${workspaceId}-${crypto.randomUUID()}`))
        if (!planEnd) {
            // `applySubscription` clears `endsWithPlan` once Stripe has agreed, so a failed call is tried again.
            if (isCancelled(machine) && record.endsWithPlan) await update(false)
            return
        }
        // A machine month that runs out before the plan does renews once more; the plan's end then stops it.
        const runsOut = renewsAtOf(machine)
        if (isCancelled(machine) || (!PLAN_ENDED.includes(plan.status) && runsOut && runsOut < planEnd)) return
        await saveRecord(deps.kv, workspaceId, { ...record, endsWithPlan: true })
        await update(true)
    })
}

// A cancelled plan with no workspace carrying its Checkout id: a bigger machine may go on being billed.
async function tellUnlinkedPlan(deps: UpgradeDeps, planId: string): Promise<void> {
    const key = `upgrades:v1:plan-unlinked:${planId}`
    if ((await deps.kv(['SET', key, '1', 'NX', 'EX', 30 * 24 * 60 * 60])) !== 'OK') return
    if (await tellJason(deps, `The Crew Cubed plan ${planId} was cancelled, but no workspace carries its checkout id. Check in Stripe whether that customer still pays for a bigger machine.`)) return
    await deps.kv(['DEL', key])
    throw new ServiceError('hubUnavailable', 'Jason could not be told about a plan with no workspace.')
}

// A refusal is kept as a problem, tried again by the sweep, and told to Jason after a day.
async function bringToPaidSize(deps: UpgradeDeps, workspaceId: number, size: UpgradeMachineSize): Promise<void> {
    const workspace = await readWorkspace(deps.org, workspaceId)
    // The hub resizes no archived workspace, and its machine costs nothing: it gets its size when it opens again.
    if (workspace?.status === 'archived' || sizeOf(workspace) === size) return void (await clearProblem(deps, workspaceId, 'resize'))
    try {
        await resize(deps, workspaceId, size)
        await clearProblem(deps, workspaceId, 'resize')
    } catch (err) {
        const code = err instanceof ServiceError ? err.code : 'unexpected'
        console.error('[crew-cubed-service] upgrades: resize not applied', workspaceId, size, code)
        await noteProblem(deps, workspaceId, 'resize', `paid for ${size}, the hub answered ${code}`)
    }
}

// Run on a schedule: every refused resize or credit move tried again, told to Jason once it is a day old,
// and a reserve under the buffer told once a day.
export async function sweepUpgrades(deps: UpgradeDeps, now = Date.now()): Promise<{ problems: number }> {
    const problems = await openProblems(deps)
    for (const { workspaceId, kind } of problems) {
        try {
            if (kind === 'resize') await machineAsPaid(deps, workspaceId)
            else await settleOwed(deps, workspaceId)
        } catch (err) {
            // One workspace that cannot be read must not hold up the others.
            console.error('[crew-cubed-service] upgrades: sweep could not look at', workspaceId, kind, err instanceof Error ? err.message : 'unknown')
        }
        await alertIfOverdue(deps, workspaceId, kind, now)
    }
    await giveWaitingMonths(deps, now)
    await sweepPlanEnds(deps, planId => followPlan(deps, planId), now)
    if (deps.billingOrg && (deps.creditPrices.length > 0 || deps.planCredits > 0)) {
        const credit = (await deps.billingOrg('getCredit', {}).catch(() => null)) as { balanceMicros?: number } | null
        if (typeof credit?.balanceMicros === 'number') await alertLowReserve(deps, Math.floor(credit.balanceMicros / MICROS_PER_CREDIT))
    }
    return { problems: (await openProblems(deps)).length }
}

// Since API version 2025-03-31 an invoice names its subscription under `parent`, no longer at the top.
type InvoiceParent = { parent?: { subscription_details?: { subscription?: string | null } | null } | null }
type StripeEvent = { type: string; data: { object: { object?: string; id?: string; subscription?: string | null } & StripeInvoice & InvoiceParent & CheckoutSession & RefundedCharge } }

export const UPGRADE_EVENTS = ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'invoice.paid', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted', 'charge.refunded'] as const

export async function handleStripeEvent(deps: UpgradeDeps, event: StripeEvent): Promise<void> {
    if (!(UPGRADE_EVENTS as readonly string[]).includes(event.type)) return
    const object = event.data.object
    if (object.object === 'checkout.session' && (await grantPaidCredits(deps, object))) return
    if (object.object === 'checkout.session' && object.payment_link === deps.planLink && object.id) await deps.signUp?.(object.id)
    if (object.object === 'charge') {
        await takeBackRefundedCredits(deps, object)
        return
    }
    const subscriptionId = object.object === 'subscription' ? object.id : (object.subscription ?? object.parent?.subscription_details?.subscription)
    if (!subscriptionId) return
    const subscription = await deps.stripe.subscription(subscriptionId)
    if (workspaceOf(subscription) !== null) await applySubscription(deps, subscription)
    else if (object.object === 'subscription') await followPlan(deps, subscription.id)
    else if (event.type === 'invoice.paid') await givePlanMonth(deps, object, subscription.id)
}
