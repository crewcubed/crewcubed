import { describe, expect, it } from 'vitest'
import { nameAnswer, namePage } from '../src/main/crew-cubed/name-form'
import { otherWorkspaceAsk, otherWorkspaceLine, otherWorkspaceReady, otherWorkspaceRow, readOtherCall, startOtherCall } from '../src/main/crew-cubed/other-workspace-model'

describe("the File menu's line for the plan's other workspace", () => {
    it('shows nothing unless there is one to turn on or one on its way', () => {
        expect(otherWorkspaceLine(null)).toBeNull()
        expect(otherWorkspaceLine({ state: 'unavailable' })).toBeNull()
        expect(otherWorkspaceLine({ kind: 'work', other: 'personal', state: 'unavailable' })).toBeNull()
        expect(otherWorkspaceLine({ kind: 'work', other: 'personal', state: 'ready', workspaceId: 9 })).toEqual({ label: 'Turn On Personal Workspace', enabled: false })
        expect(otherWorkspaceLine({ kind: 'work', other: 'personal', state: 'none' })).toEqual({ label: 'Turn On Personal Workspace…', enabled: true })
        expect(otherWorkspaceLine({ kind: 'personal', other: 'work', state: 'making' })).toEqual({ label: 'Setting Up Work Workspace…', enabled: false })
    })

    it('offers it under the list of workspaces, and a way in only to who turned it on here', () => {
        expect(otherWorkspaceRow(null, false)).toBeNull()
        expect(otherWorkspaceRow({ kind: 'work', other: 'personal', state: 'unavailable' }, false)).toBeNull()
        expect(otherWorkspaceRow({ kind: 'work', other: 'personal', state: 'none' }, false)).toEqual({ label: 'Add Personal', tag: 'Free Upgrade', enabled: true })
        expect(otherWorkspaceRow({ kind: 'personal', other: 'work', state: 'making' }, false)).toEqual({ label: 'Setting Up Work…', tag: null, enabled: false })
        expect(otherWorkspaceRow({ kind: 'work', other: 'personal', state: 'ready', workspaceId: 9 }, false)).toBeNull()
        expect(otherWorkspaceRow({ kind: 'work', other: 'personal', state: 'ready', workspaceId: 9 }, true)).toEqual({ label: 'Open Personal', tag: 'New', enabled: true, opens: 9 })
    })

    it('offers the opposite of what is open, and nothing more once the plan has both', () => {
        for (const [kind, other, name] of [['work', 'personal', 'Personal'], ['personal', 'work', 'Work']] as const) {
            expect(otherWorkspaceRow({ kind, other, state: 'none' }, false)?.label).toBe(`Add ${name}`)
            expect(otherWorkspaceLine({ kind, other, state: 'none' })).toEqual({ label: `Turn On ${name} Workspace…`, enabled: true })
            expect(otherWorkspaceRow({ kind, other, state: 'ready', workspaceId: 9 }, false)).toBeNull()
            expect(otherWorkspaceLine({ kind, other, state: 'ready', workspaceId: 9 })).toEqual({ label: `Turn On ${name} Workspace`, enabled: false })
        }
    })

    it('asks first, naming the lead the service gave', () => {
        const personal = otherWorkspaceAsk({ kind: 'work', other: 'personal', state: 'none', lead: 'Butler', dept: 'Home Base' })
        expect(personal.message).toBe('Turn on your Personal workspace?')
        expect(personal.detail).toBe('A second workspace for your home and personal life, kept apart from work. It is included in your plan and gets its own monthly credits. Butler leads your crew there.')
        expect(personal).toMatchObject({ label: 'What should it be called?', placeholder: 'My Home', max: 45, submit: 'Turn On', cancel: 'Cancel' })
        const work = otherWorkspaceAsk({ kind: 'personal', other: 'work', state: 'none', lead: 'Chief', dept: 'Crew HQ' })
        expect(work.message).toBe('Turn on your Work workspace?')
        expect(work.placeholder).toBe('My Business')
        expect(work.detail).toContain('Chief leads your crew there.')
    })

    it('says where the lead is waiting once it is ready', () => {
        expect(otherWorkspaceReady({ kind: 'work', other: 'personal', state: 'ready', workspaceId: 41, lead: 'Butler', dept: 'Home Base' })).toEqual({
            message: 'Your Personal workspace is ready',
            detail: 'Butler is waiting for you in Home Base. You can also open it later from your list of workspaces.',
            buttons: ['Open It', 'Later'],
        })
    })

    it('names no lead of its own, and never the maker: what it says of the lead is what the service said', () => {
        const bare = JSON.stringify([otherWorkspaceLine({ kind: 'personal', other: 'work', state: 'none' }), otherWorkspaceLine({ kind: 'work', other: 'personal', state: 'making' }), otherWorkspaceAsk({ kind: 'personal', other: 'work', state: 'none' }), otherWorkspaceReady({ kind: 'work', other: 'personal', state: 'ready' })])
        expect(bare).not.toMatch(/Chief|Butler|Crew HQ|Home Base|Core Crew|Home Crew|Dept\.|rerun/i)
    })

    it('calls the service as the person, in the open workspace', () => {
        expect(readOtherCall('https://s.test', 'token', '7')).toMatchObject({ url: 'https://s.test/v1/workspaces/other', init: { method: 'GET', headers: { authorization: 'Bearer token', 'x-workspace-id': '7' } } })
        expect(startOtherCall('')('https://s.test', 'token', '7').init).toMatchObject({ method: 'POST', body: '{}' })
        expect(startOtherCall('The Lees')('https://s.test', 'token', '7').init).toMatchObject({ method: 'POST', body: '{"name":"The Lees"}' })
    })

    it('asks for the name on a page without scripts, with every word made safe', () => {
        const page = namePage({ message: 'Turn on <b>?', detail: 'a & b', label: 'Name', placeholder: '"><script>x</script>', max: 45, submit: 'Turn On', cancel: 'Cancel' })
        expect(page).not.toMatch(/<script|<b>/)
        expect(page).toContain("default-src 'none'")
        expect(page).toContain('maxlength="45"')
        // Return presses the first button of the form.
        expect(page.indexOf('value="go"')).toBeLessThan(page.indexOf('value="cancel"'))
    })

    it('reads the name from the form, and nothing from anywhere else', () => {
        expect(nameAnswer('https://name.invalid/?name=+The+Lees+%26+Co+&do=go')).toBe('The Lees & Co')
        expect(nameAnswer('https://name.invalid/?name=&do=go')).toBe('')
        expect(nameAnswer('https://name.invalid/?name=The+Lees&do=cancel')).toBeNull()
        expect(nameAnswer('https://elsewhere.test/?name=x&do=go')).toBeNull()
    })
})
