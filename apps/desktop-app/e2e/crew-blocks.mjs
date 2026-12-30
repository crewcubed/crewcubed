// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew HQ against a fake hub (crew-hub-fixture.mjs): a local server answers the GET routes Crew HQ reads from
// fixtures (load A, then load B), so the window draws the building through the real read path, pictures
// included. Checks: no console errors, the building, a character button and its label, the "need you"
// chip, a Dept. sign opening its card, a Crew Member opening its chat with no card, every Crew Member in the list. Crew HQ shows inside the main
// window, right of the fixture page's 240 px sidebar: a click there or Back to chat hides it.
// Captures at 360, 768 and 1280 px wide, light and dark, and by day and by night at 1280 and 800 px
// with the 30- and 200-member fixtures, plus Chief's Office scrolled to its right end at 800 px.
//
//   pnpm --filter rerun-desktop build   (RERUN_DESKTOP_CHANNEL=dev)
//   node apps/desktop-app/e2e/crew-blocks.mjs [outDir]

import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { DESKTOP_DIR, LOADS, overviewRow as row, startFakeHub } from './crew-hub-fixture.mjs'
import { temporaryFolder } from './crew-cubed-temp-folder.mjs'

const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-blocks')
mkdirSync(outDir, { recursive: true })

const fakeHub = await startFakeHub(LOADS.A)
const base = fakeHub.base

async function launch(extraArgs) {
    const userData = temporaryFolder('crew-campus-e2e-')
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

// Where Crew HQ sits in the main window, or that it doesn't, and who has the keyboard.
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

// The agents the main window was told to open a chat for (what Crew HQ's openAgent sends it).
const watchOpens = (app) =>
    app.evaluate(({ BrowserWindow }, hub) => {
        const main = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(hub))
        globalThis.__crewOpened = []
        if (!main || main.webContents.__crewWatched) return
        main.webContents.__crewWatched = true
        const send = main.webContents.send.bind(main.webContents)
        main.webContents.send = (channel, ...args) => {
            if (channel === 'rerun-shell:event:coworker-dock-open') globalThis.__crewOpened.push(args[0])
            return send(channel, ...args)
        }
    }, base)
const opensSeen = (app) => app.evaluate(() => globalThis.__crewOpened ?? [])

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

// Crew HQ at a given hour (`?hour=`), then back to the real time with `null`.
async function atHour(page, hour) {
    const url = new URL(page.url())
    if (hour === null) url.searchParams.delete('hour')
    else url.searchParams.set('hour', String(hour))
    await page.goto(url.toString())
    await page.waitForSelector('.hq-plane .hq-character', { timeout: 20000 })
}

async function dayAndNight(app, page, name, drawn) {
    for (const [phase, hour] of [['day', 13], ['night', 22]]) {
        await atHour(page, hour)
        await page.waitForFunction((n) => document.querySelectorAll('.hq-character').length >= n, drawn, { timeout: 60000 })
        for (const width of [1280, 800]) {
            await resize(app, width)
            await page.waitForTimeout(1600)
            await page.screenshot({ path: join(outDir, `${name}-${phase}-${width}.png`) })
        }
        // Chief's Office scrolled to its right end, where the balcony is.
        await page.evaluate(() => {
            const scroller = document.querySelector('.hq-scroll')
            if (scroller) scroller.scrollTo({ left: scroller.scrollWidth, top: 0, behavior: 'instant' })
        })
        await page.waitForTimeout(400)
        await page.screenshot({ path: join(outDir, `${name}-${phase}-800-right.png`) })
        await page.evaluate(() => document.querySelector('.hq-scroll')?.scrollTo({ left: 0, top: 0, behavior: 'instant' }))
    }
    await atHour(page, null)
    await resize(app, 1280)
}

const pushStatuses = (app, snapshot, statusOf) =>
    app.evaluate(({ webContents }, snap) => {
        const campus = webContents.getAllWebContents().find((contents) => contents.getURL().includes('crew-blocks.html'))
        campus?.send('crew-blocks:event:snapshot', snap)
    }, { ...snapshot, agents: snapshot.agents.map((agent, k) => ({ ...agent, status: statusOf(agent, k) })) })

// The list is Crew HQ's own only over the chat, in a window too narrow for both.
const expectRows = async (app, page, agents) => {
    await resize(app, 640)
    await page.waitForFunction((n) => document.querySelectorAll('.campus-list-scroll section:not([aria-labelledby="campus-needs-you"]) .campus-row').length === n, agents + 1, { timeout: 20000 })
    console.log(`[e2e] list shows all ${agents} agents and the Chief`)
}

// Crew HQ in motion (crew-hq.md, "Cost"): the cap holds with 200 Crew Members, 100 idle; only transform and
// opacity move; nothing runs between scenes, under reduced motion, or in Conversation view.
async function costChecks(app, page, load) {
    let ok = true
    const debug = (name) => page.evaluate((key) => window.crewHqDebug?.[key](), name)
    fakeHub.current = load
    const url = new URL(page.url())
    url.searchParams.set('hqdemo', 'full')
    await page.goto(url.toString())
    await page.waitForFunction((n) => document.querySelectorAll('.hq-character').length >= n, load.agents.length - 2, { timeout: 60000 })
    await app.evaluate(({ BrowserWindow }, hub) => BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(hub))?.focus(), base)
    const snapshot = await page.evaluate(() => window.crewBlocks.snapshot())
    await pushStatuses(app, { ...snapshot, chief: snapshot.chief && { ...snapshot.chief, status: 'idle' } }, (_, k) => (k % 2 ? 'idle' : 'working'))
    let most = 0
    const props = new Set()
    for (let i = 0; i < 24; i++) {
        await page.waitForTimeout(500)
        most = Math.max(most, await debug('movers'))
        for (const prop of await page.evaluate(() => document.getAnimations().flatMap((animation) => animation.effect.getKeyframes().flatMap((frame) => Object.keys(frame))))) props.add(prop)
    }
    const cap = (await app.evaluate(({ powerMonitor }) => powerMonitor.isOnBatteryPower())) ? 5 : 10
    const moved = [...props].filter((prop) => !['offset', 'easing', 'composite', 'computedOffset'].includes(prop))
    console.log(`[e2e] Crew HQ with ${load.agents.length} Crew Members, 100 idle: at most ${most} movers (cap ${cap}), animated properties ${JSON.stringify(moved)}`)
    if (most === 0 || most > cap || moved.some((prop) => prop !== 'transform' && prop !== 'opacity')) ok = false

    url.searchParams.delete('hqdemo')
    await page.goto(url.toString())
    await page.waitForFunction((n) => document.querySelectorAll('.hq-character').length >= n, load.agents.length - 2, { timeout: 60000 })
    // A full building always has a scene on: offline, theirs end and none starts.
    fakeHub.current = { ...load, agents: load.agents.map((agent) => ({ ...agent, status: 'offline' })) }
    await pushStatuses(app, { ...snapshot, chief: snapshot.chief && { ...snapshot.chief, status: 'offline' } }, () => 'offline')
    await page.waitForFunction(() => window.crewHqDebug.playing().length === 0 && window.crewHqDebug.effects() === 0, null, { timeout: 60000, polling: 50 })
    const between = await debug('animations')
    console.log(`[e2e] between scenes: ${between} animations`)
    if (between !== 0) ok = false
    fakeHub.current = load
    await pushStatuses(app, snapshot, (_, k) => (k % 2 ? 'idle' : 'working'))

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.evaluate(() => window.crewHqDebug.play('coffee'))
    await page.waitForTimeout(1500)
    const reduced = { animations: await debug('animations'), movers: await debug('movers'), flagged: await debug('reducedMotion') }
    console.log(`[e2e] reduced motion: ${JSON.stringify(reduced)}`)
    if (reduced.animations !== 0 || reduced.movers !== 0 || !reduced.flagged) ok = false
    await page.emulateMedia({ reducedMotion: 'no-preference' })

    await page.evaluate(() => window.crewHqDebug.play('desk-chat'))
    await page.waitForTimeout(300)
    await toggleCampus(app)
    await page.waitForTimeout(600)
    const still = async (name) => {
        const seen = { paused: await debug('paused'), timer: await debug('timer'), animations: await debug('animations'), movers: await debug('movers') }
        console.log(`[e2e] ${name}: ${JSON.stringify(seen)}`)
        if (!seen.paused || seen.timer || seen.animations !== 0 || seen.movers !== 0) ok = false
    }
    await still('Conversation view')
    await showCampus(app)
    await page.waitForTimeout(400)
    if (await debug('paused')) ok = false

    const main = (action) => app.evaluate(({ BrowserWindow }, [hub, verb]) => BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(hub))?.[verb](), [base, action])
    await page.evaluate(() => window.crewHqDebug.play('desk-chat'))
    await page.waitForTimeout(300)
    await main('minimize')
    // The hidden signal comes from the main process; give it up to 5 s (it is slower while the display sleeps).
    for (let waited = 0; waited < 5000 && !(await debug('paused')); waited += 250) await page.waitForTimeout(250)
    await page.waitForTimeout(300)
    await still('window minimised')
    await main('restore')
    await page.waitForTimeout(800)
    return ok
}

let failed = false
const errors = []
const app = await launch([])
try {
    const page = await openCampus(app, errors)
    await page.waitForSelector('.hq-plane .hq-character', { timeout: 20000 })
    const drawn = await page.$$eval('.hq-character', (items) => items.length)
    const floors = await page.$$eval('.hq-floor h2', (items) => items.map((item) => item.textContent))
    console.log(`[e2e] building: ${drawn} characters, floors ${JSON.stringify(floors)}`)
    if (floors.at(-1) !== 'Lobby' || drawn === 0) failed = true
    await expectRows(app, page, LOADS.A.agents.length)

    // A character is a button named "name, Dept., status", in its Dept.'s group.
    const first = LOADS.A.agents.find((agent) => !agent.disabledAt) ?? LOADS.A.agents[0]
    const label = await page.getAttribute(`.hq-character[data-agent="${first.id}"]`, 'aria-label')
    const owner = await page.evaluate((id) => document.querySelector(`[aria-owns~="hq-c-${id}"]`)?.getAttribute('aria-label') ?? null, first.id)
    console.log(`[e2e] character label: ${label}; its group: ${owner}`)
    if (!label?.startsWith(`${first.name}, `) || label.split(', ').length !== 3 || !owner) failed = true

    // The chip counts the raised hands and goes to the next one.
    const loaded = await page.evaluate(() => window.crewBlocks.snapshot())
    await pushStatuses(app, loaded, (_, k) => (k < 3 ? 'waiting' : 'idle'))
    await page.waitForSelector('.hq-chip', { timeout: 5000 })
    const chip = await page.textContent('.hq-chip')
    await page.click('.hq-chip')
    await page.waitForTimeout(800)
    const chipFocus = await page.evaluate(() => document.activeElement?.getAttribute('data-status'))
    console.log(`[e2e] chip: ${chip}, focus after a tap on a character that is ${chipFocus}`)
    if (chip?.trim() !== '3 need you' || chipFocus !== 'waiting') failed = true
    await pushStatuses(app, loaded, (agent) => agent.status)

    // A Dept. sign opens that Dept.'s card.
    await resize(app, 1280)
    await page.waitForTimeout(600)
    const sign = await page.$('.hq-room-dept .hq-sign-button')
    const signText = (await sign?.textContent())?.trim()
    await sign?.click()
    await page.waitForSelector('#campus-building-name', { timeout: 5000 })
    const cardName = (await page.textContent('#campus-building-name'))?.trim()
    console.log(`[e2e] sign "${signText}" opens the card of "${cardName}"`)
    if (!signText || cardName !== signText) failed = true
    await page.click('.campus-card button:has-text("Close")')

    const hub = app.windows().find((candidate) => candidate.url().startsWith(base))
    const zoom = await app.evaluate(({ BrowserWindow }, hub) => BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(hub))?.webContents.getZoomFactor() ?? 1, base)
    const top = process.platform === 'darwin' ? 28 : 32
    const pageWidth = () => hub.evaluate(() => innerWidth)

    // Crew HQ view in a wide window: the chat keeps the left part, which the page takes for its whole
    // width, and Crew HQ the right, below the title bar strip. (Who has the keyboard after this resize is
    // the system's choice; the keyboard after the switch is checked in crew-cubed-local-shell.mjs.)
    await resize(app, 1280)
    await page.waitForTimeout(800)
    const placed = await campusState(app)
    const chat = Math.round(1280 * 0.42)
    console.log(`[e2e] Crew HQ view at 1280: ${JSON.stringify(placed)}, page width ${await pageWidth()}`)
    if (!placed.shown || placed.bounds.x !== chat || placed.bounds.y !== top || placed.bounds.width !== 1280 - chat || (await pageWidth()) !== chat) failed = true
    if (await page.$('.campus-topbar')) failed = true

    // A click in the chat is the chat's: Crew HQ stays beside it.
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

    // A window too narrow for both: Crew HQ over the chat, right of the sidebar, as before.
    await resize(app, 640)
    await showCampus(app)
    await page.waitForTimeout(800)
    const over = await campusState(app)
    console.log(`[e2e] at 640: ${JSON.stringify(over)}, page width ${await pageWidth()}`)
    if (!over.shown || Math.abs(over.bounds.x - 240 * zoom) > 1 || over.bounds.y !== top || (await pageWidth()) !== 640) failed = true

    // There, a click in the sidebar hides Crew HQ, and the page still gets the click.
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

    // The hand-offs and the waiting requests are read out in Crew HQ's list: over the chat.
    await resize(app, 640)
    // A hand-off from Ava 0 to Theo 3, and three requests waiting on a person, on the next overview read.
    fakeHub.overview = [row('agent-3', 'session-new', { id: 'agent-0', name: 'Ava 0' }, 3)]
    await page.waitForFunction(() => document.querySelector('[aria-live="polite"]')?.textContent?.includes('→'), null, { timeout: 25000 })
    const said = await page.textContent('[aria-live="polite"]')
    console.log(`[e2e] live region: ${said}`)
    if (said?.replace('\u200b', '') !== 'Ava 0 → Theo 3') failed = true
    await page.waitForSelector('.campus-pending', { timeout: 25000 })
    const pendingLine = await page.textContent('.campus-pending')
    console.log(`[e2e] pending line: ${pendingLine}`)
    if (pendingLine !== 'Requests waiting on you: 3') failed = true
    await page.waitForTimeout(1500)
    await page.screenshot({ path: join(outDir, 'courier.png') })
    fakeHub.overview = []

    await resize(app, 480)
    await page.waitForTimeout(400)
    const closedDrawer = await page.evaluate(() => document.querySelector('.campus-panel')?.hasAttribute('inert'))
    console.log(`[e2e] closed drawer at 480 px window is out of the tab order: ${closedDrawer}`)
    if (!closedDrawer) failed = true
    // Beside the chat the building has the whole view: the chat's own list of coworkers is the list.
    await resize(app, 1600)
    await page.waitForTimeout(600)
    const townOnly = !(await page.$('.campus-panel')) && !(await page.$('.campus-toggle')) && !!(await page.$('.hq-plane'))
    await page.screenshot({ path: join(outDir, 'board-town-only.png') })
    // Picking a Crew Member there opens its chat beside the building, which stays, and no card opens
    // (Jason 2026-12-15: the chat beside it is the card).
    await watchOpens(app)
    await page.click('.hq-character[data-agent="agent-2"]')
    await page.waitForTimeout(400)
    const besideOpens = await opensSeen(app)
    const besideCard = !!(await page.$('.campus-card'))
    console.log(`[e2e] beside the chat: building only ${townOnly}, Crew HQ still shown after a click on a character: ${(await campusState(app)).shown}, chats opened ${JSON.stringify(besideOpens)}, card ${besideCard}`)
    if (!townOnly || !(await campusState(app)).shown || besideOpens.join() !== 'agent-2' || besideCard) failed = true

    // Over the chat (a narrow window) Crew HQ keeps its list, in a drawer.
    await resize(app, 640)
    await page.waitForTimeout(600)
    const openList = async () => {
        const closed = () => page.evaluate(() => document.querySelector('.campus-panel')?.hasAttribute('inert'))
        if (await closed()) await page.click('.campus-toggle')
        await page.waitForFunction(() => !document.querySelector('.campus-panel')?.hasAttribute('inert'), null, { timeout: 5000 })
        await page.waitForTimeout(300)
    }
    // A Crew Member in the list opens its chat straight away, with no card: over the chat Crew HQ gives way.
    await openList()
    await watchOpens(app)
    await page.click('.campus-row[data-agent="agent-2"]')
    await page.waitForTimeout(400)
    const listOpens = await opensSeen(app)
    const listCard = !!(await page.$('.campus-card'))
    const afterRow = await campusState(app)
    console.log(`[e2e] list row over the chat: chats opened ${JSON.stringify(listOpens)}, card ${listCard}, Crew HQ shown ${afterRow.shown}`)
    if (listOpens.join() !== 'agent-2' || listCard || afterRow.shown) failed = true
    await showCampus(app)
    await openList()
    const marked = await page.getAttribute('.campus-row[data-agent="agent-2"]', 'aria-current')
    console.log(`[e2e] back in Crew HQ: agent-2 still marked in the list ${marked}, card ${!!(await page.$('.campus-card'))}`)
    if (marked !== 'true' || (await page.$('.campus-card'))) failed = true
    await page.screenshot({ path: join(outDir, 'picked.png') })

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
            console.log('[e2e] Crew HQ still shows after Go to the main app')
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
    await finish(async () => {
        await openList()
        await page.click('button[aria-label="Actions for Sales"]')
        await page.waitForSelector('#campus-building-name')
        await page.click('.campus-card button:has-text("Delete")')
    }, 'explains what happens', 'finish-box.png')
    await finish(async () => {
        await openList()
        await page.click('.campus-list-top button')
    }, 'at the top of the')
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
    }, 'right-click Sales in the', 'finish-480.png')
    await resize(app, 1280)

    fakeHub.current = LOADS.B
    await page.close()
    const reopened = await openCampus(app, errors)
    await reopened.waitForSelector('.hq-plane .hq-character', { timeout: 20000 })
    await expectRows(app, reopened, LOADS.B.agents.length)
    await reopened.waitForTimeout(3000)
    await captures(app, reopened, 'load-b')

    // Every status shows in its pose, on the character it belongs to.
    const snapshot = await reopened.evaluate(() => window.crewBlocks.snapshot())
    const statuses = ['working', 'waiting', 'error', 'idle', 'offline']
    await pushStatuses(app, snapshot, (_, k) => statuses[k % 5])
    await reopened.waitForTimeout(800)
    const shown = await reopened.$$eval('.hq-character', (items) => items.slice(0, 10).map((item) => item.getAttribute('data-status')))
    const expected = await reopened.evaluate((ids) => ids, snapshot.agents.map((agent) => agent.id))
    const wrong = await reopened.$$eval('.hq-character', (items, [ids, order]) => items.filter((item) => item.getAttribute('data-status') !== order[ids.indexOf(item.getAttribute('data-agent')) % 5] && ids.includes(item.getAttribute('data-agent'))).length, [expected, statuses])
    console.log(`[e2e] statuses after a push: ${JSON.stringify(shown)}, ${wrong} wrong`)
    if (wrong !== 0) failed = true
    await pushStatuses(app, snapshot, (agent) => agent.status)

    // Day and night, at 1280 and 800 px, with 30 and 200 Crew Members.
    for (const [name, load] of [['crew30', LOADS.crew30], ['crew200', LOADS.crew200]]) {
        fakeHub.current = load
        await dayAndNight(app, reopened, name, load.agents.length - 2)
    }
    if (!(await costChecks(app, reopened, LOADS.crew200))) failed = true
    fakeHub.current = LOADS.B

    // [CREW-CUBED] Without Rerun's Chief of Staff, Chief sits alone in Chief's Office, listed once, and the
    // rest of the Crew HQ Box in the Executive Suite under him.
    fakeHub.current = LOADS.ORGANIZATION
    await reopened.close()
    await resize(app, 640)
    const organization = await openCampus(app, errors)
    await organization.waitForSelector('.hq-plane', { timeout: 20000 })
    await organization.waitForFunction(() => document.querySelectorAll('.campus-list-scroll section:not([aria-labelledby="campus-needs-you"]) .campus-row').length === 2, null, { timeout: 20000 })
    const rows = await organization.$$eval('.campus-list-scroll section:not([aria-labelledby="campus-needs-you"]) .campus-row-name', (items) => items.map((item) => item.textContent ?? ''))
    const chiefRows = rows.filter((name) => name.trim() === 'Chief')
    const list = await organization.textContent('.campus-list-scroll')
    console.log(`[e2e] organization workspace rows: ${JSON.stringify(rows)}`)
    const signs = await organization.$$eval('.campus-list-scroll h2, .campus-list-scroll h3', (items) => items.map((item) => item.textContent ?? ''))
    console.log(`[e2e] organization workspace buildings: ${JSON.stringify(signs)}`)
    if (chiefRows.length !== 1 || (list ?? '').includes('Chief of Staff') || JSON.stringify(signs.map((sign) => sign.trim())) !== JSON.stringify(['Chief’s Office', 'Executive Suite'])) failed = true
    if (JSON.stringify(rows.map((name) => name.trim())) !== JSON.stringify(['Chief', 'Test Assistant'])) failed = true
    await organization.waitForTimeout(2000)
    await captures(app, organization, 'organization')
} finally {
    await app.close()
}

fakeHub.close()

const real = errors
console.log(real.length ? `[e2e] console errors:\n${real.join('\n')}` : '[e2e] no console errors')
console.log(`[e2e] captures in ${outDir}`)
if (failed || real.length) process.exitCode = 1
