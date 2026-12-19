import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ BrowserWindow: {}, clipboard: {}, WebContentsView: class {} }))
vi.mock('../src/main/main-window', () => ({ currentTheme: () => 'light' }))
vi.mock('../src/main/messages', () => ({ shellLocale: () => 'en' }))

import { emailLinkBarHtml, linkFromClipboard } from '../src/main/crew-cubed/email-link-bar'
import { EMAIL_LINK_TEXTS } from '../src/main/crew-cubed/email-link-texts'
import { SUPPORTED_LOCALES } from '@rerun/i18n'

describe('linkFromClipboard', () => {
    it('opens the https link copied from the email, spaces around it ignored', () => {
        expect(linkFromClipboard('  https://elevenlabs.io/app/sign-in?oobCode=abc&mode=signIn\n')).toBe('https://elevenlabs.io/app/sign-in?oobCode=abc&mode=signIn')
    })

    it('opens nothing but one https link', () => {
        for (const text of ['', 'hello', 'http://elevenlabs.io/x', 'javascript:alert(1)', 'file:///etc/passwd', 'https://a.test/x https://b.test/y']) expect(linkFromClipboard(text)).toBeNull()
    })
})

describe('the bar', () => {
    it('has its words in every language the app speaks', () => {
        expect(Object.keys(EMAIL_LINK_TEXTS).sort()).toEqual(Object.keys(SUPPORTED_LOCALES).sort())
        for (const texts of Object.values(EMAIL_LINK_TEXTS)) for (const text of Object.values(texts)) expect(text.trim()).not.toBe('')
    })

    it('escapes its words and reads right to left in Arabic and Hebrew', () => {
        const html = emailLinkBarHtml({ hint: '<b>', button: 'Go & open', noLink: 'x' }, 'dark', true)
        expect(html).toContain('&lt;b&gt;')
        expect(html).toContain('Go &amp; open')
        expect(html).toContain('dir="rtl"')
    })
})
