// [CREW-CUBED] Crew Collab in the desktop app: when there is one, and what its view may do. How somebody gets in
// is tested in packages/contracts/src/crew-cubed-collab.test.ts, the view itself in e2e/crew-collab.mjs.
import { describe, expect, it } from 'vitest'
import { crewCollabDefine } from '../crew-cubed-vite-plugins'
import { collabFor, decideCollabPermission, noticePage } from '../src/main/crew-cubed/collab-model'
import { BAR_WIDTH, BAR_WIDTH_WITH_COLLAB, cleanView } from '../src/shared/crew-blocks/views'
import { barHoleScript } from '../src/main/crew-cubed/bar-hole-script'

const HUB = 'https://app.crewcubed.com'
const COLLAB = 'https://collab.example'

describe('the address of Collab', () => {
    it('is empty in a build that sets none', () => {
        expect(crewCollabDefine({})).toEqual({ __CREW_COLLAB_URL__: '""' })
        expect(crewCollabDefine({ CREW_CUBED_COLLAB_URL: ` ${COLLAB} ` })).toEqual({ __CREW_COLLAB_URL__: `"${COLLAB}"` })
        expect(collabFor(HUB, '', undefined)).toBeNull()
    })

    it('goes with our own hub only, so no other server’s token is ever sent there', () => {
        expect(collabFor(HUB, COLLAB, undefined)).toBe(COLLAB)
        for (const hub of [null, 'https://rerun.example', 'https://app.crewcubed.com.example', 'http://app.crewcubed.com']) expect(collabFor(hub, COLLAB, undefined)).toBeNull()
    })

    it('takes a developer’s stand-in, never over plain http from elsewhere', () => {
        expect(collabFor('http://localhost:3050', '', 'http://127.0.0.1:4100')).toBe('http://127.0.0.1:4100')
        expect(collabFor('http://localhost:3050', '', 'http://collab.example')).toBeNull()
    })
})

describe('what the view may ask of the machine', () => {
    const ask = (permission: string, more: object = {}, requestingOrigin = COLLAB) => decideCollabPermission({ permission, requestingOrigin, ...more }, COLLAB)

    it('is the microphone, notifications and copying, for Collab itself', () => {
        expect(ask('media', { mediaTypes: ['audio'] })).toBe(true)
        expect(ask('notifications')).toBe(true)
        expect(ask('clipboard-sanitized-write')).toBe(true)
        for (const more of [{ mediaTypes: ['video'] }, { mediaTypes: ['audio', 'video'] }, { mediaType: 'video' }]) expect(ask('media', more)).toBe(false)
        for (const other of ['geolocation', 'display-capture', 'clipboard-read', 'fullscreen', 'midi', 'openExternal']) expect(ask(other)).toBe(false)
    })

    it('is nothing for any other origin', () => {
        for (const other of ['', 'null', HUB, 'https://collab.example.evil.test']) {
            expect(ask('notifications', {}, other)).toBe(false)
            expect(ask('media', { mediaTypes: ['audio'] }, other)).toBe(false)
        }
    })
})

describe('the switch and the notice', () => {
    it('knows the third choice, and leaves the page’s hole as it is without Collab', () => {
        expect(cleanView('collab')).toBe('collab')
        expect(cleanView('else')).toBeNull()
        expect(barHoleScript()).toContain(`width:${BAR_WIDTH}px`)
        expect(barHoleScript(true)).toContain(`width:${BAR_WIDTH_WITH_COLLAB}px`)
    })

    it('says its words as text', () => {
        const page = decodeURIComponent(noticePage('a <b> & "c"', { label: 'Try', href: 'rerun-shell://app/x' }))
        expect(page).toContain('a &lt;b> &amp; &quot;c&quot;')
        expect(page).not.toContain('<script')
        expect(decodeURIComponent(noticePage('x', null))).not.toContain('<a ')
    })
})
