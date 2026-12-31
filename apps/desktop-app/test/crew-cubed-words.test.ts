// [CREW-CUBED] A Personal workspace: the desktop's own texts say Butler, Home Base and Home Crew.
import { afterEach, describe, expect, it } from 'vitest'
import type { LeadKind } from '@rerun/contracts'

import { ownLibraryTemplates } from '../src/main/crew-cubed/library-catalogue'
import { blocksStrings, PAGE_STRINGS } from '../src/shared/crew-blocks/strings'
import { requestsText } from '../src/shared/crew-requests/strings'
import { crewShellStrings } from '../src/shared/crew-shell/strings'
import { openLead, setLeadSource } from '../src/shared/crew-words'

let lead: LeadKind = 'chief'

describe('the texts of the open workspace', () => {
    afterEach(() => {
        lead = 'chief'
        setLeadSource(null)
        delete (globalThis as { crewLead?: unknown }).crewLead
    })

    it('follow its lead, also in texts a window took when it opened', () => {
        setLeadSource(() => lead)
        const blocks = blocksStrings('en')
        const island = crewShellStrings().island
        expect([blocks.title, blocks.chiefsOffice, blocks.coreCrewsTab, island.askChief, requestsText('title')]).toEqual(['Crew HQ', 'Chief’s Office', 'Core Crews', 'Ask Chief', 'Chief Needs Your OK'])
        lead = 'butler'
        expect([blocks.title, blocks.chiefsOffice, blocks.coreCrewsTab, island.askChief, requestsText('title')]).toEqual(['Home Base', 'Butler’s Office', 'Home Crews', 'Ask Butler', 'Butler Needs Your OK'])
        expect(crewShellStrings().dock.chiefStar).toBe('Butler')
        expect(requestsText('unknownHint')).toBe('If nobody in your home asked for it, decline it.')
        expect(requestsText('intro', { workspace: 'The Lees' })).toBe('Butler asks for this in The Lees. Nothing changes until you approve it.')
        lead = 'chief'
        expect([blocks.title, island.askChief]).toEqual(['Crew HQ', 'Ask Chief'])
    })

    it('leave nothing of a Work workspace in a Personal one', () => {
        const said = JSON.stringify([PAGE_STRINGS.butler, crewShellStrings()].map(pack => JSON.parse(JSON.stringify(pack)) as unknown))
        expect(JSON.stringify(PAGE_STRINGS.butler)).not.toMatch(/\bChief\b|Crew HQ|Core Crew|\bDepts?\./)
        expect(JSON.stringify(PAGE_STRINGS.butler)).toContain('Wing')
        expect(said).toContain('Home Base')
        expect(PAGE_STRINGS.chief.title).toBe('Crew HQ')
    })

    it('are asked of the window’s preload where no one else says, and are those of Chief when it cannot answer', () => {
        expect(openLead()).toBe('chief')
        ;(globalThis as { crewLead?: unknown }).crewLead = { kind: () => 'butler' }
        expect(openLead()).toBe('butler')
        expect(blocksStrings('en').menu).toBe('Home Base')
        ;(globalThis as { crewLead?: unknown }).crewLead = { kind: () => { throw new Error('gone') } }
        expect(openLead()).toBe('chief')
    })
})

describe('the template library of each kind of workspace', () => {
    const row = (title: string) => ({ id: title, slug: title, title, category: 'other' })
    const all = [row('Core Crew'), row('Core Crew · Barbershops'), row('Home Crew'), row('Home Crew · Travel'), row('Inbox Helper')]

    it('lists the Core Crews in a Work workspace and no Home Crew', () => {
        expect(ownLibraryTemplates(all, {}, {}).map(each => [each.title, each.category])).toEqual([['Core Crew', 'core-crew'], ['Core Crew · Barbershops', 'core-crew'], ['Inbox Helper', 'other']])
    })

    it('lists only the Home Crew and the Personal Specialists in a Personal workspace', () => {
        expect(ownLibraryTemplates(all, {}, {}, true).map(each => [each.title, each.category])).toEqual([['Home Crew', 'core-crew'], ['Travel', 'other']])
    })
})
