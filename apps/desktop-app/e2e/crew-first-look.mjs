// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The first opening of Home Base, with library pictures that arrive late: Butler wears his own arms and legs from
// the first frame, and nobody is ever drawn with plain ones (Jason, 2026-12-29).
//
//   node apps/desktop-app/e2e/crew-first-look.mjs [outDir]     (after a build with RERUN_DESKTOP_CHANNEL=dev)

import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { DESKTOP_DIR, startFakeHub } from './crew-hub-fixture.mjs'
import { temporaryFolder } from './crew-cubed-temp-folder.mjs'

const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-first-look')
mkdirSync(outDir, { recursive: true })

const LATE_MS = 6000
const picture = readFileSync(join(DESKTOP_DIR, '../crew-cubed-service/public/email/butler.png'))
const wearing = (id) => ({ eyes: 'cyclops', mouth: 'smile', color: '#00b862', image: { id, url: `/coworker-images/${id}.png` } })
const member = (id, name, spaceId) => ({ id, name, spaceId, status: 'idle', disabledAt: null, templateId: null, look: wearing(`lib-${id}`) })
const fakeHub = await startFakeHub({
    boxes: [{ id: 'home', name: 'Home Base', createdAt: '2026-01-02T00:00:00Z' }, { id: 'kitchen', name: 'Kitchen', createdAt: '2026-01-03T00:00:00Z' }],
    agents: [member('butler', 'Butler', 'home'), member('nell', 'Nell', 'kitchen')],
    chiefOfStaff: false,
})
fakeHub.pictureDelayMs = LATE_MS
for (const id of ['lib-butler', 'lib-nell']) fakeHub.pictures.set(`/coworker-images/${id}.png`, picture)
const app = await electron.launch({ executablePath: require('electron'), args: [DESKTOP_DIR], env: { ...process.env, RERUN_DESKTOP_URL: fakeHub.base, RERUN_DESKTOP_USER_DATA: temporaryFolder('crew-first-look-e2e-') } })
let failed = false
const check = (what, ok, seen) => {
    console.log(`[e2e] ${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : `: ${JSON.stringify(seen)}`}`)
    if (!ok) failed = true
}

try {
    const first = await app.firstWindow()
    await first.waitForURL((url) => url.toString().startsWith(fakeHub.base), { timeout: 30000 })
    const opened = app.waitForEvent('window', (page) => page.url().includes('crew-blocks.html'))
    await app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.getMenuItemById('crew-blocks')?.click())
    const page = await opened
    const seen = []
    for (let i = 0; i < 100; i++) {
        const now = await page.$$eval('.hq-character', (items) => items.map((item) => ({ id: item.dataset.agent, own: item.querySelectorAll('.hq-limb.has-art').length, plain: [...item.querySelectorAll('.hq-limb:not(.has-art)')].filter((limb) => getComputedStyle(limb).display !== 'none').length, box: !!item.querySelector('.hq-body-plain') && [...item.children].some((part) => getComputedStyle(part).opacity !== '0'), body: item.querySelector('.hq-body')?.getAttribute('src')?.slice(0, 60) }))).catch(() => [])
        if (now.length) seen.push(now)
        if (seen.length === 3) await page.screenshot({ path: join(outDir, 'first.png') })
        await page.waitForTimeout(120)
    }
    await page.screenshot({ path: join(outDir, 'settled.png') })
    const frames = seen.map((now) => now.find((one) => one.id === 'butler')).filter(Boolean)
    check('the stage was watched before and after the pictures came', fakeHub.picturesAsked >= 2 && frames.length > 50, { asked: fakeHub.picturesAsked, frames: frames.length })
    check('Butler has his own arms and legs in every frame', frames.every((one) => one.own === 4 && one.plain === 0 && one.body?.includes('butler')), frames.find((one) => one.own !== 4 || !one.body?.includes('butler')))
    const nell = seen.map((now) => now.find((one) => one.id === 'nell')).filter(Boolean)
    check('Nell is never a plain box, and comes in with her picture', nell.every((one) => !one.box) && !!nell.at(-1)?.body?.startsWith('data:') && nell.at(-1).plain === 0, nell.find((one) => one.box) ?? nell.at(-1))
} finally {
    await app.close()
    fakeHub.close()
}
console.log(failed ? '[e2e] FAILED' : `[e2e] passed, captures in ${outDir}`)
process.exit(failed ? 1 : 0)
