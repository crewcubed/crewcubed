// [CREW-CUBED] The crew's time zone (docs/crew-cubed/designs/check-in-time-zone.md).
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import { cleanAsks, isOwnAdmin, mayAsk, zoneOfAgent, zoneQuestion } from '../src/main/crew-cubed/time-zone-model'
import { CLOSE_SETTINGS, PAGE_IS_BUSY, saveZoneScript } from '../src/main/crew-cubed/time-zone-script'

const DAY = 24 * 60 * 60 * 1000
const WINTER = new Date('2026-12-29T20:00:00Z')
const run = <T>(script: string) => (0, eval)(script) as T

afterEach(() => {
    document.body.innerHTML = ''
    history.replaceState(null, '', '/')
})

describe('when the app asks for the time zone', () => {
    it('asks an admin who is a member, never a member, never our own team', () => {
        const me = { user: { id: 'u1' } }
        expect(isOwnAdmin(me, [{ id: 'u1', role: 'admin' }])).toBe(true)
        expect(isOwnAdmin(me, [{ id: 'u1', role: 'member' }])).toBe(false)
        expect(isOwnAdmin(me, [{ id: 'u2', role: 'admin' }, { id: 'u1', name: 'Crew Cubed' }])).toBe(false)
        expect(isOwnAdmin(null, [{ role: 'admin' }])).toBe(false)
        expect(isOwnAdmin(me, null)).toBe(false)
    })

    it('tells no zone from an answer that does not say', () => {
        expect(zoneOfAgent({ detail: { config: { timezone: null } } })).toBeNull()
        expect(zoneOfAgent({ detail: { config: { timezone: 'UTC' } } })).toBe('UTC')
        for (const answer of [null, {}, { detail: null }, { detail: { config: {} } }]) expect(zoneOfAgent(answer)).toBeUndefined()
    })

    it('leaves a workspace alone for seven days, and only that one', () => {
        const asks = cleanAsks({ '7': 1000, x: 5, '8': 'soon' })
        expect(asks).toEqual({ '7': 1000 })
        expect(mayAsk(asks, '7', 1000 + 6 * DAY)).toBe(false)
        expect(mayAsk(asks, '7', 1000 + 7 * DAY)).toBe(true)
        expect(mayAsk(asks, '8', 1000)).toBe(true)
        expect(cleanAsks([1])).toEqual({})
    })
})

describe('the question', () => {
    it('names the place, the workspace and what UTC does to a reminder', () => {
        const asked = zoneQuestion('America/Los_Angeles', 'Da House', WINTER)
        expect(asked).toMatchObject({ zone: 'America/Los_Angeles', message: 'Set your crew to Los Angeles time?', buttons: ['Use Los Angeles Time', 'Not Now'] })
        expect(asked?.detail).toMatch(/^Da House has no time zone yet, so your Crew Members go by UTC\. A 9:00 AM reminder would reach you at 1:00\sAM\./)
    })

    it('gives no example where 9:00 AM is 9:00 AM', () => {
        expect(zoneQuestion('Europe/London', null, WINTER)?.detail).toMatch(/^This workspace has no time zone yet, so your Crew Members go by UTC\. Reminders/)
        expect(zoneQuestion('Asia/Tokyo', null, WINTER)?.detail).toContain('6:00')
    })

    it('asks nothing on a computer set to UTC', () => {
        for (const zone of ['UTC', 'Etc/UTC', '', 'Mars/Olympus']) expect(zoneQuestion(zone, null, WINTER)).toBeNull()
    })
})

// General as the hosted page keeps it: the picker opens a searchable list, a change brings the Save bar, saving takes it away.
function generalPage(zones: Record<string, string>, { shown = 'UTC', keeps = true } = {}) {
    const saved: string[] = []
    let zone = shown
    document.body.innerHTML = `<div data-settings-view="true"><form><button type="button" data-slot="popover-trigger">Logo</button><button type="button" data-slot="popover-trigger" id="zone">${shown}</button></form></div>`
    const form = document.querySelector('form') as HTMLFormElement
    const picker = document.getElementById('zone') as HTMLButtonElement
    form.addEventListener('submit', (event) => {
        event.preventDefault()
        if (!keeps) return
        saved.push(zone)
        form.querySelector('[type="submit"]')?.remove()
    })
    picker.addEventListener('click', () => {
        const list = document.createElement('div')
        list.setAttribute('role', 'dialog')
        list.innerHTML = '<input cmdk-input=""><div></div>'
        document.body.append(list)
        const input = list.querySelector('input') as HTMLInputElement
        input.addEventListener('input', () => {
            const options = Object.keys(zones).filter((name) => `${name} ${zones[name]}`.includes(input.value))
            ;(list.lastElementChild as HTMLElement).replaceChildren(
                ...options.map((name) => {
                    const item = document.createElement('div')
                    item.setAttribute('cmdk-item', '')
                    item.textContent = name
                    item.addEventListener('click', () => {
                        zone = picker.textContent = name
                        list.remove()
                        const save = document.createElement('button')
                        save.type = 'submit'
                        form.append(save)
                    })
                    return item
                }),
            )
        })
    })
    return saved
}

describe("saving it through the page's own form", () => {
    it('picks exactly that zone and saves', async () => {
        const saved = generalPage({ 'America/Los_Angeles/Other': '', 'America/Los_Angeles': '' })
        expect(await run<Promise<boolean>>(saveZoneScript('America/Los_Angeles'))).toBe(true)
        expect(saved).toEqual(['America/Los_Angeles'])
    })

    it('finds a zone the device still calls by its former name', async () => {
        const saved = generalPage({ 'Asia/Kolkata': 'Asia/Calcutta', 'Asia/Tokyo': '' })
        expect(await run<Promise<boolean>>(saveZoneScript('Asia/Calcutta'))).toBe(true)
        expect(saved).toEqual(['Asia/Kolkata'])
    })

    it('never touches a zone somebody set meanwhile', async () => {
        const saved = generalPage({ 'America/Los_Angeles': '' }, { shown: 'Europe/Paris' })
        expect(await run<Promise<boolean>>(saveZoneScript('America/Los_Angeles'))).toBe(false)
        expect(saved).toEqual([])
    }, 10_000)

    it('waits while Settings or a dialog is open, and closes Settings afterwards', () => {
        expect(run(PAGE_IS_BUSY)).toBe(false)
        document.body.innerHTML = '<div role="dialog"></div>'
        expect(run(PAGE_IS_BUSY)).toBe(true)
        history.replaceState(null, '', '/?workspace=7&settings=general')
        let told = 0
        addEventListener('popstate', () => told++, { once: true })
        run(CLOSE_SETTINGS)
        expect([location.search, told]).toEqual(['?workspace=7', 1])
    })
})
