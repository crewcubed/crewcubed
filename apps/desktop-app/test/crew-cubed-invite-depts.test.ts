// [CREW-CUBED] The Depts. picked in an invitation (docs/crew-cubed/invite-depts.md).
// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { homeWordsScript } from '../src/main/crew-cubed/home-words-script'
import { inviteDeptsScript } from '../src/main/crew-cubed/invite-depts-script'

const DEPTS = [{ id: 's', name: 'Sales' }, { id: 'h', name: 'HR' }]
const tick = () => new Promise(resolve => setTimeout(resolve, 0))
const box = () => document.querySelector('[data-crew-cubed-invite-depts]')
const chip = (id: string) => document.querySelector<HTMLButtonElement>(`[data-dept="${id}"]`)!

function page({ scope = 'assigned', view = { admin: true, depts: DEPTS, picks: [] as { email: string; deptIds: string[] }[] }, saved = { ok: true, message: null as string | null } } = {}) {
    document.body.innerHTML =
        '<div id="form"><div><input type="email" value="Ann@Shop.com"><button id="invite">Invite</button></div><div><button role="combobox"></button><button role="combobox" id="scope"></button></div></div>' +
        '<div><span class="truncate"><span class="truncate"><span class="text-muted-foreground">bob@shop.com</span></span></span><span id="later">assign later</span></div>'
    const trigger = document.getElementById('scope') as unknown as Record<string, unknown>
    const props = { value: scope, onValueChange: () => {} }
    trigger.__reactFiber$x = { memoizedProps: props }
    const sent = vi.fn()
    document.getElementById('invite')!.addEventListener('click', sent)
    const api = { inviteDepts: vi.fn(async () => structuredClone(view)), saveInviteDepts: vi.fn(async (_email: string, _deptIds: string[]) => saved) }
    ;(window as unknown as { crewCubedPage: unknown }).crewCubedPage = api
    const draw = new Function(`
        const soon = () => drawInviteDepts()
        const propsUp = (node, test) => { const props = node.__reactFiber$x?.memoizedProps; return props && test(props) ? props : null }
        ${homeWordsScript()}
        ${inviteDeptsScript()}
        return drawInviteDepts`)() as () => void
    draw()
    return { api, sent, draw, props, invite: () => document.getElementById('invite')!.click() }
}

// Each page's script listens on the document: the last one's go with it.
const listening: Parameters<typeof document.addEventListener>[] = []
const listen = document.addEventListener.bind(document)
document.addEventListener = (...args: Parameters<typeof listen>) => { listening.push(args); listen(...args) }
beforeEach(() => {
    for (const args of listening.splice(0)) document.removeEventListener(...args)
    document.body.replaceWith(document.createElement('body'))
})

describe('picking Depts. in an invitation', () => {
    it('offers the Depts. only when they are to be chosen, and only to an admin', async () => {
        const p = page({ scope: 'all' })
        await tick()
        expect(box()).toBeNull()
        p.props.value = 'assigned'
        p.draw()
        expect([...box()!.querySelectorAll('button')].map(b => b.textContent)).toEqual(['Sales', 'HR'])
        page({ view: { admin: false, depts: [], picks: [] } })
        await tick()
        expect(box()).toBeNull()
    })

    it('saves several picks before the invitation goes out, once', async () => {
        const p = page()
        await tick()
        chip('s').click()
        chip('h').click()
        expect(chip('s').getAttribute('aria-pressed')).toBe('true')
        p.invite()
        expect(p.sent).not.toHaveBeenCalled()
        await tick()
        expect(p.api.saveInviteDepts).toHaveBeenCalledWith('ann@shop.com', ['s', 'h'])
        expect(p.sent).toHaveBeenCalledTimes(1)
        expect(chip('s').getAttribute('aria-pressed')).toBe('false')
    })

    it('sends nothing when the picks could not be saved, and says why', async () => {
        const p = page({ saved: { ok: false, message: 'This person is already in your workspace.' } })
        await tick()
        chip('s').click()
        p.invite()
        await tick()
        expect(p.sent).not.toHaveBeenCalled()
        expect(box()!.querySelector('[role="alert"]')!.textContent).toBe('This person is already in your workspace.')
    })

    it('leaves the hub alone with none picked, and clears picks left from an earlier invitation', async () => {
        const none = page()
        await tick()
        none.invite()
        expect(none.sent).toHaveBeenCalledTimes(1)
        expect(none.api.saveInviteDepts).not.toHaveBeenCalled()

        for (const args of listening.splice(0)) document.removeEventListener(...args)
        const again = page({ scope: 'all', view: { admin: true, depts: DEPTS, picks: [{ email: 'ann@shop.com', deptIds: ['s'] }] } })
        await tick()
        again.invite()
        await tick()
        expect(again.api.saveInviteDepts).toHaveBeenCalledWith('ann@shop.com', [])
        expect(again.sent).toHaveBeenCalledTimes(1)
    })

    it('names the picked Depts. under a pending invitation', async () => {
        page({ view: { admin: true, depts: DEPTS, picks: [{ email: 'bob@shop.com', deptIds: ['s', 'h'] }] } })
        await tick()
        expect(document.getElementById('later')!.textContent).toBe('Sales, HR')
    })
})
