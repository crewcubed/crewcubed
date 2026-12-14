import { messagesFor } from './messages'

// [CREW-CUBED] Building: English says Building for a group of coworkers; other languages keep Box, and
// a Box that is the machine stays a Box.
describe('Box becomes Building in English', () => {
    it('renames the group, keeps the machine', () => {
        const english = messagesFor('en')
        expect(english.mobileCoworker.access.noBoxYet).toBe('This workspace has no Building yet. Create one at {host}.')
        expect(english.mobileHitl.receipts.storedOnBox).toBe('Stored on the Box. The coworker only sees the names.')
    })

    it('leaves the other languages as they are', () => {
        expect(messagesFor('fr').mobileCoworker.access.noBoxYet).toMatch(/\bBox\b/)
    })
})
