// [CREW-CUBED] AI credits (docs/crew-cubed/upgrades.md, "AI credits"): a workspace buys a pack once on
// Stripe (Praesepe AI LLC); once paid, the service moves its credits from the organization's reserve into
// the workspace with the hub's `allocateCredit`. The reserve is filled by hand in the hub's console, so a
// pack is sold only while the reserve covers it, and a pack paid for that could not move is kept as owed
// and moved again on the next look.
import { MICROS_PER_CREDIT, type CreditPack, type UpgradeCredits } from '@rerun/contracts'

import { ServiceError } from './errors.js'
import { HubFailed, type BillingOperation, type OrgCall } from './hub.js'
import { requireAdmin, type Caller } from './identity.js'
import type { KvCommand } from './kv.js'
import { payLink } from './pay-page.js'
import type { StripeClient } from './stripe.js'
import { clearProblem, noteProblem, tellAtOnce, tellJason } from './upgrade-care.js'

export type CreditDeps = {
    stripe: StripeClient
    kv: KvCommand
    billingOrg: OrgCall<BillingOperation> | null
    creditPrices: readonly string[]
    returnUrl: string
    payOrigin: string
    alertWorkspace: number | null
}

type Owed = { sessionId: string; credits: number }

const CREDITS_KIND = 'credits'
const owedKey = (workspaceId: number) => `upgrades:v1:credits-owed:${workspaceId}`

// Stripe's session id, made into the hub's `requestId` (a GUID): every retry of one payment names the same
// movement, so the hub never moves its credit twice.
export async function requestIdOf(sessionId: string): Promise<string> {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`crew-cubed-credits:${sessionId}`)))
    const hex = [...digest.slice(0, 16)].map(byte => byte.toString(16).padStart(2, '0')).join('')
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}

// The packs on sale: each price set and active, with a whole number of credits. Always on sale, whatever the
// reserve holds (Jason, 2026-12-17): a pack the reserve cannot cover yet is paid, kept owed, and Jason is told
// at once to add credit; the sweep moves it once he has.
export async function creditPacks(deps: CreditDeps): Promise<CreditPack[]> {
    if (!deps.billingOrg || deps.creditPrices.length === 0) return []
    const prices = await Promise.all(deps.creditPrices.map(id => deps.stripe.price(id).catch(() => null)))
    return prices
        .map(price => {
            const credits = Number(price?.metadata?.crewCubedCredits)
            return price && price.active && price.unit_amount && Number.isSafeInteger(credits) && credits > 0 ? { priceId: price.id, credits, cents: price.unit_amount } : null
        })
        .filter((pack): pack is CreditPack => pack !== null)
        .sort((a, b) => a.credits - b.credits)
}

async function loadOwed(kv: KvCommand, workspaceId: number): Promise<Owed[]> {
    const raw = await kv(['GET', owedKey(workspaceId)])
    if (typeof raw !== 'string') return []
    try {
        return JSON.parse(raw) as Owed[]
    } catch {
        return []
    }
}

const saveOwed = (kv: KvCommand, workspaceId: number, owed: Owed[]) => (owed.length ? kv(['SET', owedKey(workspaceId), JSON.stringify(owed)]) : kv(['DEL', owedKey(workspaceId)]))

async function allocate(deps: CreditDeps, workspaceId: number, owed: Owed): Promise<boolean> {
    if (!deps.billingOrg) return false
    try {
        await deps.billingOrg('allocateCredit', { params: { workspaceId }, body: { credits: owed.credits, requestId: await requestIdOf(owed.sessionId) } })
        return true
    } catch (err) {
        const why = err instanceof HubFailed ? `${err.status} ${err.reason ?? err.message}` : err instanceof ServiceError ? err.code : 'unexpected'
        console.error('[crew-cubed-service] credits: not moved yet', workspaceId, owed.sessionId, owed.credits, why)
        return false
    }
}

// Every pack owed to the workspace, moved again; what still cannot move stays owed. Answers what is left owed.
export async function settleOwed(deps: CreditDeps, workspaceId: number): Promise<number> {
    const owed = await loadOwed(deps.kv, workspaceId)
    if (owed.length === 0) return 0
    const left: Owed[] = []
    for (const entry of owed) if (!(await allocate(deps, workspaceId, entry))) left.push(entry)
    if (left.length !== owed.length) await saveOwed(deps.kv, workspaceId, left)
    const credits = left.reduce((sum, entry) => sum + entry.credits, 0)
    if (credits > 0) {
        await noteProblem(deps, workspaceId, 'credits', `${credits} credits paid for, not moved`)
        await tellAtOnce(deps, workspaceId, 'credits', `Workspace ${workspaceId} paid for ${credits.toLocaleString('en-US')} AI credits that could not be moved yet: the reserve is probably too low. Add credit in the Rerun console; the service moves them within 15 minutes.`)
    } else await clearProblem(deps, workspaceId, 'credits')
    return credits
}

export async function creditsView(deps: CreditDeps, workspaceId: number, leftMicros: number | null): Promise<UpgradeCredits> {
    const [packs, owed] = await Promise.all([creditPacks(deps), settleOwed(deps, workspaceId)])
    return { left: leftMicros === null ? null : Math.floor(leftMicros / MICROS_PER_CREDIT), packs, owed }
}

function withQuery(url: string, name: string, value: string): string {
    const next = new URL(url)
    next.searchParams.set(name, value)
    return next.toString()
}

export async function buyCredits(deps: CreditDeps, caller: Caller, body: unknown, customerId: string | null): Promise<{ url: string }> {
    requireAdmin(caller)
    const priceId = typeof (body as { priceId?: unknown } | null)?.priceId === 'string' ? (body as { priceId: string }).priceId : null
    if (!priceId) throw new ServiceError('badInput', 'Pick a pack of credits.')
    const pack = (await creditPacks(deps)).find(entry => entry.priceId === priceId)
    if (!pack) throw new ServiceError('notForSale', 'That pack of credits is not on sale right now.')
    const metadata = { crewCubedWorkspaceId: String(caller.workspaceId), crewCubedKind: CREDITS_KIND, crewCubedCredits: String(pack.credits) }
    const session = await deps.stripe.checkout({
        mode: 'payment',
        line_items: [{ price: pack.priceId, quantity: 1 }],
        client_reference_id: String(caller.workspaceId),
        customer: customerId ?? undefined,
        customer_creation: customerId ? undefined : 'always',
        metadata,
        payment_intent_data: { metadata },
        success_url: withQuery(deps.returnUrl, 'credits', 'paid'),
        cancel_url: withQuery(deps.returnUrl, 'credits', 'cancelled'),
    })
    const summary = `${pack.credits.toLocaleString('en-US')} AI credits, ${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(pack.cents / 100)} once`
    return { url: await payLink(deps.kv, deps.payOrigin, session.url, summary) }
}

export type CheckoutSession = { id?: string; mode?: string; payment_status?: string; metadata?: Record<string, string> | null }

// A paid credits Checkout: its credits, owed until the hub has moved them. Answers false for any other session.
export async function grantPaidCredits(deps: CreditDeps, session: CheckoutSession): Promise<boolean> {
    if (session.mode !== 'payment' || session.metadata?.crewCubedKind !== CREDITS_KIND) return false
    if (session.payment_status !== 'paid' || !session.id) return true
    const workspaceId = Number(session.metadata.crewCubedWorkspaceId)
    const credits = Number(session.metadata.crewCubedCredits)
    if (!Number.isInteger(workspaceId) || workspaceId <= 0 || !Number.isSafeInteger(credits) || credits <= 0) return true
    const owed = await loadOwed(deps.kv, workspaceId)
    if (!owed.some(entry => entry.sessionId === session.id)) await saveOwed(deps.kv, workspaceId, [...owed, { sessionId: session.id, credits }])
    await settleOwed(deps, workspaceId)
    return true
}

export type RefundedCharge = { object?: string; id?: string; amount?: number; amount_refunded?: number; metadata?: Record<string, string> | null }
const takenBackKey = (chargeId: string) => `upgrades:v1:credits-back:${chargeId}`

// A refunded credits payment (Jason, 2026-12-17): the share of its credits matching the share refunded goes
// back to the reserve, at most what the workspace has not spent, and Jason is told what had been spent
// already. A failed take-back answers an error, so Stripe sends the event again. Answers false for any other charge.
export async function takeBackRefundedCredits(deps: CreditDeps, charge: RefundedCharge): Promise<boolean> {
    if (charge.object !== 'charge' || charge.metadata?.crewCubedKind !== CREDITS_KIND) return false
    const workspaceId = Number(charge.metadata.crewCubedWorkspaceId)
    const credits = Number(charge.metadata.crewCubedCredits)
    const { id, amount = 0, amount_refunded: refunded = 0 } = charge
    if (!id || !deps.billingOrg || !Number.isInteger(workspaceId) || workspaceId <= 0 || !Number.isSafeInteger(credits) || credits <= 0 || amount <= 0) return true
    const target = Math.min(credits, Math.floor((credits * refunded) / amount))
    const already = Number(await deps.kv(['GET', takenBackKey(id)])) || 0
    if (target <= already) return true
    const asked = target - already
    const answer = (await deps.billingOrg('takeBackCredit', { params: { workspaceId }, body: { credits: asked, requestId: await requestIdOf(`${id}:refund:${target}`) } })) as { micros?: number }
    await deps.kv(['SET', takenBackKey(id), String(target)])
    const moved = Math.floor((answer?.micros ?? 0) / MICROS_PER_CREDIT)
    if (moved < asked) {
        const used = (asked - moved).toLocaleString('en-US')
        await tellJason(deps, `Workspace ${workspaceId} was refunded for ${asked.toLocaleString('en-US')} AI credits; ${moved.toLocaleString('en-US')} came back to the reserve and ${used} had already been used.`)
    }
    return true
}
