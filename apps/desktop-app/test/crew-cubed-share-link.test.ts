// [CREW-CUBED] Rerun's Share dialog hands out our address (docs/crew-cubed/designs/own-add-a-copy.md).
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SHARE_LINK_ATTRIBUTE, shareLinkScript } from '../src/main/crew-cubed/share-link-script'
import { isRerunShareToken, isSharedCopyPage, isShareCode, wrapCall } from '../src/main/crew-cubed/shared-copy-model'

const TOKEN = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345'
const OURS = 'https://crewcubed.com/s/ZyXwVuTsRqPoNmLkJiHgFeDcBa987654'

function dialog(link: string) {
    document.body.innerHTML = `<div role="dialog"><div><code>${link}</code><button aria-label="Copy"><svg></svg></button></div></div>`
    return { box: document.querySelector('code')!, copy: document.querySelector('button')! }
}

function drawWith(ourShareLink: (token: string) => Promise<string | null>) {
    Object.assign(window, { crewCubedPage: { ourShareLink } })
    return new Function(`${shareLinkScript()}; return drawOurShareLinks`)() as () => void
}

const settle = () => new Promise(resolve => setTimeout(resolve, 0))

afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe("the hosted page's Share dialog", () => {
    it('shows our link in place of Rerun’s and copies ours, asking once', async () => {
        const asked = vi.fn(async () => OURS)
        const draw = drawWith(asked)
        const { box, copy } = dialog(`${location.origin}/?share=${TOKEN}`)
        const written = vi.fn(async () => {})
        Object.assign(navigator, { clipboard: { writeText: written } })
        const rerunCopy = vi.fn()
        copy.addEventListener('click', rerunCopy)
        draw()
        draw()
        await settle()
        expect(asked).toHaveBeenCalledTimes(1)
        expect(asked).toHaveBeenCalledWith(TOKEN)
        expect(box.textContent).toBe(OURS)
        expect(box.getAttribute(SHARE_LINK_ATTRIBUTE)).toBe('ours')
        copy.click()
        await settle()
        expect(written).toHaveBeenCalledWith(OURS)
        expect(rerunCopy).not.toHaveBeenCalled()
    })

    it("keeps Rerun's link when the service has no answer, and leaves other boxes alone", async () => {
        const asked = vi.fn(async () => null)
        const draw = drawWith(asked)
        const { box } = dialog(`${location.origin}/?share=${TOKEN}`)
        draw()
        await settle()
        expect(box.textContent).toBe(`${location.origin}/?share=${TOKEN}`)
        expect(box.getAttribute(SHARE_LINK_ATTRIBUTE)).toBe('kept')
        for (const other of [`https://elsewhere.test/?share=${TOKEN}`, `${location.origin}/?share=${TOKEN}&x=1`, `${location.origin}/?share=short`, 'npm install']) {
            dialog(other)
            draw()
        }
        expect(asked).toHaveBeenCalledTimes(1)
    })
})

describe('what the desktop sends the service', () => {
    it('checks the codes it is handed and asks for the wrapped link as the person', () => {
        expect(isShareCode('AbCdEfGhIjKlMnOpQrStUvWxYz012345')).toBe(true)
        expect(isShareCode('../x')).toBe(false)
        expect(isRerunShareToken(TOKEN)).toBe(true)
        expect(isRerunShareToken('a b')).toBe(false)
        const call = wrapCall(TOKEN)('https://service.test', 'tok', '7')
        expect(call.url).toBe('https://service.test/v1/shares')
        expect(call.init.method).toBe('POST')
        expect(JSON.parse(String(call.init.body))).toEqual({ token: TOKEN })
        expect(new Headers(call.init.headers).get('authorization')).toBe('Bearer tok')
        expect(isSharedCopyPage('rerun-shell://app/crew-shared-copy.html')).toBe(true)
        expect(isSharedCopyPage('https://evil.test/crew-shared-copy.html')).toBe(false)
    })
})
