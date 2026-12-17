// [CREW-CUBED] A library picture worn from the hub's picture editor drops the picked cube (Jason, 2026-12-17).
// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { lookPictureScript } from '../src/main/crew-cubed/look-picture-script'

const AGENT = '0b6f1c1e-2a3b-4c5d-8e9f-0a1b2c3d4e5f'

function setUp(reply: string) {
    const forgetCubePick = vi.fn()
    ;(window as unknown as Record<string, unknown>).crewCubedPage = { forgetCubePick }
    window.fetch = vi.fn(async () => new Response(reply, { status: 200 })) as typeof fetch
    ;(new Function(`${lookPictureScript()}; return watchLookPictures`)() as () => void)()
    return forgetCubePick
}

const action = (args: unknown[]) => ({ method: 'POST', headers: { 'Next-Action': 'abc', accept: 'text/x-component' }, body: JSON.stringify(args) })

describe('library picture worn on desktop', () => {
    it('drops the pick once the hub says the picture is worn', async () => {
        const forget = setUp('0:{"a":"$@1"}\n1:{"ok":true,"look":{"eyes":"pill","image":{"id":"img-1","url":"https://x/y.png"}}}\n')
        await window.fetch('/workspace', action([AGENT, 'img-1']))
        await vi.waitFor(() => expect(forget).toHaveBeenCalledWith(AGENT))
    })

    it('leaves other actions and refusals alone', async () => {
        const forget = setUp('1:{"ok":false,"error":"nope"}\n')
        await window.fetch('/workspace', action([AGENT, 'img-1']))
        await window.fetch('/workspace', action([AGENT, null]))
        await window.fetch('/workspace', { method: 'POST', body: JSON.stringify([AGENT, 'img-1']) })
        await new Promise((resolve) => setTimeout(resolve, 20))
        expect(forget).not.toHaveBeenCalled()
    })
})
