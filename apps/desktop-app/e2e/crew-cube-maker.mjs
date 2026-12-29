// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Making a cube on the desktop (docs/crew-cubed/designs/custom-cubes.md), against the fake hub and a fake service: the
// button under a stand-in of Rerun's picture picker, the window, every part, a save that is refused, then one that works.
//
//   pnpm --filter rerun-desktop build   (RERUN_DESKTOP_CHANNEL=dev)
//   node apps/desktop-app/e2e/crew-cube-maker.mjs [outDir]

import { mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { CUSTOM_CUBE_PART_NAMES } from '@rerun/contracts'
import { DESKTOP_DIR, startFakeHub } from './crew-hub-fixture.mjs'
import { temporaryFolder } from './crew-cubed-temp-folder.mjs'

const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-cube-maker')
mkdirSync(outDir, { recursive: true })

const GIGI = '7f3c2a10-1b2c-4d5e-8f90-a1b2c3d4e5f6'
const WORN = { id: 'upload-gigi-1', url: 'https://pictures.test/gigi.webp' }
const hub = await startFakeHub()
const saves = []
let refuse = true
const service = createServer((request, response) => {
    let body = ''
    request.on('data', (part) => (body += part)).on('end', () => {
        const json = (status, data) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data))
        if (request.url === '/v1/custom-cubes') return json(200, { cubes: { [WORN.id]: '1.calm.cap.-.-.17a673' } })
        if (request.method !== 'PUT') return json(404, {})
        const { code } = JSON.parse(body)
        saves.push({ url: request.url, code })
        if (refuse) return json(403, { error: { code: 'noBoxAccess', message: 'Ask an admin of your workspace.' } })
        json(200, { code, image: { id: 'upload-gigi-2', url: 'https://pictures.test/gigi2.webp' } })
    })
})
await new Promise((done) => service.listen(0, '127.0.0.1', done))

let failed = false
const check = (what, ok, seen) => {
    console.log(`[e2e] ${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : `: ${JSON.stringify(seen)}`}`)
    if (!ok) failed = true
}

const app = await electron.launch({ executablePath: require('electron'), args: [DESKTOP_DIR], env: { ...process.env, RERUN_DESKTOP_URL: hub.base, RERUN_DESKTOP_USER_DATA: temporaryFolder('crew-cube-maker-e2e-'), CREW_CUBED_SERVICE_URL: `http://127.0.0.1:${service.address().port}` } })
try {
    const first = await app.firstWindow()
    await first.waitForURL((url) => url.toString().startsWith(hub.base), { timeout: 30000 })
    await first.evaluate(({ id, image }) => {
        document.cookie = `sb-test-auth-token=${encodeURIComponent(JSON.stringify({ access_token: 'test-session' }))}; path=/`
        window.rerunShell.coworkerDock.publish({ coworkers: [{ id, name: 'Gigi', look: { eyes: 'dot', mouth: 'smile', color: '#3fa7ff', image }, mood: 'idle', pending: 0 }], createBlockedReason: null, workspaceKey: '7', notes: [] })
        // The picker's outline (CoworkerImagePicker), with the props React keeps on its elements.
        const picker = document.createElement('div')
        picker.className = 'flex w-full flex-col items-center gap-4'
        picker.innerHTML = '<div><div class="grid"><div><input type="file" accept="image/png,image/jpeg,image/webp"></div></div></div>'
        const above = { memoizedProps: { agent: { id } }, return: null }
        picker.querySelector('input').__reactFiber$test = { memoizedProps: {}, return: { memoizedProps: { library: [], onPick() {}, onUpload() {} }, return: above } }
        document.querySelector('main').append(picker)
    }, { id: GIGI, image: WORN })

    const button = first.locator('[data-crew-cubed-make-cube]')
    await button.waitFor({ timeout: 10000 })
    check('the picker has one button to make a cube', (await button.count()) === 1, await button.count())
    const opened = app.waitForEvent('window', (page) => page.url().includes('crew-cube-maker.html'))
    await button.click()
    const page = await opened
    page.on('pageerror', (error) => console.log('[page crash]', String(error.stack ?? error).slice(0, 600)))
    const code = () => page.locator('canvas').getAttribute('data-code')
    await page.waitForSelector('canvas')
    check('it opens on the cube worn', (await code()) === '1.calm.cap.-.-.17a673' && (await page.locator('h1').textContent()) === 'Gigi', await code())
    const parts = Object.keys(CUSTOM_CUBE_PART_NAMES).length
    const pictured = (count) => [...document.querySelectorAll('.maker-choice img')].filter((image) => image.complete && image.naturalWidth > 0).length === count
    check('every part shows its picture', await page.waitForFunction(pictured, parts, { timeout: 10000 }).then(() => true, () => false), parts)

    for (const name of ['Starry', 'Chef hat', 'Suit', 'Mug', 'Pink']) await page.getByRole('radio', { name, exact: true }).click()
    check('each choice dresses the cube', (await code()) === '1.star.chef.suit.mug.e83a7a', await code())
    await page.waitForTimeout(300)
    await page.screenshot({ path: join(outDir, 'maker.png') })
    await page.locator('.maker-hue').fill('200')
    check('any color of the strip can be worn', /\.(?!e83a7a)[0-9a-f]{6}$/.test(await code()), await code())
    await page.waitForTimeout(300)

    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().includes('crew-cube-maker.html'))?.setContentSize(375, 700))
    await page.waitForTimeout(300)
    check('nothing runs off a narrow window', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), null)
    await page.screenshot({ path: join(outDir, 'maker-narrow.png') })

    const wanted = await code()
    await page.getByRole('button', { name: 'Save Cube' }).click()
    await page.getByRole('alert').waitFor()
    check('a refused save says why and keeps the cube', (await page.getByRole('alert').textContent()).includes('Ask an admin') && (await code()) === wanted, await page.getByRole('alert').textContent())
    refuse = false
    const closed = page.waitForEvent('close')
    await page.getByRole('button', { name: 'Save Cube' }).click()
    await closed
    check('a save sends the cube of that Crew Member and closes', saves.length === 2 && saves[1].code === wanted && saves[1].url === `/v1/crew-members/${GIGI}/custom-cube`, saves)
} finally {
    await app.close()
    hub.close()
    service.close()
}
console.log(failed ? '[e2e] FAILED' : `[e2e] passed, captures in ${outDir}`)
process.exit(failed ? 1 : 0)
