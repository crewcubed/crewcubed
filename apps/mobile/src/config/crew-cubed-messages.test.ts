// [CREW-CUBED] The texts Crew Cubed adds reach every pack, without touching packages/i18n.
import { LOCALES } from '@rerun/i18n'

import { CREW_CUBED_MESSAGES } from '@/config/crew-cubed-messages'
import { messagesFor } from '@/i18n/messages'

type Texts = { [key: string]: string | Texts }

// A text merged as if it were a group ends up as its letters under '0', '1', '2'…, and the screen shows its key.
const splitTexts = (texts: Texts, path = ''): string[] =>
    Object.entries(texts).flatMap(([key, value]) => (typeof value === 'string' ? [] : '0' in value ? [`${path}${key}`] : splitTexts(value, `${path}${key}.`)))

describe('Crew Cubed texts', () => {
    it.each(LOCALES)('reach the %s pack', locale => {
        const messages = messagesFor(locale)
        expect(messages.mobileCoworker.look.cubeHint).toBe(CREW_CUBED_MESSAGES[locale].mobileCoworker.look.cubeHint)
        expect(messages.mobileCoworker.look.pickCube).toBe(CREW_CUBED_MESSAGES[locale].mobileCoworker.look.pickCube)
        expect(messages.mobileSettings.preferences.licenses).toBe(CREW_CUBED_MESSAGES[locale].mobileSettings.preferences.licenses)
    })

    it("keep Rerun's own texts of the same groups", () => {
        expect(messagesFor('en').mobileSettings.preferences.terms).toBe('Terms of Service')
    })

    it.each(LOCALES)('stay whole in the %s pack, in a group or directly under their screen', locale => {
        const messages = messagesFor(locale)
        expect(splitTexts(messages as unknown as Texts)).toEqual([])
        expect(messages.mobileWorkspaceName.menu).toBe('Rename Workspace')
    })
})
