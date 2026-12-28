// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Personal workspace against the fake hub (crew-hub-fixture.mjs): Butler leads it from the Home Base Dept., and the
// desktop's own texts say Butler, Home Base and Home Crew (docs/crew-cubed/crew-home-plan.md). Then the same window on a
// Work workspace, which must read as before. Captures both.
//
//   pnpm --filter rerun-desktop build   (RERUN_DESKTOP_CHANNEL=dev)
//   node apps/desktop-app/e2e/crew-home-base.mjs [outDir]

import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { DESKTOP_DIR, LOADS, startFakeHub } from './crew-hub-fixture.mjs'
import { temporaryFolder } from './crew-cubed-temp-folder.mjs'

const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-home-base')
mkdirSync(outDir, { recursive: true })

const member = (id, name, spaceId) => ({ id, name, spaceId, status: 'idle', disabledAt: null, templateId: null, look: null })
const HOME = {
    boxes: [
        { id: 'box-home', name: 'Home Base', createdAt: '2026-01-02T00:00:00Z' },
        { id: 'box-kitchen', name: 'Kitchen', createdAt: '2026-01-03T00:00:00Z' },
        { id: 'box-money', name: 'Money', createdAt: '2026-01-04T00:00:00Z' },
    ],
    agents: [member('agent-butler', 'Butler', 'box-home'), member('agent-holly', 'Holly', 'box-home'), member('agent-rosie', 'Rosie', 'box-kitchen'), member('agent-penny', 'Penny', 'box-money')],
    chiefOfStaff: false,
}

const fakeHub = await startFakeHub(HOME)
const base = fakeHub.base
const userData = temporaryFolder('crew-home-base-e2e-')
const app = await electron.launch({ executablePath: require('electron'), args: [DESKTOP_DIR], env: { ...process.env, RERUN_DESKTOP_URL: base, RERUN_DESKTOP_USER_DATA: userData } })
let failed = false
const check = (what, ok, seen) => {
    console.log(`[e2e] ${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : `: ${JSON.stringify(seen)}`}`)
    if (!ok) failed = true
}

async function openHq() {
    const opened = app.waitForEvent('window', (page) => page.url().includes('crew-blocks.html'))
    await app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.getMenuItemById('crew-blocks')?.click())
    const page = await opened
    page.on('console', (message) => message.type() === 'error' && console.log('[page error]', message.text().slice(0, 400)))
    page.on('pageerror', (error) => console.log('[page crash]', String(error.stack ?? error).slice(0, 600)))
    await page.waitForSelector('.hq-plane', { timeout: 30000 })
    await page.waitForSelector('.campus-list-scroll .campus-row', { timeout: 30000 }).catch(async (error) => {
        await page.screenshot({ path: join(outDir, 'no-list.png') })
        throw error
    })
    await page.waitForTimeout(1500)
    return page
}
const signsOf = (page) => page.$$eval('.campus-list-scroll h2, .campus-list-scroll h3', (items) => items.map((item) => (item.textContent ?? '').trim()))
const menuLabel = () => app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.getMenuItemById('crew-blocks')?.label ?? null)

try {
    const first = await app.firstWindow()
    await first.waitForURL((url) => url.toString().startsWith(base), { timeout: 30000 })
    await app.evaluate(({ BrowserWindow }, hub) => BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(hub))?.setContentSize(640, 560), base)

    const home = await openHq()
    const homeSigns = await signsOf(home)
    const homeText = (await home.textContent('body')) ?? ''
    check('a Personal workspace shows Butler’s Office', homeSigns.includes('Butler’s Office'), homeSigns)
    check('nothing in it says Chief, Crew HQ, Core Crew or Dept.', !/\bChief\b|Crew HQ|Core Crew|\bDepts?\./.test(homeText), homeText.match(/.{0,30}(\bChief\b|Crew HQ|Core Crew|\bDepts?\.).{0,30}/)?.[0])
    check('the window is titled Home Base', (await home.title()) === 'Home Base', await home.title())
    await home.screenshot({ path: join(outDir, 'home-base-personal.png') })
    await home.close()

    // The same app on a Work workspace: as it always read.
    fakeHub.current = LOADS.ORGANIZATION
    await new Promise((done) => setTimeout(done, 4000))
    const work = await openHq()
    const workSigns = await signsOf(work)
    check('a Work workspace still shows Chief’s Office', workSigns.includes('Chief’s Office'), workSigns)
    check('and is still titled Crew HQ', (await work.title()) === 'Crew HQ', await work.title())
    await work.screenshot({ path: join(outDir, 'crew-hq-work.png') })
    console.log(`[e2e] menu label on the Work workspace: ${await menuLabel()}`)
} finally {
    await app.close()
    fakeHub.close()
}
console.log(failed ? '[e2e] FAILED' : `[e2e] passed, captures in ${outDir}`)
process.exit(failed ? 1 : 0)
