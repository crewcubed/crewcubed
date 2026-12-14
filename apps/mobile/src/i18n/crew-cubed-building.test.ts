import { messagesFor } from './messages'

// [CREW-CUBED] Building: English says Building for a group of coworkers; other languages keep Box, and
// a Box that is the machine stays a Box, in every language.
describe('Box becomes Building in English', () => {
    it('renames the group, keeps the machine', () => {
        const english = messagesFor('en')
        expect(english.mobileCoworker.access.noBoxYet).toBe('This workspace has no Building yet. Create one at {host}.')
        expect(english.mobileHitl.receipts.storedOnBox).toBe('Stored on the Box. The coworker only sees the names.')
    })

    it('says each language\'s own word, and keeps the machine and the namespaces as they are', () => {
        expect(messagesFor('fr').mobileCoworker.access.noBoxYet).toContain('Bâtiment')
        expect(messagesFor('ja').mobileCoworker.access.noBoxYet).toContain('ビル')
        expect(messagesFor('de').mobileHitl.receipts.storedOnBox).toMatch(/\bBox\b/)
        expect(Object.keys(messagesFor('fr')).sort()).toEqual(Object.keys(messagesFor('en')).sort())
    })
})
