import { serviceOriginFor } from '@/config/crew-cubed-service'
import { coreCrewAsTemplate } from '@/components/templates/core-crew-template'

import { BILLING_SIGN_IN, callService, planBillingUrl, ServiceCallError } from './crew-cubed-service'

jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: null, me: null }) }))
jest.mock('@/config/crew-cubed-service', () => ({ ...jest.requireActual('@/config/crew-cubed-service'), SERVICE_ORIGIN: 'https://s.test' }))

const caller = { accessToken: 'token', workspaceId: 7 }

describe('the Crew Cubed service on the phone', () => {
    it('picks the service by update channel, and none on a server the person picked', () => {
        expect(serviceOriginFor('production', false)).toBe('https://service.crewcubed.com')
        expect(serviceOriginFor('preview', false)).toBe('https://service.crewcubed.com')
        expect(serviceOriginFor('staging', false)).toBe('https://service-staging.crewcubed.com')
        expect(serviceOriginFor('production', true)).toBeNull()
    })

    it('sends the hub session and the workspace', async () => {
        const send = jest.fn(async () => new Response(JSON.stringify({ depts: [] }), { status: 200 }))
        await callService('https://s.test', caller, '/v1/depts', null, {}, send as unknown as typeof fetch)
        const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit]
        expect(url).toBe('https://s.test/v1/depts')
        expect(init.headers).toMatchObject({ Authorization: 'Bearer token', 'x-workspace-id': '7', 'x-time-zone': Intl.DateTimeFormat().resolvedOptions().timeZone })
    })

    it("shows the service's own words when it refuses", async () => {
        const send = jest.fn(async () => new Response(JSON.stringify({ error: { code: 'notAdmin', message: 'Only an admin of your workspace can do this.' } }), { status: 403 }))
        const failure = callService('https://s.test', caller, '/v1/depts', null, { method: 'POST', body: { name: 'Ops' } }, send as unknown as typeof fetch)
        await expect(failure).rejects.toBeInstanceOf(ServiceCallError)
        await expect(failure).rejects.toMatchObject({ code: 'notAdmin', message: 'Only an admin of your workspace can do this.' })
    })

    it("opens the plan's billing page, and Stripe's sign-in where the service finds no plan", async () => {
        const send = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ url: 'https://billing.stripe.com/p/session/x' }), { status: 200 }))
        expect(await planBillingUrl(caller)).toBe('https://billing.stripe.com/p/session/x')
        expect(JSON.parse(String(send.mock.calls[0]?.[1]?.body))).toEqual({ plan: true })
        send.mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 'notForSale', message: 'No upgrades yet.' } }), { status: 409 }))
        expect(await planBillingUrl(caller)).toBe(BILLING_SIGN_IN)
        send.mockRestore()
    })

    it('draws a Core Crew template with the library card, its members as Crew Members', () => {
        const template = coreCrewAsTemplate({ id: 't1', name: 'Sales Crew', description: 'Finds and follows up leads.', members: [{ name: 'Ann Lee', role: 'Rep' }], art: null })
        expect(template.title).toBe('Core Crew · Sales Crew')
        expect(template.slug).toBe('core-t1')
        expect(template.agents.map(agent => [agent.key, agent.name, agent.role])).toEqual([['m0_ann_lee', 'Ann Lee', 'Rep']])
        expect(coreCrewAsTemplate({ id: 't2', name: 'Core Crew · Ops', description: '', members: [], art: null }).title).toBe('Core Crew · Ops')
    })
})
