// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Cubes customers made (docs/crew-cubed/designs/custom-cubes.md), against the fake hub and a fake service: 20 of them
// beside our own, drawn in Crew HQ and in Home Base, then once more with the service gone.
//
//   pnpm --filter rerun-desktop build   (RERUN_DESKTOP_CHANNEL=dev)
//   node apps/desktop-app/e2e/crew-custom-cubes.mjs [outDir]

import { mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { CUBE_NAMES, CUSTOM_CUBE_CLOTHES, CUSTOM_CUBE_FACES, CUSTOM_CUBE_HATS, CUSTOM_CUBE_HELD, CUSTOM_CUBE_TEXTURES, customCubeOf, lookWearingCube } from '@rerun/contracts'
// eslint-disable-next-line rerun/no-cross-app-import -- the test shows the picture the service itself makes
import { cubePicture } from '../../crew-cubed-service/lib/cube-picture.ts'
import { DESKTOP_DIR, startFakeHub } from './crew-hub-fixture.mjs'
import { temporaryFolder } from './crew-cubed-temp-folder.mjs'

const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-custom-cubes')
mkdirSync(outDir, { recursive: true })

const COLORS = ['2b8cf0', 'f26a1b', '7a3df0', 'e83a7a', '17a673', 'f2c21b', 'd92b2b', '0f1b4c', 'f4f4f2', '1a1a1a']
const pick = (list, at) => [null, ...list][at % (list.length + 1)] ?? '-'
const codes = Array.from({ length: 20 }, (_, i) => {
    const [face, hat, clothes, held, color] = [CUSTOM_CUBE_FACES[i], pick(CUSTOM_CUBE_HATS, i), pick(CUSTOM_CUBE_CLOTHES, 2 * i + 1), pick(CUSTOM_CUBE_HELD, i + 1), COLORS[i % COLORS.length]]
    return i % 3 ? `1.${face}.${hat}.${clothes}.${held}.${color}` : `2.${face}.${hat}.${clothes}.${held}.${CUSTOM_CUBE_TEXTURES[(i / 3) % CUSTOM_CUBE_TEXTURES.length]}.${color}`
})
const pictureId = (i) => `upload-agent-${i}`
const worn = (i) => ({ id: pictureId(i), url: `/coworker-images/${pictureId(i)}.png` })
const stock = (name) => ({ id: `agent-${name}`, name, status: 'idle', disabledAt: null, templateId: null, look: lookWearingCube({ eyes: 'dot', mouth: 'smile', color: '#3fa7ff' }, CUBE_NAMES.indexOf(name)) })
const crewOf = (leader, front, boxes) => ({
    boxes: [{ id: 'front', name: front, createdAt: '2026-01-02T00:00:00Z' }, ...boxes.map((name, i) => ({ id: `box-${i}`, name, createdAt: `2026-01-0${i + 3}T00:00:00Z` }))],
    agents: [
        { ...stock(leader), spaceId: 'front' },
        { ...stock('Trek'), spaceId: 'box-0' },
        { ...stock('Buck'), spaceId: 'box-1' },
        ...codes.map((_, i) => ({ id: `agent-${i}`, name: `Custom ${i}`, spaceId: `box-${i % boxes.length}`, status: ['idle', 'working'][i % 2], disabledAt: null, templateId: null, look: { eyes: 'dot', mouth: 'smile', color: '#3fa7ff', image: worn(i), upload: worn(i) } })),
    ],
    chiefOfStaff: false,
})
const WORK = crewOf('Chief', 'Crew HQ', ['Sales', 'Support', 'Ops', 'Finance'])
const HOME = crewOf('Butler', 'Home Base', ['Kitchen', 'Money', 'Upkeep', 'Family'])

const hub = await startFakeHub(WORK)
await Promise.all(codes.map(async (code, i) => hub.pictures.set(worn(i).url, Buffer.from(await cubePicture(customCubeOf(code))))))
const asked = []
const service = createServer((request, response) => {
    let body = ''
    request.on('data', (part) => (body += part)).on('end', () => {
        if (request.url !== '/v1/custom-cubes') return void response.writeHead(404).end('{}')
        const { imageIds } = JSON.parse(body)
        asked.push({ imageIds, token: request.headers.authorization, workspace: request.headers['x-workspace-id'] })
        const known = new Map(codes.map((code, i) => [pictureId(i), code]))
        response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ cubes: Object.fromEntries(imageIds.filter((id) => known.has(id)).map((id) => [id, known.get(id)])) }))
    })
})
await new Promise((done) => service.listen(0, '127.0.0.1', done))
const userData = temporaryFolder('crew-custom-cubes-e2e-')
const serviceUrl = `http://127.0.0.1:${service.address().port}`

let failed = false
const check = (what, ok, seen) => {
    console.log(`[e2e] ${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : `: ${JSON.stringify(seen)}`}`)
    if (!ok) failed = true
}

async function visit(name, crew) {
    hub.current = crew
    const app = await electron.launch({ executablePath: require('electron'), args: [DESKTOP_DIR], env: { ...process.env, RERUN_DESKTOP_URL: hub.base, RERUN_DESKTOP_USER_DATA: userData, CREW_CUBED_SERVICE_URL: serviceUrl } })
    try {
        const first = await app.firstWindow()
        await first.waitForURL((url) => url.toString().startsWith(hub.base), { timeout: 30000 })
        await first.evaluate(({ session, crew }) => {
            document.cookie = `sb-test-auth-token=${encodeURIComponent(JSON.stringify({ access_token: session }))}; path=/`
            window.rerunShell.coworkerDock.publish({ coworkers: crew, createBlockedReason: null, workspaceKey: '7', notes: [] })
        }, { session: 'test-session', crew: crew.agents.map(({ id, name, look }) => ({ id, name, look, mood: 'idle', pending: 0 })) })
        await first.waitForTimeout(2000)
        // The view that was open comes back by itself: a click on its menu item would close it.
        const isCrewHq = (page) => page.url().includes('crew-blocks.html')
        let page = app.windows().find(isCrewHq)
        if (!page) {
            const opened = app.waitForEvent('window', isCrewHq)
            await app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.getMenuItemById('crew-blocks')?.click())
            page = await opened
        }
        page.on('pageerror', (error) => console.log('[page crash]', String(error.stack ?? error).slice(0, 600)))
        page.on('console', (message) => message.type() === 'warning' && console.log('[page]', message.text().slice(0, 300)))
        await page.waitForSelector('.hq-character', { timeout: 30000 })
        await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().includes('crew-blocks.html'))?.setContentSize(1400, 900))
        await page.waitForTimeout(4000)
        const drawn = await page.$$eval('.hq-character', (items) => items.filter((item) => /^agent-\d+$/.test(item.dataset.agent)).map((item) => {
            const body = item.querySelector('.hq-body-whole')
            return { id: item.dataset.agent, body: !!body && body.complete && body.naturalWidth > 0 && body.src.startsWith('data:'), limbs: [...item.querySelectorAll('.hq-limb.has-art')].filter((limb) => limb.style.backgroundImage.startsWith('url("data:')).length }
        }))
        check(`${name}: all 20 custom cubes are drawn from their parts, with their own arms and legs`, drawn.length === 20 && drawn.every((one) => one.body && one.limbs === 4), drawn.filter((one) => !one.body || one.limbs !== 4))
        await page.screenshot({ path: join(outDir, `${name}.png`) })
        await page.evaluate(() => window.crewHqDebug?.play('water-cooler'))
        await page.waitForTimeout(4000)
        await page.screenshot({ path: join(outDir, `${name}-walking.png`) })
    } finally {
        await app.close()
    }
}

try {
    await visit('crew-hq', WORK)
    check('the service was asked once, as the person, in their workspace', asked.length === 1 && asked[0].imageIds.length === 20 && asked[0].token === 'Bearer test-session' && asked[0].workspace === '7', asked)
    service.closeAllConnections()
    service.close()
    await visit('home-base-without-the-service', HOME)
} finally {
    hub.close()
    service.close()
}
console.log(failed ? '[e2e] FAILED' : `[e2e] passed, captures in ${outDir}`)
process.exit(failed ? 1 : 0)
