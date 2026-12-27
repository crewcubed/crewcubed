import { afterEach, describe, expect, it, vi } from 'vitest'

import { AFFILIATE_COMMISSION_PERCENT, affiliateCommissionCents, proxyAffiliateApi } from './affiliate.js'
import { basePriceCents } from './billing.js'
import { WHITE_LABEL_MIN_WORKSPACES, whiteLabelMonthlyCents } from './white-label-pricing.js'

describe('affiliate commission', () => {
    it('gives the affiliate their share of each payment, to the cent', () => {
        expect(AFFILIATE_COMMISSION_PERCENT).toBe(30)
        expect(affiliateCommissionCents(2900)).toBe(870)
        expect(affiliateCommissionCents(27600)).toBe(8280)
        expect(affiliateCommissionCents(10000)).toBe(3000)
        expect(affiliateCommissionCents(1)).toBe(0)
    })

    it('earns on what the Pro plan and the smallest white label actually cost', () => {
        expect(affiliateCommissionCents(basePriceCents('monthly'))).toBe(870)
        expect(affiliateCommissionCents(basePriceCents('yearly'))).toBe(8280)
        expect(affiliateCommissionCents(whiteLabelMonthlyCents(WHITE_LABEL_MIN_WORKSPACES))).toBe(3000)
    })
})

// A body that never ends, counting what its reader pulled: the proof a read stopped at its cap.
function endlessBody(chunkBytes = 64 * 1024) {
    let pulled = 0
    const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
            pulled += chunkBytes
            controller.enqueue(new Uint8Array(chunkBytes).fill(0x20))
        },
    }, { highWaterMark: 0 })
    return { stream, pulled: () => pulled }
}

const trackRequest = (body: BodyInit | ReadableStream<Uint8Array>, headers: Record<string, string> = {}) =>
    new Request('https://app.test/r/track?x=1', { method: 'POST', body, headers: { 'content-type': 'application/json', ...headers }, duplex: 'half' } as RequestInit)

describe('proxyAffiliateApi', () => {
    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('answers 413 to a body that never ends, without reading it whole nor calling the vendor', async () => {
        const upstream = vi.fn()
        vi.stubGlobal('fetch', upstream)
        const body = endlessBody()

        const res = await proxyAffiliateApi(trackRequest(body.stream), 'track')

        expect(res.status).toBe(413)
        expect(body.pulled()).toBeLessThanOrEqual(128 * 1024)
        expect(upstream).not.toHaveBeenCalled()
    })

    it('answers 413 to a body announced past the cap, before reading it', async () => {
        const upstream = vi.fn()
        vi.stubGlobal('fetch', upstream)
        const body = endlessBody()

        const res = await proxyAffiliateApi(trackRequest(body.stream, { 'content-length': String(50 * 1024 * 1024) }), 'track')

        expect(res.status).toBe(413)
        expect(body.pulled()).toBeLessThanOrEqual(64 * 1024)
        expect(upstream).not.toHaveBeenCalled()
    })

    it('forwards a visit with its body and query to the vendor', async () => {
        const upstream = vi.fn(async (_url: URL, _init: RequestInit) => Response.json({ ok: true }))
        vi.stubGlobal('fetch', upstream)
        const visit = JSON.stringify({ url: 'https://rerun.build/?via=ana', referrer: '' })

        const res = await proxyAffiliateApi(trackRequest(visit, { 'cf-connecting-ip': '203.0.113.7' }), 'track')

        expect(res.status).toBe(200)
        const [url, init] = upstream.mock.calls[0]!
        expect(String(url)).toBe('https://api.affonso.io/v1/track?x=1')
        expect(new TextDecoder().decode(init.body as Uint8Array)).toBe(visit)
        expect(new Headers(init.headers).get('x-real-ip')).toBe('203.0.113.7')
    })
})
