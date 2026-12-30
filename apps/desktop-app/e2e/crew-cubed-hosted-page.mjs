// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What the desktop app adds to the hosted app's pages (src/main/crew-cubed/hosted-page.ts): the cube
// agents around the sign-in form, on sign-in pages only and only when the window is wide enough, and
// the hosted desktop texts that name Rerun renamed Crew Cubed (src/main/crew-cubed/rerun-text.ts).
// Runs against a local page by default; HUB=https://app.crewcubed.com runs it against the live sign-in
// page (signed out, nothing is typed).
//
//   pnpm --filter rerun-desktop build   (RERUN_DESKTOP_CHANNEL=dev)
//   node apps/desktop-app/e2e/crew-cubed-hosted-page.mjs [outDir]
//   HUB=https://app.crewcubed.com node apps/desktop-app/e2e/crew-cubed-hosted-page.mjs [outDir]
//
// The daily canary runs both (.github/workflows/crew-cubed-campus-canary.yml, job hosted-pages).

import { createServer } from 'node:http'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { temporaryFolder } from './crew-cubed-temp-folder.mjs'

const DESKTOP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-cubed-hosted-page')
mkdirSync(outDir, { recursive: true })

const PAGE = (body) => `<!doctype html><html><head><title>hub</title></head><body style="margin:0;font-family:sans-serif;background:#f7f6f3">${body}
<script>window.go = (path) => { history.pushState({}, '', path); document.body.dataset.path = path }</script></body></html>`
const SIGN_IN = PAGE('<main style="display:grid;place-items:center;height:100vh"><form><h1>Sign in to Crew Cubed</h1><input placeholder="you@company.com"></form></main>')

let hub = process.env.HUB
let server
if (!hub) {
    server = createServer((request, response) => {
        if (request.url === '/api/desktop/config') return void response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ app: 'rerun', apiVersion: 1, minShellVersion: '0.0.0' }))
        response.writeHead(200, { 'content-type': 'text/html' }).end(SIGN_IN)
    })
    await new Promise((done) => server.listen(0, '127.0.0.1', done))
    hub = `http://127.0.0.1:${server.address().port}`
}

const failures = []
const check = (ok, what) => { console.log(`[e2e] ${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what) }
const cubes = (page) => page.evaluate(() => document.querySelectorAll('#crew-cubed-sign-in-board img').length)

const userData = temporaryFolder('crew-cubed-hosted-e2e-')
const app = await electron.launch({ executablePath: require('electron'), args: [...(process.env.CI ? ['--no-sandbox'] : []), DESKTOP_DIR], env: { ...process.env, RERUN_DESKTOP_URL: hub, RERUN_DESKTOP_USER_DATA: userData } })
try {
    const page = await app.firstWindow()
    await page.waitForURL((url) => url.toString().startsWith(hub), { timeout: 30000 })
    const window = await app.browserWindow(page)
    await window.evaluate((w) => w.setSize(1440, 900))
    await page.goto(`${hub}/auth`)
    await page.waitForSelector('#crew-cubed-sign-in-board img', { timeout: 30000 }).catch(() => undefined)
    check(await cubes(page) === 6, 'six cube agents on the sign-in page')
    const blocking = await page.evaluate(() => getComputedStyle(document.getElementById('crew-cubed-sign-in-board')).pointerEvents)
    check(blocking === 'none', 'the cubes never take a click')
    const overForm = await page.evaluate(() => {
        const form = document.querySelector('input')?.getBoundingClientRect()
        if (!form) return false
        return [...document.querySelectorAll('#crew-cubed-sign-in-board img')].some((img) => {
            const r = img.getBoundingClientRect()
            return r.right > form.left && r.left < form.right && r.bottom > form.top && r.top < form.bottom
        })
    })
    check(!overForm, 'no cube covers the email field')
    await page.screenshot({ path: join(outDir, 'sign-in-1440.png') })

    const layer = await page.evaluate(() => Number(getComputedStyle(document.getElementById('crew-cubed-sign-in-board')).zIndex))
    check(layer > 10 && layer < 50, `the cubes stay over the page and under its menus (${layer})`)
    const corner = page.locator('button[aria-haspopup="menu"]').first()
    if (await corner.count()) {
        await corner.click()
        await page.waitForSelector('[role="menu"]')
        await page.waitForTimeout(600)
        await page.screenshot({ path: join(outDir, 'sign-in-menu.png') })
        await page.keyboard.press('Escape')
    }

    await window.evaluate((w) => w.setSize(900, 800))
    await page.waitForTimeout(800)
    check(await cubes(page) === 0, 'no cubes in a narrow window')
    await page.screenshot({ path: join(outDir, 'sign-in-900.png') })

    await window.evaluate((w) => w.setSize(1440, 900))
    if (!process.env.HUB) {
        await page.evaluate(() => window.go('/settings'))
        await page.waitForTimeout(800)
        check(await cubes(page) === 0, 'no cubes once the page leaves sign-in')

        // Preferences texts that name Rerun arrive with the page's own rendering; a person's text stays.
        await page.evaluate(() => {
            for (const text of ['Rerun starts with your Mac, in the menu bar.', 'Rerun 0.11.0', 'Rerun the last job']) {
                const line = document.createElement('p')
                line.textContent = text
                document.body.appendChild(line)
            }
        })
        await page.waitForTimeout(300)
        const lines = await page.evaluate(() => [...document.querySelectorAll('body > p')].map((p) => p.textContent))
        check(lines[0] === 'Crew Cubed starts with your Mac, in the menu bar.' && lines[1] === 'Crew Cubed 0.11.0', `settings texts renamed (${lines.slice(0, 2).join(' | ')})`)
        check(lines[2] === 'Rerun the last job', 'other text left alone')
    }
    // Cube portraits (docs/crew-cubed/cube-portraits.md): discs shaped like Rerun's initials, each under
    // the props React would hold above it.
    const { cubesForNames, cubesForTemplate, CUBE_WORDS_BY_INDEX } = await import(pathToFileURL(require.resolve('@rerun/contracts')).href)
    const nameCube = (name) => cubesForNames([name], CUBE_WORDS_BY_INDEX)[name]
    const portraits = await page.evaluate(async () => {
        const fiberKey = '__reactFiber$e2e'
        const disc = (chain, parent = document.body) => {
            const ring = document.createElement('span')
            ring.className = 'relative rounded-full'
            const face = document.createElement('span')
            face.className = 'absolute inset-0 bg-brand font-semibold'
            face.textContent = '?'
            let fiber = null
            for (const props of [...chain].reverse()) fiber = { memoizedProps: props, return: fiber }
            face[fiberKey] = { memoizedProps: { className: face.className }, return: fiber }
            ring.appendChild(face)
            parent.appendChild(ring)
            return face
        }
        const template = { id: 't1', title: 'Sales', agents: [{ name: 'Lead Scout' }, { name: 'Closer' }], connectors: [] }
        window.__crewCubedCoworkerCubes({ w1: 7 })
        const dialog = document.createElement('div')
        dialog.setAttribute('role', 'dialog')
        const field = document.createElement('input')
        dialog.appendChild(field)
        document.body.appendChild(dialog)
        const faces = {
            chief: disc([{ name: 'CS' }, { identity: { name: 'Chief of Staff', imageUrl: null }, size: 44 }]),
            useCase: disc([{ name: 'Closer' }, { agentId: 'closer', name: 'Closer', size: 22 }, { useCase: { template, agent: { name: 'Closer' } } }]),
            suggestion: disc([{ name: '' }, { agentId: 's1', size: 64 }, { suggestion: { id: 's1', name: 'Inbox Helper', kickoff: 'Go' } }]),
            coworker: disc([{ name: 'Ann' }, { agentId: 'w1', name: 'Ann', size: 40 }]),
            preview: disc([{ name: '' }, { agentId: 'p1', look: { eyes: 'round' }, size: 120 }], dialog),
            templateBuddy: disc([{ name: 'Lead Scout' }, { agentId: 'x', name: 'Lead Scout', size: 30 }, { template }]),
            named: disc([{ name: 'Bookkeeper' }, { agentId: 'y', name: 'Bookkeeper', size: 30 }]),
            editor: disc([{ name: 'Ann' }]),
        }
        const pictured = disc([{ name: 'Pic' }, { agentId: 'z', name: 'Pic', size: 30 }])
        pictured.appendChild(Object.assign(document.createElement('img'), { src: 'data:image/png;base64,' }))
        const banner = document.createElement('div')
        banner.className = 'relative aspect-video'
        banner.style.width = '480px'
        banner[fiberKey] = { memoizedProps: { className: banner.className }, return: { memoizedProps: { template, showStatus: false }, return: null } }
        document.body.appendChild(banner)
        await new Promise((done) => setTimeout(done, 400))
        const read = () => Object.fromEntries(Object.entries(faces).map(([key, face]) => [key, face.querySelector('img[data-crew-cubed-cube]')?.dataset.crewCubedCube ?? null]))
        const before = read()
        field.value = 'Lead Scout'
        field.dispatchEvent(new Event('input', { bubbles: true }))
        await new Promise((done) => setTimeout(done, 400))
        return { before, typed: read().preview, dialogNames: window.__crewCubedDialogNames(), pictured: pictured.querySelectorAll('img').length, banner: Boolean(banner.querySelector(':scope > [data-crew-cubed-badge]')) }
    })
    const card = cubesForTemplate(['Lead Scout', 'Closer'])
    check(portraits.before.chief === 'chief', `Chief of Staff wears the Chief cube (${portraits.before.chief})`)
    check(portraits.before.useCase === String(card['Closer']), 'a use case shows its template card\'s cube')
    check(portraits.before.suggestion === String(nameCube('Inbox Helper')), 'a picked-for-you idea shows the cube of its name')
    check(portraits.before.coworker === '7', 'a workspace coworker shows the cube the dock shows')
    check(portraits.before.preview !== null && portraits.typed === String(nameCube('Lead Scout')), `the New coworker cube follows the typed name (${portraits.before.preview} -> ${portraits.typed})`)
    check(portraits.dialogNames.includes('Lead Scout'), 'the typed name is kept for the writer')
    check(portraits.before.templateBuddy === String(card['Lead Scout']), 'a template coworker shows its card\'s cube')
    check(portraits.before.named === String(nameCube('Bookkeeper')), 'any other coworker shows the cube of its name')
    check(portraits.before.editor === null, 'a portrait drawn without a buddy keeps its initials')
    check(portraits.pictured === 1, 'a coworker with a picture is left alone')
    check(portraits.banner, 'the use case banner gets the Crew badge')
    await page.screenshot({ path: join(outDir, 'portraits.png') })

    // The by-Box list of the page's narrow layout: Crew HQ is drawn first, whatever its place.
    const order = await page.evaluate(async () => {
        const list = document.createElement('div')
        list.innerHTML = '<div>By Box</div>' + ['Website', 'Sales', 'Crew HQ'].map((name) => `<section><button type="button" aria-expanded="true">${name}</button><ul><li>${name} coworker</li></ul></section>`).join('')
        document.body.appendChild(list)
        await new Promise((done) => setTimeout(done, 300))
        return [...list.children].sort((a, b) => Number(getComputedStyle(a).order) - Number(getComputedStyle(b).order) || a.offsetTop - b.offsetTop).map((child) => child.textContent.split(' ')[0]).join(',') + '|' + [...list.children].sort((a, b) => a.offsetTop - b.offsetTop).map((child) => child.querySelector('button')?.textContent ?? 'head').join(',')
    })
    check(order.endsWith('|head,Crew HQ,Website,Sales'), `Crew HQ is drawn first in the by-Box list (${order})`)
    // A menu beside its trigger, as the hub leaves it once it has settled: its sub-menu can be reached.
    const sideMenu = await page.evaluate(async () => {
        const place = document.createElement('div')
        place.style.cssText = 'position:fixed;left:200px;top:100px;z-index:2147483001'
        place.innerHTML = '<div role="menu" style="position: relative; overflow: hidden; opacity: 1; transform: translateX(-6px);"><div style="width:120px;height:80px">Move to Dept.</div><div style="position:fixed;left:330px;top:120px"><button type="button" style="width:80px;height:30px">Sales</button></div></div>'
        const menu = place.firstElementChild
        document.body.append(place)
        await new Promise((done) => setTimeout(done, 100))
        const button = place.querySelector('button')
        const box = button.getBoundingClientRect()
        const said = { left: menu.getBoundingClientRect().left, reached: button.contains(document.elementFromPoint(box.x + 40, box.y + 15)) }
        place.remove()
        return said
    })
    check(sideMenu.reached && sideMenu.left === 194, `a menu beside its trigger does not cut off its sub-menu (${JSON.stringify(sideMenu)})`)
    // The library's menu, with the highlight the page puts before its first tab, in a Work and in a Personal workspace.
    const library = await page.evaluate(async () => {
        document.documentElement.lang = 'en'
        const dialog = document.createElement('div')
        dialog.setAttribute('role', 'dialog')
        dialog.innerHTML = '<h2>Crew Library</h2><input type="search"><nav><span class="contents"></span><button type="button" aria-current="page"><svg></svg><span>Discover</span></button><div><button type="button"><span>Coworkers</span></button></div></nav>'
        const added = document.createElement('p')
        added.textContent = 'New Box'
        const written = document.createElement('p')
        written.textContent = 'Ask the Sales Dept. first'
        document.body.append(dialog, added, written)
        const read = async (lead) => {
            window.__crewCubedLeadKind = lead
            window.__crewCubedPinChief(null, null)
            dialog.append(document.createElement('i'))
            await new Promise((done) => setTimeout(done, 300))
            return [[...dialog.querySelectorAll('nav button')].map((button) => button.textContent).join(','), added.textContent, written.textContent].join('|')
        }
        const said = [await read('chief'), await read('butler'), await read('chief')]
        dialog.remove()
        return said
    })
    check(library[0] === 'Discover,Core Crews,Specialists|New Dept.|Ask the Sales Dept. first', `a Work library has its Core Crews tab (${library[0]})`)
    check(library[1] === 'Discover,Home Crews,Specialists|New Wing|Ask the Sales Dept. first', `a Personal one says Home Crews and Wing, and leaves what people wrote (${library[1]})`)
    check(library[2] === library[0], 'and back again in a Work workspace')
    // Chief pinned first on the page's Home: the page's own pins are put right and the page loaded again.
    await page.evaluate(() => localStorage.setItem('rerun:simple-pins:7', JSON.stringify(['a2', 'c1'])))
    const reloaded = page.waitForEvent('load', { timeout: 10000 }).then(() => true, () => false)
    await page.evaluate(() => window.__crewCubedPinChief('7', 'c1'))
    const pins = await reloaded.then(async (didReload) => [didReload, await page.evaluate(() => localStorage.getItem('rerun:simple-pins:7'))])
    check(pins[0] && pins[1] === JSON.stringify(['c1', 'a2']), `Chief put first in the page's pins, page loaded again (${pins.join(' ')})`)
    await page.waitForFunction(() => typeof window.__crewCubedPinChief === 'function', null, { timeout: 10000 })
    const again = page.waitForEvent('load', { timeout: 3000 }).then(() => true, () => false)
    await page.evaluate(() => window.__crewCubedPinChief('7', 'c1'))
    check(!(await again), 'no second load once Chief is first')
} finally {
    await app.close()
    server?.close()
}
console.log(failures.length === 0 ? `[e2e] all checks passed (${hub})` : `[e2e] ${failures.length} check(s) failed`)
process.exit(failures.length === 0 ? 0 : 1)
