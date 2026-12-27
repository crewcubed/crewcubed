// [CREW-CUBED] The AI credits every Crew Cubed plan includes (docs/crew-cubed/upgrades.md, "Credits in the plan"): moved
// into the workspace when the plan is bought and at each renewal, from the same reserve as the packs (lib/credits.ts).
// The first payment comes before Chief has made the workspace, so a paid month waits here until the workspace is found by
// the plan's Checkout id; the sweep looks every 15 minutes.
import { payOwed, type CreditDeps } from './credits.js'
import type { OrgCall } from './hub.js'
import type { StripeInvoice } from './stripe.js'
import { tellJason } from './upgrade-care.js'

export type PlanCreditDeps = CreditDeps & { org: OrgCall; planLink: string; planCredits: number }

// The first month and each renewal. Anything else billed on the subscription (a change, a hand-made invoice) brings none.
const MONTHS = ['subscription_create', 'subscription_cycle']
const WAITING = 'upgrades:v1:plan-credits:waiting'
// Kept past the days Stripe may send an event again, so a later change of the amount never asks for a given month anew.
const givenKey = (invoiceId: string) => `upgrades:v1:plan-credits:given:${invoiceId}`
const GIVEN_KEPT_SECONDS = 90 * 24 * 60 * 60
export const WAITS_FOR_MS = 24 * 60 * 60 * 1000

// `credits` is what the plan included on the day it was paid.
type Month = { planId: string; credits: number; since: number; told: boolean }

type Found = { data?: { id: number; externalId: string | null }[] } | undefined

// `gone`: not one of our plans, so nothing to wait for.
async function give(deps: PlanCreditDeps, invoiceId: string, month: Month): Promise<'given' | 'waits' | 'gone'> {
    const session = await deps.stripe.sessionOf(month.planId)
    // Stripe can say an invoice is paid a moment before the Checkout names its subscription.
    if (!session) return 'waits'
    if (session.payment_link !== deps.planLink) return 'gone'
    const found = (await deps.org('listWorkspaces', { query: { externalId: session.id } })) as Found
    const workspaceId = found?.data?.find(workspace => workspace.externalId === session.id)?.id
    if (workspaceId === undefined) return 'waits'
    // Owed under the invoice's name, which the hub moves once.
    await payOwed(deps, workspaceId, { sessionId: `plan:${invoiceId}`, credits: month.credits })
    await deps.kv(['SET', givenKey(invoiceId), '1', 'EX', GIVEN_KEPT_SECONDS])
    return 'given'
}

const wait = (deps: PlanCreditDeps, invoiceId: string, month: Month) => deps.kv(['HSET', WAITING, invoiceId, JSON.stringify(month)])

export async function givePlanMonth(deps: PlanCreditDeps, invoice: StripeInvoice, planId: string, now = Date.now()): Promise<void> {
    if (!deps.planCredits || !deps.billingOrg || !invoice.id || !MONTHS.includes(invoice.billing_reason ?? '')) return
    if (await deps.kv(['GET', givenKey(invoice.id)])) return
    const month: Month = { planId, credits: deps.planCredits, since: now, told: false }
    if ((await give(deps, invoice.id, month)) === 'waits') await wait(deps, invoice.id, month)
}

// Every paid month still waiting for its workspace, tried again. After a day Jason hears of it once, and it goes on waiting.
export async function giveWaitingMonths(deps: PlanCreditDeps, now = Date.now()): Promise<void> {
    if (!deps.billingOrg) return
    const flat = await deps.kv(['HGETALL', WAITING])
    if (!Array.isArray(flat)) return
    for (let index = 0; index + 1 < flat.length; index += 2) {
        const invoiceId = String(flat[index])
        try {
            const month = JSON.parse(String(flat[index + 1])) as Month
            const state = await give(deps, invoiceId, month)
            if (state !== 'waits') await deps.kv(['HDEL', WAITING, invoiceId])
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
