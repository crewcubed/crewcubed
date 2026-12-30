// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The shell's own Quick Ask, notch island and coworker dock against a fake hub: its page publishes a
// crew for the dock the way the web app does, and it answers the three routes the pages use. Checks:
// each window loads the shell's page (no hub page, no 404), the bridge is there, Quick Ask reaches
// the coworker named Chief and the main window opens the conversation, the island answers an approval
// with the tool call it read. Captures each window.
//
//   pnpm --filter rerun-desktop build
//   node apps/desktop-app/e2e/crew-cubed-local-shell.mjs [outDir]

import { createServer } from 'node:http'
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { temporaryFolder } from './crew-cubed-temp-folder.mjs'

const DESKTOP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-cubed-local-shell')
mkdirSync(outDir, { recursive: true })

const SESSION = '3f2b8a1e-6c4d-4f1a-9b7e-2d5c8e9f0a1b'
const NEW_SESSION = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a'
const now = new Date().toISOString()
const COWORKERS = [
    { id: 'chief-1', name: 'Chief', mood: 'working', pending: 0, look: { eyes: 'round', mouth: 'smile', color: '#3b82f6', image: { id: 'img-chief', url: '/coworker-images/chief.png' } }, activity: { line: 'Planning the week', since: now } },
    { id: 'ava-1', name: 'Ava', mood: 'waiting', pending: 1, activity: { line: 'Wants to send the invoice', since: now } },
    // Max wears the cube picked for him on the phone: Atlas, number 18 (eyes 'round', mouth 'smile').
    { id: 'max-1', name: 'Max', mood: 'idle', pending: 0, look: { eyes: 'round', mouth: 'smile', color: '#0f52ff', material: 'knit' } },
    { id: 'iris-1', name: 'Iris', mood: 'error', pending: 0, activity: { line: 'Could not reach the CRM', since: now } },
]
const SCOUT = { id: 'scout-1', name: 'Lead Scout', mood: 'idle', pending: 0 }
const DONE_NOTE = { id: 'n-done', agentId: 'max-1', status: 'done', title: 'Weekly report is ready', text: null, updatedAt: now, sessionId: null, engineSessionId: null }
const REQUEST_NOTE = { id: 'n-ask', agentId: 'ava-1', status: 'awaiting_approval', title: 'Send the invoice', text: 'Send invoice #1042 to Acme?', updatedAt: new Date(Date.now() + 1000).toISOString(), sessionId: SESSION, engineSessionId: 'e1' }

const received = []
const CHIEF_PICTURE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAeklEQVR4nO3PUQkAIBTAwJfIQKYzqiH8OITBAtxmnf11wwUNaEEDWtCAFjSgBQ1oQQNa0IAWNKAFDWhBA1rQgBY0oAUNaEEDWtCAFjSgBQ1oQQNa0IAWNKAFDWhBA1rQgBY0oAUNaEEDWtCAFjSgBQ1oQQNa0IAWPHYBmEmBD/LAop8AAAAASUVORK5CYII=', 'base64')
// Two cards of the template library, as Rerun draws them: the frame, the footer logos, and the
// template reached through React's fiber (read by template-cards-script.ts).
const TEMPLATES = [
    { id: 't-scout', title: 'Lead finder', tagline: 'Finds leads and books the first call', agents: [{ name: 'Lead Scout' }], connectors: [{ name: 'Gmail' }, { name: 'HubSpot' }] },
    { id: 't-sales', title: 'Sales Team', tagline: '', agents: [{ name: 'Lead Scout' }, { name: 'Closer' }, { name: 'Appointment Setter' }], connectors: [{ name: 'HubSpot' }] },
    // A Core Crew: its workers wear their own pictures from the library.
    { id: 't-core', title: 'Core Crew · Accountants', tagline: '', agents: [['Leo', 'leo', ['xero', 'gmail']], ['Paula', 'stella', ['gmail', 'google-sheets']], ['Penny', 'penny', ['stripe', 'xero', 'gmail', 'slack']], ['Max', 'tempo', []]].map(([name, cube, connectorSlugs]) => ({ name, connectorSlugs, look: { eyes: 'round', mouth: 'smile', color: '#3b82f6', image: { id: `img-${name}`, url: `/coworker-images/cube-${cube}.png` } } })), connectors: [['xero', 'Xero'], ['gmail', 'Gmail'], ['google-sheets', 'Google Sheets'], ['stripe', 'Stripe'], ['slack', 'Slack']].map(([slug, name]) => ({ slug, name, icon: null })) },
]
const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body><h1>Fake hub</h1>
<div id="boxes"><button id="bx-button">Move to Box</button><p id="bx-chat">My Box is the best one</p><table><tr><th id="bx-th">Boxes</th></tr></table><p id="bx-one">Box</p><p id="bx-machine">The Box did not answer. Try again in a moment.</p><button id="bx-later" aria-label="Rename">…</button></div>
${TEMPLATES.map((template) => `<div class="group" style="width:480px;margin:12px"><div id="${template.id}" class="relative aspect-[1200/630] w-full" style="position:relative;overflow:hidden;background:#111;aspect-ratio:1200/630"></div><span aria-label="Works with">${template.connectors.map((connector) => `<img title="${connector.name}" src="/coworker-images/chief.png">`).join('')}</span></div>`).join('')}
<script>
for (const template of ${JSON.stringify(TEMPLATES)}) document.getElementById(template.id).__reactFiber$e2e = { memoizedProps: {}, return: { memoizedProps: { template } } }
window.crew = ${JSON.stringify(COWORKERS)}
// The app reloads the page when the workspace changes: the one switched to outlives it.
Object.assign(window, JSON.parse(sessionStorage.getItem('e2e-switched') ?? '{}'))
// The page's narrow Home: pinned faces drawn by a fake PinnedDisc, the pins state owned by a fake
// SimplePhoneHome whose hook list also holds another string list (collapsed Boxes).
if (!localStorage.getItem('rerun:simple-pins:42')) localStorage.setItem('rerun:simple-pins:42', JSON.stringify(['chief-1', 'ava-1', 'max-1']))
window.faceOpened = []
setTimeout(() => document.getElementById('bx-later').setAttribute('aria-label', 'New Box'), 1500)
const pinsHook = { memoizedState: JSON.parse(localStorage.getItem('rerun:simple-pins:42')), queue: { dispatch: (next) => { if (window.staleDispatch) return; pinsHook.memoizedState = next; renderPins() } }, next: null }
const owner = { memoizedProps: { workspaceId: 42 }, memoizedState: { memoizedState: ['box-a'], queue: { dispatch: () => {} }, next: pinsHook }, return: null }
const grid = document.createElement('ul')
grid.id = 'pinned'
document.body.prepend(grid)
function renderPins() {
    grid.replaceChildren(...pinsHook.memoizedState.map((id) => {
        const agent = ${JSON.stringify(COWORKERS)}.find((coworker) => coworker.id === id)
        const li = document.createElement('li')
        const button = document.createElement('button')
        button.type = 'button'
        button.dataset.face = id
        button.textContent = agent.name
        button.onclick = () => window.faceOpened.push(id)
        button.__reactFiber$e2e = { memoizedProps: { agent, unseen: false, onOpen: () => {} }, return: { memoizedProps: { children: [] }, return: owner } }
        li.appendChild(button)
        return li
    }))
}
renderPins()
window.addScout = () => { window.crew = [...window.crew, ${JSON.stringify(SCOUT)}]; window.published(window.notes ?? []) }
window.published = (notes) => window.rerunShell.coworkerDock.publish({ coworkers: window.crew, createBlockedReason: null, workspaceKey: window.workspaceShown ?? '42', notes })
window.opened = []
window.rerunShell?.coworkerDock.onOpenChat?.((agentId, sessionId) => window.opened.push({ agentId, sessionId }))
window.published(window.notes ?? [${JSON.stringify(DONE_NOTE)}])
setInterval(() => window.published(window.notes ?? [${JSON.stringify(DONE_NOTE)}]), 3000)
</script></body></html>`

const server = createServer((request, response) => {
    let body = ''
    request.on('data', (chunk) => (body += chunk))
    request.on('end', () => {
        const url = new URL(request.url, 'http://x')
        if (url.pathname !== '/api/desktop/config' && (request.method !== 'GET' || url.pathname.startsWith('/api/'))) received.push({ method: request.method, path: url.pathname, workspace: request.headers['x-workspace-id'] ?? null, body })
        if (url.pathname === '/api/desktop/config') {
            response.writeHead(200, { 'content-type': 'application/json' })
            return response.end(JSON.stringify({ app: 'rerun', apiVersion: 1, minShellVersion: '0.0.0' }))
        }
        if (url.pathname.startsWith('/coworker-images/cube-')) {
            const picture = readFileSync(join(DESKTOP_DIR, 'resources', 'crew-cubed', 'cubes', `${url.pathname.slice('/coworker-images/cube-'.length)}`))
            response.writeHead(200, { 'content-type': 'image/png', 'content-length': picture.length })
            return response.end(picture)
        }
        if (url.pathname === '/coworker-images/chief.png') {
            response.writeHead(200, { 'content-type': 'image/png', 'content-length': CHIEF_PICTURE.length })
            return response.end(CHIEF_PICTURE)
        }
        if (url.pathname === '/api/chat' && request.method === 'POST') {
            response.writeHead(200, { 'content-type': 'text/event-stream', 'x-session-id': NEW_SESSION })
            return response.end('data: {}\n\n')
        }
        if (url.pathname === `/api/v1/conversations/${SESSION}/messages`) {
            response.writeHead(200, { 'content-type': 'application/json' })
            return response.end(JSON.stringify([{ id: 'm1', role: 'assistant', parts: [{ type: 'tool-request_approval', toolCallId: 'call-42', state: 'input-available', input: { approvals: [{ action: 'Send invoice #1042 to Acme ($1,200)' }] } }] }]))
        }
        if (url.pathname === `/api/v1/conversations/${SESSION}/reply`) {
            response.writeHead(200, { 'content-type': 'application/json' })
            return response.end('{"runId":"r1"}')
        }
        // A coworker installed from the Lead finder template once the app is up (window.addScout).
        if (url.pathname === '/api/v1/workspaces') {
            response.writeHead(200, { 'content-type': 'application/json' })
            return response.end(JSON.stringify([{ id: 42, name: 'Fake' }]))
        }
        if (url.pathname === '/api/v1/agents') {
            response.writeHead(200, { 'content-type': 'application/json' })
            return response.end(JSON.stringify([...COWORKERS, SCOUT].map(({ id, name, look }) => ({ id, name, spaceId: 'b1', status: 'idle', disabledAt: null, look: look ?? null, templateId: id === SCOUT.id ? 't-scout' : null }))))
        }
        if (url.pathname === `/api/v1/agents/${SCOUT.id}/look`) {
            response.writeHead(200, { 'content-type': 'application/json' })
            return response.end('{"look":null}')
        }
        if (url.pathname === `/api/v1/agents/${SCOUT.id}` && request.method === 'PATCH') {
            response.writeHead(204)
            return response.end()
        }
        if (url.pathname.startsWith('/api/')) {
            response.writeHead(404)
            return response.end()
        }
        response.writeHead(200, { 'content-type': 'text/html' })
        response.end(page)
    })
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const base = `http://127.0.0.1:${server.address().port}`

let failed = false
function check(condition, message) {
    console.log(`[e2e] ${condition ? 'ok' : 'FAILED'}: ${message}`)
    if (!condition) failed = true
}

async function waitFor(read, predicate, timeoutMs = 20_000) {
    const deadline = Date.now() + timeoutMs
    let value
    while (Date.now() < deadline) {
        value = await read()
        if (predicate(value)) return value
        await new Promise((done) => setTimeout(done, 250))
    }
    return value
}

const windowUrls = (app) => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((window) => ({ url: window.webContents.getURL(), visible: window.isVisible() })))
const pageOf = (app, path) => waitFor(() => app.windows().find((candidate) => candidate.url() === `rerun-shell://app${path}`), Boolean)

const userData = temporaryFolder('crew-shell-e2e-')
const app = await electron.launch({ executablePath: require('electron'), args: [DESKTOP_DIR], env: { ...process.env, RERUN_DESKTOP_URL: base, RERUN_DESKTOP_USER_DATA: userData, CREW_CUBED_LOCAL_SHELL: '1', CREW_CUBED_TEMPLATE_SETTLE_MS: '1500' } })
const errors = []
app.on('window', (window) => window.on('console', (message) => message.type() === 'error' && errors.push(`${window.url()}: ${message.text()}`)))

try {
    const hub = await waitFor(() => app.windows().find((candidate) => candidate.url().startsWith(base)), Boolean, 60_000)
    await hub.waitForSelector('h1')

    // The template cards: the Crew badge over each, the cube its coworkers' names call for.
    const cubeSrc = (name) => `data:image/png;base64,${readFileSync(join(DESKTOP_DIR, 'resources', 'crew-cubed', 'cubes', `${name}.png`)).toString('base64')}`
    const scoutCubes = await waitFor(() => hub.evaluate(() => [...document.querySelectorAll('#t-scout [data-crew-cubed-badge] img[data-crew-cubed-cube]')].map((img) => img.src)), (list) => list.length > 0)
    check(scoutCubes.length === 1 && scoutCubes[0] === cubeSrc('dash'), 'a lead scout’s card shows Dash, who holds the magnifier')
    const salesCubes = await hub.evaluate(() => [...document.querySelectorAll('#t-sales [data-crew-cubed-badge] img[data-crew-cubed-cube]')].map((img) => img.src))
    check(salesCubes.length === 3 && new Set(salesCubes).size === 3 && salesCubes.includes(cubeSrc('goldie')), 'a three-coworker card shows three different cubes')
    const coreCubes = await hub.evaluate(() => [...document.querySelectorAll('#t-core [data-crew-cubed-badge] img[data-crew-cubed-cube]')].map((img) => img.getAttribute('src')))
    check(coreCubes.length === 4 && coreCubes.join() === ['leo', 'stella', 'penny', 'tempo'].map((cube) => `/coworker-images/cube-${cube}.png`).join(), `a Core Crew card shows its four workers in their own pictures (${coreCubes.length})`)
    const coreTools = await hub.evaluate(() => Object.fromEntries([...document.querySelectorAll('#t-core [data-crew-cubed-tools]')].map((row) => [row.dataset.crewCubedTools, [...row.children].map((chip) => chip.title || chip.textContent)])))
    check(JSON.stringify(coreTools) === JSON.stringify({ Leo: ['Xero', 'Gmail'], Paula: ['Gmail', 'Google Sheets'], Penny: ['Stripe', 'Xero', 'Gmail', '+1'], Max: [] }), `each Core Crew worker shows its own tools (${JSON.stringify(coreTools)})`)
    const scoutText = await hub.evaluate(() => document.querySelector('#t-scout [data-crew-cubed-badge]').textContent)
    check(/Lead Scout/.test(scoutText) && /Gmail and HubSpot/.test(scoutText) && !/Works with/.test(scoutText), `the card says the tools its own way (${scoutText.slice(-60)})`)
    await hub.locator('#t-scout').screenshot({ path: join(outDir, 'template-card.png') })
    await hub.locator('#t-sales').screenshot({ path: join(outDir, 'template-card-team.png') })
    await hub.locator('#t-core').screenshot({ path: join(outDir, 'template-card-core-crew.png') })

    // Box becomes Dept. in English: known texts and attributes only, never what someone wrote.
    const boxes = await waitFor(() => hub.evaluate(() => Object.fromEntries(['bx-button', 'bx-chat', 'bx-th', 'bx-one', 'bx-machine'].map((id) => [id, document.getElementById(id).textContent]).concat([['bx-later', document.getElementById('bx-later').getAttribute('aria-label')]]))), (found) => found['bx-later'] === 'New Dept.', 10_000).catch(() => null)
    const seen = boxes ?? (await hub.evaluate(() => document.getElementById('boxes').outerHTML))
    check(boxes?.['bx-button'] === 'Move to Dept.' && boxes['bx-th'] === 'Depts.', `a known English text and a one-word header say Dept. (${JSON.stringify(seen)})`)
    check(boxes?.['bx-later'] === 'New Dept.', 'an aria-label the page sets later says Dept.')
    check(boxes?.['bx-chat'] === 'My Box is the best one' && boxes['bx-one'] === 'Box', 'what someone wrote, and a lone word outside a label, keep Box')
    check(boxes?.['bx-machine'] === 'The Box did not answer. Try again in a moment.', 'a Box that is the machine stays a Box')
    // Another language, picked without a reload: the page's lang changes in place.
    const inLanguage = async (lang, text) => {
        await hub.evaluate(([lang, text]) => {
            document.documentElement.lang = lang
            const button = document.createElement('button')
            button.className = 'bx-lang'
            button.textContent = text
            document.getElementById('boxes').append(button)
        }, [lang, text])
        return waitFor(() => hub.evaluate(() => [...document.querySelectorAll('.bx-lang')].at(-1).textContent), (found) => found !== text, 5_000).catch(() => text)
    }
    const french = await inLanguage('fr', 'Nouvelle Box')
    const arabic = await inLanguage('ar', 'نقل إلى Box')
    const chinese = await inLanguage('zh-TW', 'Box 1')
    await hub.evaluate(() => {
        document.documentElement.lang = 'en'
        const early = document.createElement('button')
        early.id = 'bx-early'
        early.textContent = 'Neue Box'
        document.getElementById('boxes').append(early)
    })
    await hub.waitForTimeout(300)
    await hub.evaluate(() => (document.documentElement.lang = 'de'))
    const early = await waitFor(() => hub.evaluate(() => document.getElementById('bx-early').textContent), (found) => found !== 'Neue Box', 5_000).catch(() => 'Neue Box')
    await hub.evaluate(() => (document.documentElement.lang = 'en'))
    check(early === 'Neues Gebäude', `a text shown before the page switched to German is renamed when it does (${early})`)
    check(french === 'Nouveau Bâtiment', `a French page says Bâtiment (${french})`)
    check(arabic === 'نقل إلى مبنى', `the same page switched to Arabic without a reload says مبنى (${arabic})`)
    check(chinese === 'Box 1', 'a text no language knows stays as it is')

    // The pinned-face menu: Open everywhere, Unpin except on Chief, and only once Chief is known.
    const menuItems = () => hub.evaluate(() => [...document.querySelectorAll('#crew-cubed-face-menu [role="menuitem"]')].map((item) => item.textContent))
    await hub.evaluate(() => window.scrollTo(0, 0))
    await hub.waitForTimeout(300)
    await hub.evaluate(() => { window.tellChief = window.__crewCubedPinChief; window.tellChief('', ''); window.__crewCubedPinChief = () => {} })
    await hub.click('[data-face="ava-1"]', { button: 'right' })
    const beforeChief = await menuItems()
    check(JSON.stringify(beforeChief) === '["Open"]', `before Chief is known, a pinned face offers Open only (${JSON.stringify(beforeChief)})`)
    await hub.keyboard.press('Escape')
    check((await menuItems()).length === 0, 'Escape closes the face menu')
    await hub.evaluate(() => { window.__crewCubedPinChief = window.tellChief })
    await waitFor(() => hub.evaluate(() => { document.querySelector('[data-face="ava-1"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 30, clientY: 30 })); return [...document.querySelectorAll('#crew-cubed-face-menu [role="menuitem"]')].map((item) => item.textContent) }), (items) => items.length === 2, 10_000)
    await hub.keyboard.press('Escape')
    await hub.click('[data-face="chief-1"]', { button: 'right' })
    check(JSON.stringify(await menuItems()) === '["Open"]', 'Chief’s face offers Open only')
    await hub.keyboard.press('Enter')
    check((await hub.evaluate(() => window.faceOpened)).includes('chief-1'), 'Open opens the coworker as a click on the face does')
    await hub.click('[data-face="ava-1"]', { button: 'right' })
    check(JSON.stringify(await menuItems()) === '["Open","Unpin"]', 'another pinned face offers Open and Unpin')
    await hub.screenshot({ path: join(outDir, 'face-menu.png'), clip: { x: 0, y: 0, width: 420, height: 220 } })
    await hub.evaluate(() => { window.notReloaded = true })
    await hub.keyboard.press('ArrowDown')
    await hub.keyboard.press('Enter')
    const afterUnpin = await hub.evaluate(() => ({ faces: [...document.querySelectorAll('[data-face]')].map((face) => face.dataset.face), stored: localStorage.getItem('rerun:simple-pins:42'), same: window.notReloaded === true }))
    check(afterUnpin.same && afterUnpin.faces.join() === 'chief-1,max-1' && afterUnpin.stored === '["chief-1","max-1"]', `Unpin takes the face off at once, with no reload (${JSON.stringify(afterUnpin)})`)
    await hub.click('[data-face="max-1"]', { button: 'right' })
    await hub.mouse.click(600, 400)
    check((await menuItems()).length === 0, 'a click elsewhere closes the face menu')
    await hub.click('#pinned', { button: 'right', position: { x: 300, y: 2 } })
    check((await menuItems()).length === 0, 'no face menu off a pinned face')
    await hub.focus('[data-face="max-1"]')
    await hub.keyboard.press('Shift+F10')
    check(JSON.stringify(await menuItems()) === '["Open","Unpin"]', 'Shift+F10 on a focused face opens its menu')
    await hub.keyboard.press('Escape')
    check(await hub.evaluate(() => document.activeElement?.dataset.face === 'max-1'), 'closing the menu gives the focus back to the face')
    await hub.evaluate(() => { window.staleDispatch = true })
    await hub.click('[data-face="max-1"]', { button: 'right' })
    await hub.keyboard.press('End')
    await Promise.all([hub.waitForEvent('load'), hub.keyboard.press('Enter')])
    await hub.waitForSelector('#pinned')
    const afterStale = await hub.evaluate(() => [...document.querySelectorAll('[data-face]')].map((face) => face.dataset.face).join())
    check(afterStale === 'chief-1', `when the page ignores the change, Unpin reloads it and the face is gone (${afterStale})`)
    await hub.evaluate(() => { localStorage.setItem('rerun:simple-pins:42', JSON.stringify(['chief-1', 'ava-1'])); window.staleDispatch = true; window.notReloaded = true })
    await hub.reload()
    await hub.waitForSelector('[data-face="ava-1"]')
    await hub.evaluate(() => { window.staleDispatch = true; window.notReloaded = true; sessionStorage.setItem('crew-cubed:face-menu-reload', String(Date.now())) })
    await waitFor(async () => { await hub.click('[data-face="ava-1"]', { button: 'right' }); return menuItems() }, (items) => items.length === 2, 10_000)
    await hub.keyboard.press('End')
    await hub.keyboard.press('Enter')
    const note = await waitFor(() => hub.evaluate(() => ({ text: document.querySelector('[data-crew-cubed-face-note]')?.textContent ?? '', same: window.notReloaded === true })), (state) => state.text.length > 0, 5_000)
    check(note.same && note.text === 'Unpinned, next time the page loads', `a second ignored change within 30 s says it applies next time, with no reload (${JSON.stringify(note)})`)

    // A coworker installed from a template, seen after the first dock state, wears its card's cube.
    await hub.waitForTimeout(1500)
    await hub.evaluate(() => window.addScout())
    const dressed = await waitFor(() => received.find((entry) => entry.method === 'PATCH' && entry.path === '/api/v1/agents/scout-1'), Boolean)
    const worn = dressed ? JSON.parse(dressed.body).look : null
    check(worn?.material === 'knit' && worn?.eyes === 'wink' && worn?.mouth === 'none', `the new Lead Scout is saved wearing Dash (${JSON.stringify(worn)})`)
    check(!received.some((entry) => entry.method === 'PATCH' && entry.path !== '/api/v1/agents/scout-1'), 'no coworker there before is written to')

    // The dock: the shell's page, shown, with the crew.
    const dock = await pageOf(app, '/coworker-dock.html')
    check(!!dock, 'the dock loads the shell’s own page')
    const dockShown = await waitFor(() => windowUrls(app), (urls) => urls.some((entry) => entry.url.endsWith('/coworker-dock.html') && entry.visible))
    check(dockShown.some((entry) => entry.url.endsWith('/coworker-dock.html') && entry.visible), 'the dock window is shown')
    check(!dockShown.some((entry) => /\/(coworker-dock|notch-island|quick-ask)$/.test(entry.url)), 'no hub page for the three windows')
    if (dock) {
        // The dev build reads the real app's saved placement before it switches to this data folder
        // (Rerun's messages.ts reads settings on import): unfold a dock saved folded.
        if ((await dock.evaluate(() => window.crewShell?.dock.get()))?.collapsed) await dock.click('button[aria-label="Show coworkers"]')
        await dock.waitForSelector('button[aria-label="Ava needs you"]', { timeout: 15_000 })
        check((await dock.locator('button[aria-label^="Chief"]').count()) === 1, 'the dock shows the crew')
        // Crew Cubed's rule: a picture or its cube, never Rerun's buddy nor initials.
        const chiefPicture = await waitFor(() => dock.locator('button[aria-label^="Chief"] img').getAttribute('src').catch(() => null), (src) => !!src?.startsWith('data:image/'))
        check(!!chiefPicture?.startsWith('data:image/'), 'Chief wears its picture in the dock')
        const atlas = `data:image/png;base64,${readFileSync(join(DESKTOP_DIR, 'resources', 'crew-cubed', 'cubes', 'atlas.png')).toString('base64')}`
        const maxPicture = await waitFor(() => dock.locator('button[aria-label^="Max"] img').getAttribute('src').catch(() => null), (src) => !!src?.startsWith('data:image/'))
        check(maxPicture === atlas, 'a coworker without a picture wears the cube picked for him (Atlas)')
        const avaPicture = await dock.locator('button[aria-label^="Ava"] img').getAttribute('src').catch(() => null)
        check(!!avaPicture?.startsWith('data:image/png;base64,'), 'a coworker nobody dressed wears its hashed cube')
        check((await dock.locator('svg[viewBox]').count()) === (await dock.locator('svg.lucide').count()), 'no Rerun buddy is drawn in the dock')

        // The grip moves the rail along the edge, and a double click folds it to its tab.
        const before = (await dock.evaluate(() => window.crewShell.dock.get())).y
        const grip = dock.locator('button[aria-label^="Move"]')
        const box = await grip.boundingBox()
        await dock.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        await dock.mouse.down()
        await dock.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 200, { steps: 8 })
        await dock.mouse.up()
        const moved = await waitFor(async () => (await dock.evaluate(() => window.crewShell.dock.get())).y, (y) => y > before)
        check(moved > before, `the grip moves the dock down its edge (${before.toFixed(2)} → ${moved.toFixed(2)})`)
        await dock.dblclick('button[aria-label^="Move"]')
        await dock.waitForSelector('button[aria-label="Show coworkers"]')
        await dock.screenshot({ path: join(outDir, 'dock-folded.png') })
        check(true, 'a double click on the grip folds the dock to its tab')
        await dock.click('button[aria-label="Show coworkers"]')
        await dock.waitForSelector('button[aria-label="All notifications"]')
        await dock.evaluate(() => window.crewShell.dock.move(0.5))

        await dock.click('button[aria-label="All notifications"]')
        await dock.waitForSelector('text=Weekly report is ready')
        await dock.screenshot({ path: join(outDir, 'dock.png') })
    }

    // Quick Ask: Chief, sent, the main window opens the conversation.
    await app.evaluate(({ Menu }) => Menu.getApplicationMenu().getMenuItemById('quick-ask')?.click())
    // The bar above the main page: the switch between Conversation view and Crew HQ view.
    const bar = await pageOf(app, '/crew-bar.html')
    check(!!bar, 'the bar loads the shell’s own page')
    if (bar) {
        const views = () =>
            app.evaluate(({ BrowserWindow }, hubUrl) => {
                const main = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(hubUrl))
                const boundsOf = (name) => main.contentView.children.find((child) => child.webContents?.getURL().includes(name))?.getBounds() ?? null
                return { width: main.getContentSize()[0], bar: boundsOf('crew-bar.html'), campus: boundsOf('crew-blocks.html') }
            }, base)
        await bar.waitForSelector('button[aria-pressed="true"]')
        const before = await views()
        check(!!before.bar && before.bar.y === 0 && Math.abs(before.bar.x + before.bar.width / 2 - before.width / 2) <= 1, `the bar sits in the middle of the title bar strip (${JSON.stringify(before.bar)})`)
        check((await bar.textContent('button[aria-pressed="true"]')) === 'Conversation' && !before.campus, 'a new install starts in Conversation view')
        await bar.screenshot({ path: join(outDir, 'bar-conversation.png') })

        await bar.click('button:has-text("Crew HQ")')
        const split = await waitFor(views, (found) => !!found.campus)
        const chat = Math.max(360, Math.min(split.width - 320, Math.round(split.width * 0.42)))
        const narrowed = await waitFor(() => hub.evaluate(() => innerWidth), (width) => width === chat)
        check(split.campus?.x === chat && narrowed === chat, `Crew HQ puts the town beside the chat (campus x ${split.campus?.x}, page width ${narrowed}, chat part ${chat})`)
        check((await bar.textContent('button[aria-pressed="true"]')) === 'Crew HQ', 'the switch shows Crew HQ')
        // Opened from the switch, Crew HQ takes the keyboard (only asked of a window in front).
        const keyboard = await app.evaluate(({ BrowserWindow, webContents }, hubUrl) => {
            const main = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL().startsWith(hubUrl))
            return main?.isFocused() ? webContents.getFocusedWebContents()?.getURL() ?? 'nobody' : null
        }, base)
        if (keyboard === null) console.log('[e2e] keyboard not checked: the window is not in front')
        else check(keyboard.includes('crew-blocks.html'), `Crew HQ has the keyboard after the switch (${keyboard.slice(-24)})`)
        await bar.screenshot({ path: join(outDir, 'bar-board.png') })

        await bar.click('button:has-text("Conversation")')
        const restored = await waitFor(() => hub.evaluate(() => innerWidth), (width) => width === split.width)
        check(!(await views()).campus && restored === split.width, `Conversation gives the page its whole window back (${restored})`)
    }

    const quick = await pageOf(app, '/quick-ask.html')
    check(!!quick, 'Quick Ask loads the shell’s own page')
    if (quick) {
        check((await quick.evaluate(() => typeof window.crewShell?.quickAsk.send)) === 'function', 'the bridge is there on Quick Ask')
        await quick.waitForSelector('textarea[placeholder="Ask Chief anything…"]:not([disabled])')
        await quick.screenshot({ path: join(outDir, 'quick-ask.png') })
        await quick.fill('textarea', 'What is on my plate today?')
        await quick.press('textarea', 'Enter')
        const chat = await waitFor(() => received.find((entry) => entry.path === '/api/chat'), Boolean)
        check(chat && JSON.parse(chat.body).agentId === 'chief-1' && chat.workspace === '42', 'Quick Ask asks Chief in the dock’s workspace')
        const opened = await waitFor(() => hub.evaluate(() => window.opened), (list) => list?.length > 0)
        check(opened?.[0]?.sessionId === NEW_SESSION, 'the main window opens the new conversation')
    }
    check(!(await windowUrls(app)).some((entry) => entry.url.endsWith('/offline.html')), 'nothing fell to the offline page')

    // The island (macOS): a new request opens it, Approve answers with the tool call read.
    if (process.platform === 'darwin') {
        const island = await pageOf(app, '/notch-island.html')
        check(!!island, 'the island loads the shell’s own page')
        if (island) {
            // Under the pointer: the crew at work, one line each, and the field that opens Quick Ask.
            // The window lets the mouse through until it is over the island: the pointer is sent to the page.
            await island.locator('[role="region"]').dispatchEvent('pointerover', { pointerType: 'mouse' })
            await island.waitForSelector('text=Ask Chief', { timeout: 10_000 }).catch(async (error) => {
                console.log('[e2e] island body:', (await island.content()).replace(/<head>[\s\S]*<\/head>/, '').slice(0, 2500))
                throw error
            })
            await island.waitForTimeout(700)
            await island.screenshot({ path: join(outDir, 'island-open.png') })
            check((await island.getByText('Planning the week').count()) === 1, 'the open island shows what each coworker is doing')
            await island.locator('[role="region"]').dispatchEvent('pointerout', { pointerType: 'mouse' })
            await island.waitForTimeout(600)
            await hub.evaluate((notes) => {
                window.notes = notes
                window.published(notes)
            }, [DONE_NOTE, REQUEST_NOTE])
            await island.waitForSelector('text=Send invoice #1042 to Acme ($1,200)', { timeout: 15_000 })
            await island.waitForTimeout(700)
            await island.screenshot({ path: join(outDir, 'island-request.png') })
            check((await island.locator('svg[viewBox]').count()) === (await island.locator('svg.lucide').count()), 'no Rerun buddy is drawn on the island')
            check((await island.locator('img[src^="data:image/png;base64,"]').count()) > 0, 'the island shows Ava with her cube')
            await island.click('button:has-text("Allow")')
            const reply = await waitFor(() => received.find((entry) => entry.path.endsWith('/reply')), Boolean)
            // From Work to Home while a finished run is on the island: it goes, and nobody without a name takes its place.
            const done = (id, agentId, title) => ({ ...DONE_NOTE, id, agentId, title, updatedAt: new Date(Date.now() + 1000).toISOString() })
            await hub.evaluate((notes) => window.published((window.notes = notes)), [done('n-work', 'max-1', 'Payroll is ready')])
            await island.waitForSelector('text=Payroll is ready', { timeout: 15_000 })
            await hub.evaluate(({ butler, notes }) => {
                Object.assign(window, { workspaceShown: '43', crew: [butler], notes })
                sessionStorage.setItem('e2e-switched', JSON.stringify({ workspaceShown: '43', crew: [butler], notes }))
                window.published(notes)
            }, { butler: { id: 'butler-1', name: 'Butler', mood: 'idle', pending: 0 }, notes: [done('n-gone', 'max-1', 'From the other crew'), done('n-room', 'butler-1', '[room 32d2e818-d3e4-4c41-a111-000000000000] Dinner')] })
            const shownThere = await waitFor(() => island.evaluate(async () => (await window.crewShell.island.get()).state?.workspaceKey), (key) => key === '43')
            check(shownThere === '43', 'the island is told of the switch')
            await island.waitForTimeout(3500)
            check((await island.getByText('finished').count()) === 0, 'after a switch the island shows nobody from the other workspace, nor a Crew Collab room')
            await island.screenshot({ path: join(outDir, 'island-after-switch.png') })
            await hub.evaluate((note) => window.published((window.notes = [note])), done('n-home', 'butler-1', 'Groceries are ordered'))
            await island.waitForSelector('text=Groceries are ordered', { timeout: 15_000 })
            await island.waitForTimeout(700)
            check((await island.getByText('Butler').count()) > 0 && (await island.locator('img[src^="data:image/png;base64,"]').count()) > 0, 'and then Butler, by name and with a cube')
            await island.screenshot({ path: join(outDir, 'island-home.png') })
            check(reply && JSON.stringify(JSON.parse(reply.body)) === JSON.stringify({ action: 'approve', toolCallId: 'call-42' }), 'Allow sends the tool call the shell read')
        }
    }
    // A window over the full-screen app stays small: taking the screen, it left the app without its window buttons.
    if (process.platform === 'darwin') {
        const windows = () => app.evaluate(({ BrowserWindow }, base) => {
            const all = BrowserWindow.getAllWindows()
            const main = all.find((w) => w.webContents.getURL().startsWith(base))
            const over = all.find((w) => w.getParentWindow() === main)
            return { main: main.isFullScreen(), over: over ? { fullScreen: over.isFullScreen(), width: over.getBounds().width } : null }
        }, base)
        const setFullScreen = (on) => app.evaluate(({ app: electronApp, BrowserWindow }, [base, on]) => {
            const main = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().startsWith(base))
            electronApp.focus({ steal: true })
            main.show()
            main.setFullScreen(on)
        }, [base, on])
        await setFullScreen(true)
        check((await waitFor(windows, (now) => now.main))?.main, 'the app takes the full screen')
        await hub.waitForTimeout(1500)
        await hub.evaluate(() => window.crewCubedPage.openUpgrades())
        await waitFor(windows, (now) => now.over)
        await hub.waitForTimeout(2000)
        const opened = await windows()
        check(opened.main && opened.over && !opened.over.fullScreen && opened.over.width < 700, `Upgrades opens small over the full-screen app: ${JSON.stringify(opened)}`)
        await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.getParentWindow())?.close())
        await setFullScreen(false)
        check((await waitFor(windows, (now) => !now.main))?.main === false, 'and the app leaves the full screen')
    }
    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`)
} finally {
    await app.close()
    server.close()
}
console.log(`[e2e] captures in ${outDir}`)
process.exit(failed ? 1 : 0)
