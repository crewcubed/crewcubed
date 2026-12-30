// [CREW-CUBED] Upgrades. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What the Upgrades window's main process sends to the Crew Cubed service and reads back, kept free of
// Electron so it is tested on its own.

import { CREW_CUBED_SERVICE_HEADERS, crewCubedServiceErrorSchema } from '@rerun/contracts'
import { CREW_UPGRADES_PAGE, type UpgradesResult } from '../../shared/crew-upgrades/channels'
import { LOCAL_ORIGIN } from '../url-policy'

export type ServiceCall = { url: string; init: RequestInit }
export type UpgradesPath = '/v1/upgrades' | '/v1/upgrades/billing' | '/v1/upgrades/credits'

export function upgradesCall(service: string, token: string, workspace: string, path: UpgradesPath, body?: unknown): ServiceCall {
    return serviceRequest(service, token, workspace, path, body === undefined && path === '/v1/upgrades' ? 'GET' : 'POST', body)
}

// A call to the Crew Cubed service as the person signed in to the main window, in its workspace.
export function serviceRequest(service: string, token: string, workspace: string, path: string, method: 'GET' | 'POST' | 'PUT', body?: unknown): ServiceCall {
    return {
        url: `${service}${path}`,
        init: {
            method,
            headers: { accept: 'application/json', authorization: `Bearer ${token}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: workspace, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
            body: body === undefined ? undefined : JSON.stringify(body),
        },
    }
}

export function readAnswer<T>(status: number, payload: unknown, schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } }): UpgradesResult<T> {
    if (status >= 200 && status < 300) {
        const parsed = schema.safeParse(payload)
        return parsed.success ? { ok: true, value: parsed.data } : { ok: false, message: null }
    }
    const failure = crewCubedServiceErrorSchema.safeParse(payload)
    return { ok: false, message: failure.success ? failure.data.error.message : null }
}

// Only Crew Cubed's own pay page (on the service) and Stripe's own pages open in the payment window.
export function isPaymentPage(raw: string, service: string | null): boolean {
    try {
        const url = new URL(raw)
        if (url.protocol !== 'https:') return false
        if (url.hostname === 'checkout.stripe.com' || url.hostname === 'billing.stripe.com') return true
        return !!service && url.origin === new URL(service).origin && /^\/v1\/pay\/[0-9a-f-]{36}$/.test(url.pathname)
    } catch {
        return false
    }
}

export function isUpgradesPage(raw: string): boolean {
    try {
        const url = new URL(raw)
        return `${url.protocol}//${url.host}` === LOCAL_ORIGIN && url.pathname === CREW_UPGRADES_PAGE
    } catch {
        return false
    }
}

// The payment window skips the pay page's own step (Jason, 2026-12-16): the service sends it straight on
// to Stripe's checkout. Stripe's pages are loaded as they are.
export function paymentWindowUrl(raw: string, service: string | null): string | null {
    if (!isPaymentPage(raw, service)) return null
    const url = new URL(raw)
    if (url.hostname.endsWith('stripe.com')) return url.toString()
    url.searchParams.set('go', '1')
    return url.toString()
}

// Stripe's pages, and the service's pay page on the way to them, stay in the payment window.
export function staysInPaymentWindow(raw: string, service: string | null): boolean {
    try {
        const url = new URL(raw)
        if (url.protocol !== 'https:') return false
        if (url.hostname === 'stripe.com' || url.hostname.endsWith('.stripe.com')) return true
        return isPaymentPage(raw, service)
    } catch {
        return false
    }
}

// A window as big as asked, or as the window it opens over allows, centred on that window.
export type Bounds = { x: number; y: number; width: number; height: number }
export function centredOver(parent: Bounds | null, width: number, height: number): Bounds | { width: number; height: number } {
    if (!parent) return { width, height }
    const w = Math.min(width, Math.max(360, parent.width - 48))
    const h = Math.min(height, Math.max(480, parent.height - 48))
    return { x: Math.round(parent.x + (parent.width - w) / 2), y: Math.round(parent.y + (parent.height - h) / 2), width: w, height: h }
}

// Crew Cubed's own billing sign-in at Stripe, for a workspace whose plan the service cannot find.
export const BILLING_SIGN_IN = 'https://billing.stripe.com/p/login/6oU7sKeK080og1E2ExaZi01'
// What the organization brand's Payment page may say, which the hub's Billing opens: today's sign-in, the one of
// the Stripe account left on 2026-12-12, and the service's own page (docs/crew-cubed/upgrades.md).
const BILLING_LINKS = [BILLING_SIGN_IN, 'https://billing.stripe.com/p/login/4gM14m5QS7v30Y29IEbZe01']

export function isBillingLink(raw: string, service: string | null): boolean {
    try {
        const { origin, pathname } = new URL(raw)
        const page = `${origin}${pathname.replace(/\/+$/, '')}`
        return BILLING_LINKS.includes(page) || (!!service && page === `${new URL(service).origin}/v1/pay`)
    } catch {
        return false
    }
}
