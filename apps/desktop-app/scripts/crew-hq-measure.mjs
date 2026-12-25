// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What the Crew HQ view costs: launches the built app through Playwright against the fake hub's
// 30-member fixture (e2e/crew-hub-fixture.mjs; never a real hub or account), opens the view beside the
// chat in a 1280 px window kept in front, and samples app.getAppMetrics() every 5 s for 5 min. Prints
// average and peak CPU and memory per process, the power source, and the size of the built renderer.
// The numbers go into docs/crew-cubed/crew-hq-numbers.md.
//
//   pnpm --filter rerun-desktop build   (RERUN_DESKTOP_CHANNEL=dev)
//   node apps/desktop-app/scripts/crew-hq-measure.mjs --view hq-still [--minutes 5] [--every 5]
//
// `--view hq-still` is the building of step 2 of the Crew HQ design: every Crew Member at their desk,
// nothing moving (`?hqdemo=off`). `hq-idle` is step 3 as it runs: the fixture's statuses, ambient scenes
// when the director picks them. `hq-full` keeps the cap full (`?hqdemo=full`, every Crew Member but the
// working ones idle). The 3D town (`3d`, measured in step 1) is gone.

import { readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { hostname } from 'node:os'
import { join } from 'node:path'
import { DESKTOP_DIR, LOADS, startFakeHub } from '../e2e/crew-hub-fixture.mjs'
import { temporaryFolder } from '../e2e/crew-cubed-temp-folder.mjs'

const VIEWS = { 'hq-still': 'off', 'hq-idle': null, 'hq-full': 'full' }
const option = (name, fallback) => {
    const at = process.argv.indexOf(`--${name}`)
    return at > 0 ? process.argv[at + 1] : fallback
}
const view = option('view', '')
if (!(view in VIEWS)) {
    console.error(`--view must be one of: ${Object.keys(VIEWS).join(', ')}`)
    process.exit(2)
}
const minutes = Number(option('minutes', '5'))
const everySeconds = Number(option('every', '5'))
const SETTLE_MS = 10_000
const WIDTH = 1280

const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

function sizeOf(path) {
    const stat = statSync(path)
    return stat.isDirectory() ? readdirSync(path).reduce((sum, name) => sum + sizeOf(join(path, name)), 0) : stat.size
}

const hub = await startFakeHub(LOADS.crew30)
const app = await electron.launch({
    executablePath: require('electron'),
    args: [DESKTOP_DIR],
    env: { ...process.env, RERUN_DESKTOP_URL: hub.base, RERUN_DESKTOP_USER_DATA: temporaryFolder('crew-hq-measure-') },
})

// Whether the main window was in front at this sample; it is brought back in front when it was not.
const front = () =>
    app.evaluate(({ app: electronApp, BrowserWindow }, base) => {
        const main = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(base))
        if (!main) return false
        const wasFront = main.isFocused()
        if (!wasFront) {
            main.show()
            main.moveTop()
            electronApp.focus({ steal: true })
            main.focus()
        }
        return wasFront
    }, hub.base)

const sample = () =>
    app.evaluate(({ app: electronApp, webContents }, base) => {
        const pages = new Map(webContents.getAllWebContents().map((contents) => [contents.getOSProcessId(), contents.getURL()]))
        return electronApp.getAppMetrics().map((metric) => {
            const url = pages.get(metric.pid) ?? ''
            const label =
                metric.type === 'Browser' ? 'main'
                : metric.type === 'GPU' ? 'GPU'
                : metric.type === 'Tab' && url.includes('crew-blocks.html') ? 'Crew HQ renderer'
                : metric.type === 'Tab' && url.startsWith(base) ? 'hub page renderer'
                : metric.type === 'Tab' ? `other renderer (${url.split('/').pop()?.split('?')[0] || 'blank'})`
                : `${metric.type}${metric.serviceName ? ` (${metric.serviceName})` : ''}`
            return { label, cpu: metric.cpu.percentCPUUsage, memoryKb: metric.memory.workingSetSize }
        })
    }, hub.base)

try {
    const first = await app.firstWindow()
    await first.waitForURL((url) => url.toString().startsWith(hub.base), { timeout: 30_000 })
    await app.evaluate(({ BrowserWindow }, [base, width]) => {
        BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(base))?.setContentSize(width, Math.round(width * 0.66))
    }, [hub.base, WIDTH])
    const opened = app.waitForEvent('window', (page) => page.url().includes('crew-blocks.html'))
    await app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.getMenuItemById('crew-blocks')?.click())
    const page = await opened
    await page.waitForSelector('.hq-plane .hq-character', { timeout: 30_000 })
    if (VIEWS[view]) {
        const url = new URL(page.url())
        url.searchParams.set('hqdemo', VIEWS[view])
        await page.goto(url.toString())
        await page.waitForSelector('.hq-plane .hq-character', { timeout: 30_000 })
    }
    if (view === 'hq-full') {
        const snapshot = await page.evaluate(() => window.crewBlocks.snapshot())
        const busy = { ...snapshot, chief: snapshot.chief && { ...snapshot.chief, status: 'idle' }, agents: snapshot.agents.map((agent, k) => ({ ...agent, status: k % 4 === 0 ? 'working' : 'idle' })) }
        await app.evaluate(({ webContents }, snap) => webContents.getAllWebContents().find((contents) => contents.getURL().includes('crew-blocks.html'))?.send('crew-blocks:event:snapshot', snap), busy)
    }
    await front()
    await sleep(SETTLE_MS)
    await sample()

    const rows = new Map()
    const count = Math.round((minutes * 60) / everySeconds)
    let inFront = 0
    let onBattery = 0
    const movers = []
    for (let i = 0; i < count; i++) {
        await sleep(everySeconds * 1000)
        if (await front()) inFront++
        if (await app.evaluate(({ powerMonitor }) => powerMonitor.isOnBatteryPower())) onBattery++
        movers.push(await page.evaluate(() => window.crewHqDebug?.movers() ?? 0))
        const totals = new Map()
        for (const { label, cpu, memoryKb } of await sample()) {
            const total = totals.get(label) ?? { cpu: 0, memoryKb: 0 }
            totals.set(label, { cpu: total.cpu + cpu, memoryKb: total.memoryKb + memoryKb })
        }
        for (const [label, { cpu, memoryKb }] of totals) {
            const row = rows.get(label) ?? { cpu: [], memoryMb: [] }
            row.cpu.push(cpu)
            row.memoryMb.push(memoryKb / 1024)
            rows.set(label, row)
        }
        process.stdout.write(`\r[measure] sample ${i + 1}/${count}`)
    }
    process.stdout.write('\n')

    const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length
    const fixed = (value, digits = 1) => value.toFixed(digits)
    const rendererBytes = sizeOf(join(DESKTOP_DIR, 'out/renderer'))
    console.log(`\nView ${view}, ${LOADS.crew30.agents.length} Crew Members in ${LOADS.crew30.boxes.length} Boxes, ${WIDTH} px window, ${count} samples every ${everySeconds} s after a ${SETTLE_MS / 1000} s settle.`)
    console.log(`Machine ${hostname()}, Electron ${await app.evaluate(() => process.versions.electron)}, ${process.arch}. In front for ${inFront}/${count} samples; on battery for ${onBattery}/${count}.`)
    console.log('\n| Process | CPU avg | CPU peak | Memory avg | Memory peak |')
    console.log('| --- | --- | --- | --- | --- |')
    for (const [label, row] of [...rows].sort(([a], [b]) => a.localeCompare(b))) {
        console.log(`| ${label} | ${fixed(average(row.cpu), 2)}% | ${fixed(Math.max(...row.cpu), 2)}% | ${fixed(average(row.memoryMb))} MB | ${fixed(Math.max(...row.memoryMb))} MB |`)
    }
    console.log(`\nMovers at a sample: avg ${fixed(average(movers))}, peak ${Math.max(...movers)}.`)
    console.log(`\nBuilt renderer (out/renderer): ${fixed(rendererBytes / 1024 / 1024, 2)} MB`)
} finally {
    await app.close()
    hub.close()
}
