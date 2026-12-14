// [CREW-CUBED] Crew Campus. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew Campus against a fake hub: a local server answers the four GET routes Crew Campus reads from
// fixtures (load A, then load B), so the window draws the town through the real read path, pictures
// included. Checks: no console errors, the 3D canvas, every agent in the list, GPU memory flat after
// 100 pushed snapshots, and a second run without a GPU showing the list only. Crew Campus shows inside
// the main window, right of the fixture page's 240 px sidebar: a click there or Back to chat hides it.
// Captures at 360, 768 and 1280 px wide, light and dark.
//
//   pnpm --filter rerun-desktop build   (RERUN_DESKTOP_CHANNEL=dev)
//   node apps/desktop-app/e2e/crew-blocks.mjs [outDir]

import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DESKTOP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-blocks')
mkdirSync(outDir, { recursive: true })

const picture = readFileSync(join(DESKTOP_DIR, 'src/renderer/src/crew-blocks/chief.png'))
const STATUSES = ['working', 'idle', 'waiting', 'error', 'working', 'idle']
const NAMES = ['Sales', 'Support', null, 'Marketing', 'Ops', 'Finance', 'Legal', 'Design', 'Hiring', 'Research', 'Success', 'Product']
const FIRST = ['Ava', 'Max', 'Iris', 'Theo', 'Nina', 'Ruby', 'Zed', 'Lou', 'Kai', 'Mara']

function load(boxCount, agentCount) {
    const boxes = Array.from({ length: boxCount }, (_, i) => ({ id: `box-${i}`, name: NAMES[i % NAMES.length] ?? null, createdAt: `2026-01-01T00:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}Z` }))
    const agents = Array.from({ length: agentCount }, (_, i) => ({
        id: `agent-${i}`,
        name: `${FIRST[i % FIRST.length]} ${i}`,
        spaceId: boxes[i % boxCount].id,
        status: STATUSES[i % STATUSES.length],
        disabledAt: null,
        templateId: null,
        look: i % 4 === 3 ? null : { eyes: 'dot', mouth: 'smile', color: '#3fa7ff', image: { id: `img-${i}`, url: `/coworker-images/${i}.png` } },
    }))
    return { boxes, agents }
}
// An organization's workspace as Crew Cubed installs it: no Chief of Staff, the coworker Chief in the Crew HQ Box.
const ORGANIZATION = {
    // Jason's workspace on 2026-12-13: Test Assistant moved into Crew HQ beside Chief, the Test Box deleted.
    boxes: [{ id: 'box-front', name: 'Crew HQ', createdAt: '2026-01-02T00:00:00Z' }],
    agents: [
        { id: 'agent-test', name: 'Test Assistant', spaceId: 'box-front', status: 'idle', disabledAt: null, templateId: null, look: null },
        { id: 'agent-chief', name: 'Chief', spaceId: 'box-front', status: 'idle', disabledAt: null, templateId: null, look: { eyes: 'dot', mouth: 'smile', color: '#4a35ec', image: { id: 'img-chief', url: '/coworker-images/chief.png' } } },
    ],
    chiefOfStaff: false,
}
const LOADS = { A: load(12, 45), B: load(40, 500), ORGANIZATION }
let current = LOADS.A
let overview = []
const row = (agentId, sessionId, origin, pending) => {
    const at = new Date().toISOString()
    return { agentId, pending, latest: { id: null, agentId, engineSessionId: sessionId, title: 'Hand-off', status: 'working', source: 'agent', updatedAt: at, createdAt: at, originAgentId: origin?.id ?? null, originAgentName: origin?.name ?? null } }
}

// Like Rerun's page: a sidebar column holding an aside with a nav, the chat on its right.
const HUB_PAGE = `<!doctype html><title>hub</title><body style="margin:0;display:flex;height:100vh">
<div id="sidebar" style="width:240px;flex:none"><aside><nav><button id="coworker" style="margin-top:80px" onclick="document.body.dataset.clicked='yes'">Test Assistant</button></nav></aside></div>
<main style="flex:1"><p>fixture hub</p></main></body>`

const server = createServer((request, response) => {
    const url = request.url ?? ''
    const json = (body) => response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body))
    if (url.startsWith('/coworker-images/')) return void response.writeHead(200, { 'content-type': 'image/png', 'content-length': picture.length }).end(picture)
    if (url === '/api/desktop/config') return json({ app: 'rerun', apiVersion: 1, minShellVersion: '0.0.0' })
    if (url === '/api/v1/workspaces') return json([{ id: 7, name: 'Acme', slug: 'acme' }])
    if (url === '/api/v1/boxes') return json(current.boxes)
    if (url === '/api/v1/agents') return json(current.agents)
    if (url === '/api/v1/agents/conversations') return json(overview)
    if (url === '/api/v1/me') return json({ workspace: { id: 7, ...(current.chiefOfStaff === false ? { chiefOfStaff: false } : {}) } })
    if (url.startsWith('/api/')) return void response.writeHead(404).end()
    response.writeHead(200, { 'content-type': 'text/html' }).end(HUB_PAGE)
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const base = `http://127.0.0.1:${server.address().port}`

async function launch(extraArgs) {
    const userData = mkdtempSync(join(tmpdir(), 'crew-campus-e2e-'))
    const app = await electron.launch({ executablePath: require('electron'), args: [...extraArgs, DESKTOP_DIR], env: { ...process.env, RERUN_DESKTOP_URL: base, RERUN_DESKTOP_USER_DATA: userData } })
    const first = await app.firstWindow()
    await first.waitForURL((url) => url.toString().startsWith(base), { timeout: 30000 })
    return app
}

async function openCampus(app, errors) {
    const opened = app.waitForEvent('window', (page) => page.url().includes('crew-blocks.html'))
    await app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.getMenuItemById('crew-blocks')?.click())
    const page = await opened
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
    page.on('pageerror', (error) => errors.push(error.stack ?? String(error)))
    return page
}

const resize = (app, width) =>
    app.evaluate(({ BrowserWindow }, [w, hub]) => {
        const main = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(hub))
        main?.setContentSize(w, Math.max(560, Math.round(w * 0.66)))
    }, [width, base])

// Where Crew Campus sits in the main window, or that it doesn't, and who has the keyboard.
const campusState = (app) =>
    app.evaluate(({ BrowserWindow }, hub) => {
        const main = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(hub))
        const view = main?.contentView.children.find((child) => child.webContents?.getURL().includes('crew-blocks.html'))
        // Who has the keyboard only means something while the window is in front: null otherwise.
        const front = !!main?.isFocused()
        return view ? { shown: true, bounds: view.getBounds(), focused: front ? view.webContents.isFocused() : null } : { shown: false, mainFocused: front ? !!main?.webContents.isFocused() : null }
    }, base)

const toggleCampus = (app) => app.evaluate(({ Menu }) => Menu.getApplicationMenu()?.getMenuItemById('crew-blocks')?.click())

async function showCampus(app) {
    if ((await campusState(app)).shown) return
    await toggleCampus(app)
    for (let i = 0; i < 20 && !(await campusState(app)).shown; i++) await new Promise((done) => setTimeout(done, 100))
}

async function captures(app, page, name) {
    for (const theme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme: theme })
        for (const width of [360, 768, 1280]) {
            await resize(app, width)
            await page.waitForTimeout(600)
            await page.screenshot({ path: join(outDir, `${name}-${theme}-${width}.png`) })
        }
    }
    await resize(app, 1280)
}

// The list is Crew Campus's own only over the chat, in a window too narrow for both.
const expectRows = async (app, page, agents) => {
    await resize(app, 640)
    await page.waitForFunction((n) => document.querySelectorAll('.campus-list-scroll section:not([aria-labelledby="campus-needs-you"]) .campus-row').length === n, agents + 1, { timeout: 20000 })
    console.log(`[e2e] list shows all ${agents} agents and the Chief`)
}

let failed = false
const errors = []
const app = await launch([])
try {
    const page = await openCampus(app, errors)
    await page.waitForSelector('.campus-canvas canvas', { timeout: 20000 })
    console.log('[e2e] 3D canvas present')
    await expectRows(app, page, LOADS.A.agents.length)

    const hub = app.windows().find((candidate) => candidate.url().startsWith(base))
    const zoom = await app.evaluate(({ BrowserWindow }, hub) => BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(hub))?.webContents.getZoomFactor() ?? 1, base)
    const top = process.platform === 'darwin' ? 28 : 32
    const pageWidth = () => hub.evaluate(() => innerWidth)

    // Crew Campus view in a wide window: the chat keeps the left part, which the page takes for its whole
    // width, and Crew Campus the right, below the title bar strip. (Who has the keyboard after this resize is
    // the system's choice; the keyboard after the switch is checked in crew-cubed-local-shell.mjs.)
    await resize(app, 1280)
    await page.waitForTimeout(800)
    const placed = await campusState(app)
    const chat = Math.round(1280 * 0.42)
    console.log(`[e2e] Crew Campus view at 1280: ${JSON.stringify(placed)}, page width ${await pageWidth()}`)
    if (!placed.shown || placed.bounds.x !== chat || placed.bounds.y !== top || placed.bounds.width !== 1280 - chat || (await pageWidth()) !== chat) failed = true
    if (await page.$('.campus-topbar')) failed = true

    // A click in the chat is the chat's: Crew Campus stays beside it.
    await hub.click('#coworker')
    await page.waitForTimeout(300)
    const afterClick = await campusState(app)
    const clicked = await hub.evaluate(() => document.body.dataset.clicked)
    console.log(`[e2e] after a click in the chat: shown ${afterClick.shown}, page got the click: ${clicked}`)
    if (!afterClick.shown || clicked !== 'yes') failed = true

    // The divider follows a drag and stays within its limits.
    const content = await app.evaluate(({ BrowserWindow }, hub) => BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(hub)).getContentBounds(), base)
    await page.evaluate((x) => window.crewBlocks.dragDivider(x, true), content.x + 768)
    await page.waitForTimeout(400)
    const dragged = await campusState(app)
    console.log(`[e2e] after dragging the divider to 768: x ${dragged.bounds?.x}, page width ${await pageWidth()}`)
    if (dragged.bounds?.x !== 768 || (await pageWidth()) !== 768) failed = true
    await page.evaluate((x) => window.crewBlocks.dragDivider(x, true), content.x + Math.round(1280 * 0.42))
    await page.waitForTimeout(300)

    // The menu command goes back to Conversation view: the page has its whole window again.
    await toggleCampus(app)
    await page.waitForTimeout(300)
    console.log(`[e2e] Conversation view: shown ${(await campusState(app)).shown}, page width ${await pageWidth()}`)
    if ((await campusState(app)).shown || (await pageWidth()) !== 1280) failed = true

    // A window too narrow for both: Crew Campus over the chat, right of the sidebar, as before.
    await resize(app, 640)
    await showCampus(app)
    await page.waitForTimeout(800)
    const over = await campusState(app)
    console.log(`[e2e] at 640: ${JSON.stringify(over)}, page width ${await pageWidth()}`)
    if (!over.shown || Math.abs(over.bounds.x - 240 * zoom) > 1 || over.bounds.y !== top || (await pageWidth()) !== 640) failed = true

    // There, a click in the sidebar hides Crew Campus, and the page still gets the click.
    await hub.evaluate(() => delete document.body.dataset.clicked)
    await hub.click('#coworker')
    await page.waitForTimeout(300)
    const afterNarrowClick = await campusState(app)
    console.log(`[e2e] at 640 after a sidebar click: ${JSON.stringify(afterNarrowClick)}`)
    if (afterNarrowClick.shown || (await hub.evaluate(() => document.body.dataset.clicked)) !== 'yes' || afterNarrowClick.mainFocused === false) failed = true

    // Back to chat hides it too.
    await showCampus(app)
    await page.click('.campus-topbar button')
    await page.waitForTimeout(200)
    const afterBack = await campusState(app)
    console.log(`[e2e] after Back to chat: ${JSON.stringify(afterBack)}`)
    if (afterBack.shown) failed = true
    await showCampus(app)

    // No sidebar (the page's phone layout): full width.
    await hub.evaluate(() => document.getElementById('sidebar').remove())
    await page.waitForTimeout(100)
    await resize(app, 600)
    await page.waitForTimeout(600)
    const full = await campusState(app)
    console.log(`[e2e] with no sidebar: ${JSON.stringify(full.bounds)}`)
    if (full.bounds?.x !== 0) failed = true
    await resize(app, 1280)

    await page.waitForTimeout(1500)
    await captures(app, page, 'load-a')

    // The hand-offs and the waiting requests are read out in Crew Campus's list: over the chat.
    await resize(app, 640)
    // A hand-off from Ava 0 to Theo 3, and three requests waiting on a person, on the next overview read.
    overview = [row('agent-3', 'session-new', { id: 'agent-0', name: 'Ava 0' }, 3)]
    await page.waitForFunction(() => document.querySelector('[aria-live="polite"]')?.textContent?.includes('→'), null, { timeout: 25000 })
    const said = await page.textContent('[aria-live="polite"]')
    console.log(`[e2e] live region: ${said}`)
    if (said?.replace('\u200b', '') !== 'Ava 0 → Theo 3') failed = true
    await page.waitForSelector('.campus-pending', { timeout: 25000 })
    const pendingLine = await page.textContent('.campus-pending')
    console.log(`[e2e] pending line: ${pendingLine}`)
    if (pendingLine !== 'Requests waiting on you: 3') failed = true
    await page.waitForTimeout(1500)
    console.log(`[e2e] town life: ${JSON.stringify(await page.evaluate(() => window.crewCampusDebug?.life()))}`)
    await page.screenshot({ path: join(outDir, 'courier.png') })
    overview = []

    await resize(app, 480)
    await page.waitForTimeout(400)
    const closedDrawer = await page.evaluate(() => document.querySelector('.campus-panel')?.hasAttribute('inert'))
    console.log(`[e2e] closed drawer at 480 px window is out of the tab order: ${closedDrawer}`)
    if (!closedDrawer) failed = true
    // Beside the chat the town has the whole view: the chat's own list of coworkers is the list.
    await resize(app, 1600)
    await page.waitForTimeout(600)
    const townOnly = !(await page.$('.campus-panel')) && !(await page.$('.campus-toggle')) && !!(await page.$('canvas'))
    await page.screenshot({ path: join(outDir, 'board-town-only.png') })
    // Picking an agent there opens its chat beside the town, which stays.
    await page.evaluate(() => window.crewBlocks.openAgent('agent-2'))
    await page.waitForTimeout(300)
    console.log(`[e2e] beside the chat: town only ${townOnly}, Crew Campus still shown after opening an agent: ${(await campusState(app)).shown}`)
    if (!townOnly || !(await campusState(app)).shown) failed = true

    // Over the chat (a narrow window) Crew Campus keeps its list, in a drawer.
    await resize(app, 640)
    await page.waitForTimeout(600)
    const openList = async () => {
        const closed = () => page.evaluate(() => document.querySelector('.campus-panel')?.hasAttribute('inert'))
        if (await closed()) await page.click('.campus-toggle')
        await page.waitForFunction(() => !document.querySelector('.campus-panel')?.hasAttribute('inert'), null, { timeout: 5000 })
        await page.waitForTimeout(300)
    }
    await openList()
    await page.click('.campus-row[data-agent="agent-2"]')
    await page.waitForSelector('.campus-card')
    await page.screenshot({ path: join(outDir, 'card.png') })
    console.log(`[e2e] card: ${(await page.textContent('.campus-card'))?.replace(/\s+/g, ' ')}`)

    // Actions: each opens the Finish panel; "Go to the main app" sends the person there and closes it.
    const finish = async (open, expected, shot) => {
        await open()
        await page.waitForSelector('#campus-finish-title')
        const text = (await page.textContent('.campus-card'))?.replace(/\s+/g, ' ')
        console.log(`[e2e] finish panel: ${text}`)
        if (!text?.includes(expected)) failed = true
        await page.waitForTimeout(300)
        if (shot) await page.screenshot({ path: join(outDir, shot) })
        await page.click('.campus-card .campus-button-primary')
        await page.waitForSelector('#campus-finish-title', { state: 'detached' })
        const afterGo = await campusState(app)
        if (afterGo.shown) {
            console.log('[e2e] Crew Campus still shows after Go to the main app')
            failed = true
        }
        await showCampus(app)
        const focused = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80) ?? 'none')
        console.log(`[e2e] focus after Go: ${focused}`)
        if (focused.startsWith('<body')) failed = true
        if (await page.$('#campus-building-name')) {
            console.log('[e2e] building card came back after Go')
            failed = true
        }
    }
    await finish(() => page.click('.campus-card-menu button:has-text("Move to Box")'), 'right-click Iris 2 in the Coworkers list, then Move to Box.', 'finish-agent.png')
    await finish(async () => {
        await openList()
        await page.click('button[aria-label="Actions for Sales"]')
        await page.waitForSelector('#campus-building-name')
        await page.click('.campus-card button:has-text("Delete")')
    }, 'The main app explains what happens to its agents.', 'finish-box.png')
    await finish(async () => {
        await openList()
        await page.click('.campus-list-top button')
    }, 'use New Box at the top of the Coworkers list.')
    await resize(app, 480)
    await page.click('.campus-toggle')
    await page.waitForTimeout(300)
    await page.screenshot({ path: join(outDir, 'list-480.png') })
    await finish(async () => {
        await page.click('button[aria-label="Actions for Sales"]')
        await page.click('.campus-card button:has-text("Close")')
        await page.click('.campus-toggle')
        await page.click('button[aria-label="Actions for Sales"]')
        await page.click('.campus-card button:has-text("Rename")')
    }, 'right-click Sales in the Coworkers list, then Rename.', 'finish-480.png')
    await resize(app, 1280)

    current = LOADS.B
    await page.close()
    const reopened = await openCampus(app, errors)
    await reopened.waitForSelector('.campus-canvas canvas', { timeout: 20000 })
    await expectRows(app, reopened, LOADS.B.agents.length)
    await reopened.waitForTimeout(3000)
    await captures(app, reopened, 'load-b')

    const snapshot = await reopened.evaluate(() => window.crewBlocks.snapshot())
    const statusRound = async (from, to) => {
        for (let i = from; i < to; i++) {
            const statuses = ['working', 'waiting', 'error', 'idle', 'offline']
            const next = { ...snapshot, agents: snapshot.agents.map((agent, k) => ({ ...agent, status: statuses[(k + i) % 5] })) }
            await app.evaluate(({ webContents }, snap) => {
                const campus = webContents.getAllWebContents().find((contents) => contents.getURL().includes('crew-blocks.html'))
                campus?.send('crew-blocks:event:snapshot', snap)
            }, i === to - 1 ? snapshot : next)
            await reopened.waitForTimeout(16)
        }
        await reopened.waitForTimeout(1500)
    }
    // A first round shows every status once, so textures used for the first time are on the GPU.
    await statusRound(0, 5)
    const before = await reopened.evaluate(() => window.crewCampusDebug?.memory())
    await statusRound(0, 100)
    const after = await reopened.evaluate(() => window.crewCampusDebug?.memory())
    console.log(`[e2e] GPU memory before ${JSON.stringify(before)}, after 100 snapshots ${JSON.stringify(after)}`)
    if (!before || before.geometries !== after.geometries || before.textures !== after.textures) failed = true

    // [CREW-CUBED] Without Rerun's Chief of Staff, Chief sits on Crew HQ's top floor, listed once, and the
    // rest of the Crew HQ Box on the floor under him: one Crew HQ, no second building.
    current = LOADS.ORGANIZATION
    await reopened.close()
    await resize(app, 640)
    const organization = await openCampus(app, errors)
    await organization.waitForSelector('.campus-canvas canvas', { timeout: 20000 })
    await organization.waitForFunction(() => document.querySelectorAll('.campus-list-scroll section:not([aria-labelledby="campus-needs-you"]) .campus-row').length === 2, null, { timeout: 20000 })
    const rows = await organization.$$eval('.campus-list-scroll section:not([aria-labelledby="campus-needs-you"]) .campus-row-name', (items) => items.map((item) => item.textContent ?? ''))
    const chiefRows = rows.filter((name) => name.trim() === 'Chief')
    const list = await organization.textContent('.campus-list-scroll')
    console.log(`[e2e] organization workspace rows: ${JSON.stringify(rows)}`)
    const signs = await organization.$$eval('.campus-list-scroll h2, .campus-list-scroll h3', (items) => items.map((item) => item.textContent ?? ''))
    console.log(`[e2e] organization workspace buildings: ${JSON.stringify(signs)}`)
    if (chiefRows.length !== 1 || (list ?? '').includes('Chief of Staff') || signs.filter((sign) => sign.trim() === 'Crew HQ').length !== 1) failed = true
    if (JSON.stringify(rows.map((name) => name.trim())) !== JSON.stringify(['Chief', 'Test Assistant'])) failed = true
    await organization.waitForTimeout(2000)
    await captures(app, organization, 'organization')
} finally {
    await app.close()
}

// Without a GPU, three.js logs that it couldn't create a WebGL context: that is the expected path.
const noGpuErrors = []
const noGpu = await launch(['--disable-gpu', '--disable-software-rasterizer'])
try {
    current = LOADS.A
    const page = await openCampus(noGpu, noGpuErrors)
    await page.waitForSelector('.campus.no-3d', { timeout: 20000 })
    await expectRows(noGpu, page, LOADS.A.agents.length)
    const note = await page.textContent('[role="status"]')
    console.log(`[e2e] without a GPU: ${note}`)
    if (note !== '3D view is off on this computer.') failed = true
    await captures(noGpu, page, 'no-gpu')
} finally {
    await noGpu.close()
    server.close()
}

const real = [...errors, ...noGpuErrors.filter((text) => !/WebGL context/i.test(text))]
console.log(real.length ? `[e2e] console errors:\n${real.join('\n')}` : '[e2e] no console errors')
console.log(`[e2e] captures in ${outDir}`)
if (failed || real.length) process.exitCode = 1
