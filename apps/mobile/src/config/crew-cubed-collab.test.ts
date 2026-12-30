// [CREW-CUBED] When the phone app has Crew Collab at all, and that it speaks every language.
import { LOCALES } from '@rerun/i18n'

import { COLLAB_ORIGIN, collabFor } from '@/config/crew-cubed-collab'
import { messagesFor } from '@/i18n/messages'

const COLLAB = 'https://collab.example'
const HUB = 'https://app.crewcubed.com'

const eas: { build: Record<string, { env?: Record<string, string> }> } = require('../../eas.json')

describe('the address of Collab', () => {
    it('is unset in every build profile, and in the app as it is built today', () => {
        expect(COLLAB_ORIGIN).toBeNull()
        for (const { env } of Object.values(eas.build)) expect(Object.keys(env ?? {})).not.toContain('EXPO_PUBLIC_CREW_CUBED_COLLAB_URL')
        expect(collabFor({ name: 'production', apiUrl: HUB }, undefined)).toBeNull()
        expect(collabFor({ name: 'production', apiUrl: HUB }, '')).toBeNull()
    })

    it('goes with our own hub only', () => {
        expect(collabFor({ name: 'production', apiUrl: HUB }, COLLAB)).toBe(COLLAB)
        expect(collabFor({ name: 'local', apiUrl: 'http://localhost:3050' }, 'http://127.0.0.1:4100')).toBe('http://127.0.0.1:4100')
        expect(collabFor({ name: 'custom', apiUrl: 'https://rerun.example' }, COLLAB)).toBeNull()
        expect(collabFor({ name: 'staging', apiUrl: 'https://staging.example' }, COLLAB)).toBeNull()
        expect(collabFor({ name: 'production', apiUrl: HUB }, 'http://collab.example')).toBeNull()
    })
})

describe('its words', () => {
    it.each(LOCALES)('are all there in %s', locale => {
        const texts = messagesFor(locale).mobileCollab
        const english = messagesFor('en').mobileCollab
        for (const key of ['opening', 'sign-in', 'busy', 'offline', 'failed', 'tryAgain'] as const) {
            expect(texts[key]).toBeTruthy()
            if (locale !== 'en') expect(texts[key]).not.toBe(english[key])
        }
    })
})
