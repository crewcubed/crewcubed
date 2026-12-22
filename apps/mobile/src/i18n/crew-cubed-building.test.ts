import { messagesFor } from './messages'

jest.unmock('@rerun/contracts')

// [CREW-CUBED] Dept.: English says Dept. for a group of coworkers and Crew Member for one; other languages keep Box, and
// a Box that is the machine stays a Box, in every language.
describe('Box becomes Dept. in English', () => {
    it('renames the group, keeps the machine', () => {
        const english = messagesFor('en')
        expect(english.mobileCoworker.access.noBoxYet).toBe('This workspace has no Dept. yet. Create one at {host}.')
        expect(english.mobileHitl.receipts.storedOnBox).toBe('Stored on the Box. The Crew Member only sees the names.')
        expect(english.mobileSettings.preferences.aiProviders).toBe('AI Providers')
        expect(english.mobileSettings.preferences.coworkerList).toBe('Crew Member List')
        expect(english.mobileSettings.preferences.groupByBox).toBe('By Dept.')
    })

    it('says each language\'s own word, and keeps the machine and the namespaces as they are', () => {
        expect(messagesFor('fr').mobileCoworker.access.noBoxYet).toContain('Bâtiment')
        expect(messagesFor('ja').mobileCoworker.access.noBoxYet).toContain('ビル')
        expect(messagesFor('de').mobileHitl.receipts.storedOnBox).toMatch(/\bBox\b/)
        expect(Object.keys(messagesFor('fr')).sort()).toEqual(Object.keys(messagesFor('en')).sort())
    })
})
