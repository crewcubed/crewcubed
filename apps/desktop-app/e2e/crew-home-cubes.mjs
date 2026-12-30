// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Home Crew's cubes in Home Base, against the fake hub (crew-hub-fixture.mjs): each Crew Member wears one of
// them, and the stage must draw its body art whole with its own arms and legs. Captures the building.
//
//   pnpm --filter rerun-desktop build   (RERUN_DESKTOP_CHANNEL=dev)
//   node apps/desktop-app/e2e/crew-home-cubes.mjs [outDir]

import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { CUBE_NAMES, HOME_CUBE_NAMES, lookWearingCube } from '@rerun/contracts'
import { DESKTOP_DIR, startFakeHub } from './crew-hub-fixture.mjs'
import { temporaryFolder } from './crew-cubed-temp-folder.mjs'

const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-home-cubes')
mkdirSync(outDir, { recursive: true })

const WINGS = ['Kitchen', 'Money', 'Upkeep', 'Family', 'Travel']
const STATUSES = ['idle', 'running', 'idle', 'waiting']
const wearing = (name) => lookWearingCube({ eyes: 'dot', mouth: 'smile', color: '#3fa7ff' }, CUBE_NAMES.indexOf(name))
const crew = HOME_CUBE_NAMES.filter((name) => name !== 'Butler')
const HOME = {
    boxes: [{ id: 'box-home', name: 'Home Base', createdAt: '2026-01-02T00:00:00Z' }, ...WINGS.map((name, i) => ({ id: `box-${i}`, name, createdAt: `2026-01-0${i + 3}T00:00:00Z` }))],
    agents: [
        { id: 'agent-butler', name: 'Butler', spaceId: 'box-home', status: 'idle', disabledAt: null, templateId: null, look: wearing('Butler') },
        ...crew.map((name, i) => ({ id: `agent-${name.toLowerCase()}`, name, spaceId: `box-${i % WINGS.length}`, status: STATUSES[i % STATUSES.length], disabledAt: null, templateId: null, look: wearing(name) })),
    ],
    chiefOfStaff: false,
}

const fakeHub = await startFakeHub(HOME)
const userData = temporaryFolder('crew-home-cubes-e2e-')
const app = await electron.launch({ executablePath: require('electron'), args: [DESKTOP_DIR], env: { ...process.env, RERUN_DESKTOP_URL: fakeHub.base, RERUN_DESKTOP_USER_DATA: userData } })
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
    page.on('pageerror', (error) => console.log('[page crash]', String(error.stack ?? error).slice(0, 600)))
    await page.waitForSelector('.hq-plane', { timeout: 30000 })
    await page.waitForSelector('.hq-character', { timeout: 30000 })
    await page.waitForTimeout(2000)
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().includes('crew-blocks.html'))?.setContentSize(1400, 900))
    await page.waitForTimeout(1500)

    const drawn = await page.$$eval('.hq-character', (items) => items.map((item) => ({ id: item.dataset.agent, whole: !!item.querySelector('.hq-body-whole'), loaded: [...item.querySelectorAll('img.hq-body')].every((img) => img.complete && img.naturalWidth > 0), limbs: item.querySelectorAll('.hq-limb.has-art').length, scale: (item.querySelector('.hq-body-whole')?.getBoundingClientRect().width ?? 0) / item.getBoundingClientRect().width })))
    check(`all ${HOME.agents.length} Crew Members are on the stage`, drawn.length === HOME.agents.length, drawn.length)
    check('each wears its body art, whole and loaded', drawn.every((one) => one.whole && one.loaded), drawn.filter((one) => !one.whole || !one.loaded))
    check('each body is drawn at its full size, so the arms and legs meet it', drawn.every((one) => Math.abs(one.scale - 1.5) < 0.02), drawn.filter((one) => Math.abs(one.scale - 1.5) >= 0.02).map((one) => [one.id, one.scale]))
    check('each has its own two arms and two legs', drawn.every((one) => one.limbs === 4), drawn.filter((one) => one.limbs !== 4))
    await page.screenshot({ path: join(outDir, 'home-cubes.png') })
    // Every walk of the whole run: the body stands upright over the legs, or they would look shorter than the others'.
    await page.evaluate(() => {
        window.walks = { steps: 0, lowered: {} }
        setInterval(() => {
            for (const one of document.querySelectorAll('.hq-character')) {
                if (!one.querySelector('.hq-leg-l')?.getAnimations().length) continue
                window.walks.steps++
                const torso = one.querySelector('.hq-torso').style.transform
                if (torso !== 'translateY(0%) rotateX(0deg)') window.walks.lowered[one.dataset.agent] = torso
            }
        }, 100)
    })
    await page.evaluate(() => window.crewHqDebug?.play('water-cooler'))
    await page.waitForTimeout(4000)
    await page.screenshot({ path: join(outDir, 'walking.png') })

    // The family's floor: a landing of closed doors under the roof, which the crew walks whole.
    const cover = await page.$eval('.hq-floor-family', (el) => { const box = el.getBoundingClientRect(); return { top: box.top, bottom: box.bottom, width: box.width } }).catch(() => null)
    check("the family's landing is on top, a full floor with its doors", !!cover && cover.width > 300 && cover.bottom - cover.top > 60 && (await page.$eval('.hq-room-family', (el) => getComputedStyle(el).backgroundImage.includes('landing'))), cover)
    check('the living room has its sofa and no lobby sign', (await page.$$eval('.hq-furniture, .hq-overlay img', (items) => items.some((item) => (item.getAttribute('src') ?? '').includes('sofa')))) && (await page.$eval('.hq-lobby-sign', (el) => getComputedStyle(el).display === 'none')), null)
    check('each floor under it has a flight of stairs', (await page.$$('.hq-stairs')).length >= 3, null)
    check("Butler has his own writing desk, not Chief's", (await page.$$('.hq-chief-desk')).length === 0, null)
    const furniture = await page.$$eval('.hq-station', (items) => ({ count: items.length, kinds: new Set(items.map((item) => item.getAttribute('src'))).size, loaded: items.every((item) => item.complete && item.naturalWidth > 0) }))
    check('each room works at its own furniture', furniture.count > 10 && furniture.kinds >= 4 && furniture.loaded, furniture)
    const upstairs = async (sceneId, shot) => {
        await page.evaluate((id) => window.crewHqDebug?.play(id), sceneId)
        const seen = await page.waitForFunction((bottom) => {
            const up = [...document.querySelectorAll('.hq-character')].map((el) => el.getBoundingClientRect()).find((box) => Math.abs(box.bottom - bottom) < 6 && box.left > 80)
            return up ? { top: up.top, bottom: up.bottom } : null
        }, cover.bottom, { timeout: 60000 }).then((handle) => handle.jsonValue()).catch(() => null)
        check(`${sceneId}: a Crew Member stands whole on the family's landing`, !!seen && seen.top > cover.top, seen)
        await page.waitForTimeout(600)
        await page.screenshot({ path: join(outDir, shot) })
    }
    if (cover) {
        await upstairs('upstairs-delivery', 'upstairs-delivery.png')
        await page.waitForTimeout(9000)
        await upstairs('butler-upstairs', 'butler-upstairs.png')
        await page.waitForTimeout(9000)
        await upstairs('landing-gossip', 'landing-gossip.png')
        await page.waitForTimeout(12000)
        await page.evaluate(() => window.crewHqDebug?.play('tv-night'))
        await page.waitForTimeout(9000)
        await page.screenshot({ path: join(outDir, 'tv-night.png') })
    }
    const walks = await page.evaluate(() => window.walks)
    check('everybody walks upright, on legs of one length', walks.steps > 50 && Object.keys(walks.lowered).length === 0, walks)
    const plane = await page.$('.hq-plane')
    await plane?.screenshot({ path: join(outDir, 'home-cubes-plane.png') })
} finally {
    await app.close()
    fakeHub.close()
}
console.log(failed ? '[e2e] FAILED' : `[e2e] passed, captures in ${outDir}`)
process.exit(failed ? 1 : 0)
