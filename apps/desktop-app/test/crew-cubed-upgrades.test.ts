// [CREW-CUBED] Upgrades, the desktop's part (docs/crew-cubed/upgrades.md).
import { upgradesViewSchema } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'
import { BILLING_SIGN_IN, centredOver, isBillingLink, isPaymentPage, isUpgradesPage, paymentWindowUrl, readAnswer, staysInPaymentWindow, upgradesCall } from '../src/main/crew-cubed/upgrades-model'
import { upgradesText } from '../src/shared/crew-upgrades/strings'

describe('upgradesCall', () => {
    it('reads with GET and changes with POST, as the person, for the workspace', () => {
        const read = upgradesCall('https://service.test', 'tok', '7', '/v1/upgrades')
        expect(read.url).toBe('https://service.test/v1/upgrades')
        expect(read.init.method).toBe('GET')
        expect(read.init.headers).toMatchObject({ authorization: 'Bearer tok', 'x-workspace-id': '7' })
        const change = upgradesCall('https://service.test', 'tok', '7', '/v1/upgrades', { machineSize: 'medium' })
        expect(change.init.method).toBe('POST')
        expect(change.init.body).toBe('{"machineSize":"medium"}')
        expect(upgradesCall('https://service.test', 'tok', '7', '/v1/upgrades/billing', {}).init.method).toBe('POST')
        expect(upgradesCall('https://service.test', 'tok', '7', '/v1/upgrades/credits', { priceId: 'p' }).init.method).toBe('POST')
    })
})

describe('readAnswer', () => {
    it("passes on the service's own sentence when it refuses", () => {
        expect(readAnswer(409, { error: { code: 'machineTooFull', message: 'Free some space first.' } }, upgradesViewSchema)).toEqual({ ok: false, message: 'Free some space first.' })
        expect(readAnswer(500, null, upgradesViewSchema)).toEqual({ ok: false, message: null })
    })

    it('refuses an answer of the wrong shape', () => {
        expect(readAnswer(200, { nope: true }, upgradesViewSchema)).toEqual({ ok: false, message: null })
    })
})

describe('Settings → Billing', () => {
    const service = 'https://service.crewcubed.com'
    it("knows Crew Cubed's own billing pages and nobody else's", () => {
        expect(isBillingLink(BILLING_SIGN_IN, service)).toBe(true)
        expect(isBillingLink(`${BILLING_SIGN_IN}/?prefilled_email=a`, service)).toBe(true)
        expect(isBillingLink('https://billing.stripe.com/p/login/4gM14m5QS7v30Y29IEbZe01', service)).toBe(true)
        expect(isBillingLink(`${service}/v1/pay`, service)).toBe(true)
        expect(isBillingLink('https://billing.stripe.com/p/login/somebodyelse', service)).toBe(false)
        expect(isBillingLink('https://crewcubed.com/help', service)).toBe(false)
        expect(isBillingLink('nope', null)).toBe(false)
        expect(isPaymentPage(BILLING_SIGN_IN, service)).toBe(true)
    })
})

describe('pages', () => {
    it("sends only Crew Cubed's pay page and Stripe's pages to the browser", () => {
        const service = 'https://service.crewcubed.com'
        expect(isPaymentPage('https://service.crewcubed.com/v1/pay/0b7c4a3e-1d2f-4e5a-9b8c-7d6e5f4a3b2c', service)).toBe(true)
        expect(isPaymentPage('https://service.crewcubed.com/v1/upgrades', service)).toBe(false)
        expect(isPaymentPage('https://billing.stripe.com/p/session/x', service)).toBe(true)
        expect(isPaymentPage('http://checkout.stripe.com/x', service)).toBe(false)
        expect(isPaymentPage('https://evil.test/v1/pay/0b7c4a3e-1d2f-4e5a-9b8c-7d6e5f4a3b2c', service)).toBe(false)
    })

    it('skips the pay page in the payment window and loads Stripe as it is', () => {
        const service = 'https://service.crewcubed.com'
        expect(paymentWindowUrl('https://service.crewcubed.com/v1/pay/0b7c4a3e-1d2f-4e5a-9b8c-7d6e5f4a3b2c', service)).toBe('https://service.crewcubed.com/v1/pay/0b7c4a3e-1d2f-4e5a-9b8c-7d6e5f4a3b2c?go=1')
        expect(paymentWindowUrl('https://billing.stripe.com/p/session/x', service)).toBe('https://billing.stripe.com/p/session/x')
        expect(paymentWindowUrl('https://evil.test/x', service)).toBeNull()
    })

    it("keeps Stripe's pages in the payment window and lets the way back close it", () => {
        const service = 'https://service.crewcubed.com'
        expect(staysInPaymentWindow('https://checkout.stripe.com/c/pay/cs_1', service)).toBe(true)
        expect(staysInPaymentWindow('https://hooks.stripe.com/3d_secure/x', service)).toBe(true)
        expect(staysInPaymentWindow('https://service.crewcubed.com/v1/pay/0b7c4a3e-1d2f-4e5a-9b8c-7d6e5f4a3b2c?go=1', service)).toBe(true)
        expect(staysInPaymentWindow('https://crewcubed.com/?upgrades=paid', service)).toBe(false)
        expect(staysInPaymentWindow('https://evilstripe.com/x', service)).toBe(false)
    })

    it('centres a window over the workspace and fits it inside', () => {
        expect(centredOver({ x: 100, y: 50, width: 1400, height: 900 }, 520, 760)).toEqual({ x: 540, y: 120, width: 520, height: 760 })
        expect(centredOver({ x: 0, y: 0, width: 800, height: 600 }, 520, 760)).toEqual({ x: 140, y: 24, width: 520, height: 552 })
        expect(centredOver(null, 520, 760)).toEqual({ width: 520, height: 760 })
    })

    it("answers the Upgrades page and no other", () => {
        expect(isUpgradesPage('rerun-shell://app/crew-upgrades.html')).toBe(true)
        expect(isUpgradesPage('rerun-shell://app/crew-bar.html')).toBe(false)
        expect(isUpgradesPage('https://app.crewcubed.com/crew-upgrades.html')).toBe(false)
    })

    it('fills in the words', () => {
        expect(upgradesText('perMonth', { price: '$20.00' })).toBe('$20.00 a month')
    })
})
