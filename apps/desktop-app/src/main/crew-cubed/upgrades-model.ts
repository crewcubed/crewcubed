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
    return {
        url: `${service}${path}`,
        init: {
            method: body === undefined && path === '/v1/upgrades' ? 'GET' : 'POST',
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

// Only Crew Cubed's own pay page (on the service) and Stripe's billing portal leave the app for the browser.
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
