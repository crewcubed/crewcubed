// [CREW-CUBED] The AI credits every Crew Cubed plan includes (docs/crew-cubed/upgrades.md, "Credits in the plan"): moved
// into the workspace when the plan is bought and at each renewal, from the same reserve as the packs (lib/credits.ts).
// The first payment comes before Chief has made the workspace, so a paid month waits here until the workspace is found by
// the plan's Checkout id: at once when the sign-up says it is ready (`giveReadyMonths`), else at the sweep, every 15 minutes.
import { payOwed, type CreditDeps } from './credits.js'
import type { OrgCall } from './hub.js'
import type { StripeInvoice } from './stripe.js'
import { tellJason } from './upgrade-care.js'
import { pairOf } from './workspace-kind.js'

export type PlanCreditDeps = CreditDeps & { org: OrgCall; planLink: string; planCredits: number }

// The first month and each renewal. Anything else billed on the subscription (a change, a hand-made invoice) brings none.
const MONTHS = ['subscription_create', 'subscription_cycle']
const WAITING = 'upgrades:v1:plan-credits:waiting'
// Kept past the days Stripe may send an event again, so a later change of the amount never asks for a given month anew.
const givenKey = (invoiceId: string) => `upgrades:v1:plan-credits:given:${invoiceId}`
const GIVEN_KEPT_SECONDS = 90 * 24 * 60 * 60
export const WAITS_FOR_MS = 24 * 60 * 60 * 1000

// `credits` is what the plan included on the day it was paid.
// `first`: the month the plan began. The workspace beside the first one is given its own start by the sign-up.
type Month = { planId: string; credits: number; since: number; told: boolean; checkoutId?: string; first?: boolean }

type Found = { data?: { id: number; externalId: string | null }[] } | undefined

// `gone`: not one of our plans, so nothing to wait for.
async function give(deps: PlanCreditDeps, invoiceId: string, month: Month): Promise<'given' | 'gone' | { waits: Month }> {
    const session = await deps.stripe.sessionOf(month.planId)
    // Stripe can say an invoice is paid a moment before the Checkout names its subscription.
    if (!session) return { waits: month }
    if (session.payment_link !== deps.planLink) return 'gone'
    const found = (await deps.org('listWorkspaces', { query: { externalId: session.id } })) as Found
    const workspaceId = found?.data?.find(workspace => workspace.externalId === session.id)?.id
    if (workspaceId === undefined) return { waits: { ...month, checkoutId: session.id } }
    // Owed under the invoice's name, which the hub moves once.
    await payOwed(deps, workspaceId, { sessionId: `plan:${invoiceId}`, credits: month.credits })
    // Work and Personal are two workspaces of one payer, and each renewal brings the plan's credits to both (lib/workspace-kind.ts).
    if (!month.first) {
        const pair = await pairOf(deps.kv, session.id)
        for (const beside of [pair.work, pair.personal]) if (beside !== undefined && beside !== workspaceId) await payOwed(deps, beside, { sessionId: `plan:${invoiceId}:${beside}`, credits: month.credits })
    }
    await deps.kv(['SET', givenKey(invoiceId), '1', 'EX', GIVEN_KEPT_SECONDS])
    return 'given'
}

const wait = (deps: PlanCreditDeps, invoiceId: string, month: Month) => deps.kv(['HSET', WAITING, invoiceId, JSON.stringify(month)])

export async function givePlanMonth(deps: PlanCreditDeps, invoice: StripeInvoice, planId: string, now = Date.now()): Promise<void> {
    if (!deps.planCredits || !deps.billingOrg || !invoice.id || !MONTHS.includes(invoice.billing_reason ?? '')) return
    if (await deps.kv(['GET', givenKey(invoice.id)])) return
    const month: Month = { planId, credits: deps.planCredits, since: now, told: false, ...(invoice.billing_reason === 'subscription_create' ? { first: true } : {}) }
    const state = await give(deps, invoice.id, month)
    if (typeof state === 'object') await wait(deps, invoice.id, state.waits)
}

async function waitingMonths(deps: PlanCreditDeps): Promise<{ invoiceId: string; month: Month }[]> {
    const flat = await deps.kv(['HGETALL', WAITING])
    if (!Array.isArray(flat)) return []
    return flat.flatMap((value, index) => (index % 2 ? [{ invoiceId: String(flat[index - 1]), month: JSON.parse(String(value)) as Month }] : []))
}

// The sign-up has made the workspace of this Checkout (lib/signup.ts): its month goes in now.
export async function giveReadyMonths(deps: PlanCreditDeps, checkoutId: string): Promise<void> {
    if (!deps.billingOrg) return
    for (const { invoiceId, month } of await waitingMonths(deps)) {
        if (month.checkoutId && month.checkoutId !== checkoutId) continue
        try {
            const state = await give(deps, invoiceId, month)
            if (typeof state !== 'object') await deps.kv(['HDEL', WAITING, invoiceId])
            else if (!month.checkoutId && state.waits.checkoutId) await wait(deps, invoiceId, state.waits)
        } catch (err) {
            // Another customer's month that fails must not keep this one's out.
            console.error('[crew-cubed-service] plan credits: not given yet', invoiceId, err instanceof Error ? err.message : 'unknown')
        }
    }
}

// Every paid month still waiting for its workspace, tried again. After a day Jason hears of it once, and it goes on waiting.
export async function giveWaitingMonths(deps: PlanCreditDeps, now = Date.now()): Promise<void> {
    if (!deps.billingOrg) return
    for (const { invoiceId, month } of await waitingMonths(deps)) {
        try {
            const state = await give(deps, invoiceId, month)
            if (typeof state !== 'object') await deps.kv(['HDEL', WAITING, invoiceId])
            else if (!month.told && now - month.since >= WAITS_FOR_MS) {
                // No Checkout after a day: a subscription that never began at our payment link.
                if (!(await deps.stripe.sessionOf(month.planId))) await deps.kv(['HDEL', WAITING, invoiceId])
                else if (await tellJason(deps, `The Crew Cubed plan ${month.planId} was paid a day ago, but no workspace carries its checkout id, so its ${month.credits.toLocaleString('en-US')} AI credits wait. Ask Chief whether that customer has a workspace.`)) await wait(deps, invoiceId, { ...month, told: true })
            }
        } catch (err) {
            // One that fails must not hold up the others.
            console.error('[crew-cubed-service] plan credits: not given yet', invoiceId, err instanceof Error ? err.message : 'unknown')
        }
    }
}
