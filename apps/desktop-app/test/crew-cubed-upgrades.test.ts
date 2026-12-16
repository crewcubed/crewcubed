// [CREW-CUBED] Upgrades, the desktop's part (docs/crew-cubed/upgrades.md).
import { upgradesViewSchema } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'
import { isPaymentPage, isUpgradesPage, readAnswer, upgradesCall } from '../src/main/crew-cubed/upgrades-model'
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

describe('pages', () => {
    it("sends only Crew Cubed's pay page and Stripe's pages to the browser", () => {
        const service = 'https://service.crewcubed.com'
        expect(isPaymentPage('https://service.crewcubed.com/v1/pay/0b7c4a3e-1d2f-4e5a-9b8c-7d6e5f4a3b2c', service)).toBe(true)
        expect(isPaymentPage('https://service.crewcubed.com/v1/upgrades', service)).toBe(false)
        expect(isPaymentPage('https://billing.stripe.com/p/session/x', service)).toBe(true)
        expect(isPaymentPage('http://checkout.stripe.com/x', service)).toBe(false)
        expect(isPaymentPage('https://evil.test/v1/pay/0b7c4a3e-1d2f-4e5a-9b8c-7d6e5f4a3b2c', service)).toBe(false)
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
