// [CREW-CUBED] The few Stripe calls Upgrades needs (docs/crew-cubed/upgrades.md), on the Praesepe AI LLC
// account, over Stripe's REST API with the service's restricted key: no SDK in the service.
import { ServiceError } from './errors.js'

const STRIPE_API = 'https://api.stripe.com'
const SIGNATURE_TOLERANCE_SECONDS = 300

export type StripePrice = { id: string; unit_amount: number | null; currency: string; active: boolean; metadata?: Record<string, string> }
export type StripeSubscriptionItem = { id: string; quantity?: number; price: { id: string }; current_period_end?: number }
type CheckoutField = { key: string; text?: { value: string | null }; dropdown?: { value: string | null } }
export type PlanCheckout = {
    id: string
    mode: string
    status: string | null
    payment_status: string
    payment_link: string | null
    client_reference_id?: string | null
    customer_details: { email: string | null; name: string | null; business_name?: string | null; individual_name?: string | null } | null
    custom_fields?: CheckoutField[]
}
export type StripeInvoice = { object?: string; id?: string; billing_reason?: string | null }
export type StripeSubscription = {
    id: string
    status: string
    customer: string
    metadata: Record<string, string>
    items: { data: StripeSubscriptionItem[] }
    current_period_end?: number
    cancel_at_period_end?: boolean
    // A cancel set for a date; Stripe's newer billing mode uses it for "at the end of the period" too.
    cancel_at?: number | null
    pending_update: unknown
}

type FormValue = string | number | boolean | undefined | FormValue[] | { [key: string]: FormValue }

// Stripe's form encoding: `items[0][price]=p`, `metadata[workspaceId]=7`.
export function stripeForm(value: Record<string, FormValue>): URLSearchParams {
    const form = new URLSearchParams()
    const add = (prefix: string, entry: FormValue): void => {
        if (entry === undefined) return
        if (Array.isArray(entry)) entry.forEach((item, index) => add(`${prefix}[${index}]`, item))
        else if (typeof entry === 'object') for (const [key, item] of Object.entries(entry)) add(`${prefix}[${key}]`, item)
        else form.append(prefix, String(entry))
    }
    for (const [key, entry] of Object.entries(value)) add(key, entry)
    return form
}

export type StripeClient = ReturnType<typeof stripeClient>

export function stripeClient(secretKey: string, send: typeof fetch = fetch) {
    const call = async <T>(method: 'GET' | 'POST', path: string, body?: Record<string, FormValue>, idempotencyKey?: string): Promise<T> => {
        const res = await send(`${STRIPE_API}${path}`, {
            method,
            headers: { authorization: `Bearer ${secretKey}`, ...(body ? { 'content-type': 'application/x-www-form-urlencoded' } : {}), ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}) },
            body: body ? stripeForm(body).toString() : undefined,
            signal: AbortSignal.timeout(20_000),
        }).catch(() => null)
        const data = res ? ((await res.json().catch(() => null)) as (T & { error?: { message?: string; code?: string } }) | null) : null
        if (res?.status === 402 || data?.error?.code === 'card_declined') throw new ServiceError('paymentDeclined', 'Your card was declined. Update it under Billing and try again.')
        if (!res?.ok || !data) throw new ServiceError('paymentUnavailable', 'Payments are not reachable right now. Try again in a moment.')
        return data
    }
    return {
        price: (id: string) => call<StripePrice>('GET', `/v1/prices/${encodeURIComponent(id)}`),
        subscription: (id: string) => call<StripeSubscription>('GET', `/v1/subscriptions/${encodeURIComponent(id)}`),
        // The Checkout that started a subscription, or null when it began another way.
        sessionOf: async (subscriptionId: string) => (await call<{ data: { id: string; payment_link: string | null }[] }>('GET', `/v1/checkout/sessions?subscription=${encodeURIComponent(subscriptionId)}&limit=1`)).data[0] ?? null,
        customerOfSession: async (id: string) => (await call<{ customer: string | null }>('GET', `/v1/checkout/sessions/${encodeURIComponent(id)}`)).customer,
        checkoutOf: (id: string) => call<PlanCheckout>('GET', `/v1/checkout/sessions/${encodeURIComponent(id)}`),
        checkout: (body: Record<string, FormValue>) => call<{ id: string; url: string }>('POST', '/v1/checkout/sessions', body),
        updateSubscription: (id: string, body: Record<string, FormValue>, idempotencyKey: string) => call<StripeSubscription>('POST', `/v1/subscriptions/${encodeURIComponent(id)}`, body, idempotencyKey),
        portal: (customer: string, returnUrl: string) => call<{ url: string }>('POST', '/v1/billing_portal/sessions', { customer, return_url: returnUrl }),
    }
}

// Test keys only until Jason's GO: a live key is refused unless UPGRADES_LIVE is `on`.
export function isLiveKey(key: string): boolean {
    return /^(sk|rk)_live_/.test(key)
}

async function hmacHex(secret: string, payload: string): Promise<string> {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
    return [...new Uint8Array(signature)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

function constantTimeEqual(a: string, b: string): boolean {
    if (a.length !== b.length) return false
    let diff = 0
    for (let index = 0; index < a.length; index++) diff |= a.charCodeAt(index) ^ b.charCodeAt(index)
    return diff === 0
}

// The `Stripe-Signature` header: `t=<seconds>,v1=<hex>`, HMAC-SHA256 of `<t>.<raw body>` with the endpoint's secret.
export async function verifyStripeSignature(rawBody: string, header: string | null, secret: string, nowSeconds = Math.floor(Date.now() / 1000)): Promise<boolean> {
    if (!header) return false
    const parts = header.split(',').map(part => part.split('=') as [string, string])
    const timestamp = Number(parts.find(([name]) => name === 't')?.[1])
    const signatures = parts.filter(([name]) => name === 'v1').map(([, value]) => value)
    if (!Number.isFinite(timestamp) || signatures.length === 0 || Math.abs(nowSeconds - timestamp) > SIGNATURE_TOLERANCE_SECONDS) return false
    const expected = await hmacHex(secret, `${timestamp}.${rawBody}`)
    return signatures.some(signature => constantTimeEqual(signature, expected))
}
