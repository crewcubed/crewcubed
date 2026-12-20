import type { ShareCard } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'

import { ServiceError } from './errors.js'
import { sharePage } from './share-page.js'

const CODE = 'A'.repeat(32)
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0)'
const SCOTT: ShareCard = {
    name: 'Scott',
    description: 'Answers the phone.',
    picture: 'https://hub.test/coworker-images/robot.webp',
    skills: ['Triage', 'Notes'],
    schedules: 1,
    apps: [{ name: 'Gmail', icon: 'https://hub.test/icons/gmail.svg' }, { name: 'Notion', icon: null }],
    keys: 1,
    signIns: 4,
    carries: { memories: false, database: false, files: false },
}

const html = async (res: Response) => ({ status: res.status, text: await res.text(), headers: res.headers })

describe('the page a share link opens', () => {
    it("shows the Crew Member's picture, what it comes with and its apps, and opens the phone app on a phone", async () => {
        const { status, text, headers } = await html(await sharePage(CODE, IPHONE, async () => SCOTT))
        expect(status).toBe(200)
        expect(text).toContain('<img class="face" src="https://hub.test/coworker-images/robot.webp"')
        expect(text).toContain('<h1>Scott</h1>')
        expect(text).toContain('2 skills, 1 schedule')
        expect(text).toContain('<img src="https://hub.test/icons/gmail.svg" alt="">Gmail</li><li>Notion</li>')
        expect(text).toContain('You connect these with your own accounts: 1 key and 4 app sign-ins.')
        expect(text).toContain(`href="crewcubed://share/${CODE}">Open in Crew Cubed</a>`)
        expect(text).toContain('<meta property="og:title" content="Scott on Crew Cubed">')
        expect(text).toContain('<meta property="og:image" content="https://hub.test/coworker-images/robot.webp">')
        expect(headers.get('content-security-policy')).toContain("default-src 'none'")
        const visible = text.replace(/<style>.*<\/style>/s, '').replace(/<[^>]*>/g, ' ')
        expect(visible).not.toMatch(/rerun|coworker|\bbox\b|board/i)
    })

    it('opens the desktop app on a computer', async () => {
        const { text } = await html(await sharePage(CODE, MAC, async () => SCOTT))
        expect(text).toContain(`href="crew-cubed://open/share/${CODE}">Open in the desktop app</a>`)
        expect(text).not.toContain('crewcubed://share')
    })

    it('says what extras travel, and leaves the picture out when there is none', async () => {
        const { text } = await html(await sharePage(CODE, MAC, async () => ({ ...SCOTT, picture: null, carries: { memories: true, database: false, files: true } })))
        expect(text).toContain('2 skills, 1 schedule, and memories, its files')
        expect(text).not.toContain('class="face"')
        expect(text).not.toContain('og:image')
    })

    it('escapes what the sharer wrote', async () => {
        const { text } = await html(await sharePage(CODE, MAC, async () => ({ ...SCOTT, name: '<script>x</script>', description: '"><img src=x>' })))
        expect(text).not.toContain('<script>x')
        expect(text).not.toContain('"><img src=x>')
    })

    it('says a gone link no longer works, and asks to wait after too many tries', async () => {
        const gone = await html(await sharePage(CODE, MAC, async () => Promise.reject(new ServiceError('shareGone', 'gone'))))
        expect(gone.status).toBe(404)
        expect(gone.text).toContain('This link no longer works')
        const busy = await html(await sharePage(CODE, MAC, async () => Promise.reject(new ServiceError('tooManyRequests', 'wait'))))
        expect(busy.status).toBe(429)
        const down = await html(await sharePage(CODE, MAC, async () => Promise.reject(new Error('boom'))))
        expect(down.status).toBe(503)
    })
})
