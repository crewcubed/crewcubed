// [CREW-CUBED] Crew Collab. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew Collab in the real app, against a fake hub (crew-hub-fixture.mjs) and a stand-in for Collab
// (crew-collab-fixture.mjs): the third choice of the switch, getting in with a ticket, links and files, a token
// renewed, a page that asks to sign in, another workspace, signing out, offline, and the app without an address.
//
//   pnpm --filter rerun-desktop build   (RERUN_DESKTOP_CHANNEL=dev)
//   node apps/desktop-app/e2e/crew-collab.mjs [outDir]

import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { DESKTOP_DIR, startFakeHub } from './crew-hub-fixture.mjs'
import { standInToken, startStandIn } from './crew-collab-fixture.mjs'
import { temporaryFolder } from './crew-cubed-temp-folder.mjs'

const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-collab')
mkdirSync(outDir, { recursive: true })

const failures = []
const running = new Set()
process.on('uncaughtException', (error) => {
    console.error(error)
    for (const app of running) app.process().kill()
    process.exit(1)
})
const check = (ok, what) => {
    console.log(`${ok ? '  ok ' : 'FAIL '} ${what}`)
    if (!ok) failures.push(what)
}
const pause = (ms) => new Promise((done) => setTimeout(done, ms))
async function until(read, wanted, what, ms = 10_000) {
    const end = Date.now() + ms
    let value
    for (;;) {
        value = await read().catch((error) => error)
        if (wanted(value)) break
        if (Date.now() > end) {
            check(false, `${what} (last: ${JSON.stringify(value)})`)
            return value
        }
        await pause(100)
    }
    check(true, what)
    return value
}

const hub = await startFakeHub()
const collab = await startStandIn()
const downloads = temporaryFolder('crew-collab-downloads-')

async function launch(env) {
    const app = await electron.launch({ executablePath: require('electron'), args: [DESKTOP_DIR], colorScheme: null, env: { ...process.env, RERUN_DESKTOP_URL: hub.base, RERUN_DESKTOP_USER_DATA: temporaryFolder('crew-collab-e2e-'), ...env } })
    running.add(app)
    const page = await app.firstWindow()
    await page.waitForURL((url) => url.toString().startsWith(hub.base), { timeout: 30_000 })
    await app.evaluate(({ app: electronApp, shell }, folder) => {
        electronApp.setPath('downloads', folder)
        globalThis.__outside = []
        shell.openExternal = async (url) => void globalThis.__outside.push(url)
    }, downloads)
    return { app, page }
}

const signIn = (app, token) => app.evaluate(async ({ BrowserWindow }, [base, value]) => {
    const main = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL() === `${base}/`)
    await main.webContents.session.cookies.set({ url: base, name: 'sb-standin-auth-token', value: encodeURIComponent(JSON.stringify({ access_token: value, refresh_token: 'never-to-collab' })) })
}, [hub.base, token])
const signOut = (app) => app.evaluate(async ({ BrowserWindow }, base) => {
    const main = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL() === `${base}/`)
    await main.webContents.session.cookies.remove(base, 'sb-standin-auth-token')
}, hub.base)
const publish = (page, workspaceKey) => page.evaluate((key) => window.rerunShell.coworkerDock.publish({ coworkers: [], createBlockedReason: null, workspaceKey: key, notes: [] }), workspaceKey)

const views = (app) => app.evaluate(({ BrowserWindow }, [base, collabBase]) => {
    const main = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL() === `${base}/`)
    const all = main.contentView.children.filter((child) => child.webContents).map((child) => ({ url: child.webContents.getURL(), bounds: child.getBounds() }))
    return { bar: all.find((one) => one.url.includes('crew-bar.html')) ?? null, collab: all.find((one) => one.url.startsWith(collabBase) || one.url.startsWith('data:')) ?? null, last: all.at(-1)?.url ?? '', content: main.getContentSize() }
}, [hub.base, collab.base])

const inView = (app, code, start = collab.base) => app.evaluate(async ({ webContents }, [text, begins]) => {
    const contents = webContents.getAllWebContents().find((one) => one.getURL().startsWith(begins))
    return contents ? contents.executeJavaScript(text, true) : null
}, [code, start])
const words = (app) => inView(app, 'document.body.innerText', 'data:')
// The switch of the window that is open: one that closed leaves its own behind.
const inBar = (app, code) => app.evaluate(async ({ BrowserWindow }, [base, text]) => {
    const main = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL() === `${base}/`)
    const bar = main?.contentView.children.find((child) => child.webContents?.getURL().includes('crew-bar.html'))
    return bar ? bar.webContents.executeJavaScript(text, true) : null
}, [hub.base, code])
const choices = (app) => inBar(app, `[...document.querySelectorAll('.crew-bar-segment')].map((one) => one.textContent + (one.getAttribute('aria-pressed') === 'true' ? '*' : ''))`)
const choose = (app, label) => inBar(app, `[...document.querySelectorAll('.crew-bar-segment')].find((one) => one.textContent === ${JSON.stringify(label)}).click()`)
const outsideOf = (app) => app.evaluate(() => globalThis.__outside)
const methods = () => collab.calls.map((call) => call.method).join(' ')

async function capture(app, name) {
    const png = await app.evaluate(async ({ BrowserWindow }, base) => {
        const main = BrowserWindow.getAllWindows().find((window) => window.webContents.getURL() === `${base}/`)
        const [width, height] = main.getContentSize()
        const parts = await Promise.all(main.contentView.children.filter((child) => child.webContents).map(async (child) => ({ bounds: child.getBounds(), image: (await child.webContents.capturePage()).toDataURL() })))
        return { width, height, base: (await main.webContents.capturePage()).toDataURL(), parts }
    }, hub.base)
    const sheet = await app.evaluate(async ({ BrowserWindow }, given) => {
        const window = new BrowserWindow({ show: false, width: given.width, height: given.height, useContentSize: true, webPreferences: { offscreen: true } })
        await window.loadURL(`data:text/html,<body style="margin:0"><canvas id=c width=${given.width} height=${given.height}></canvas>`)
        const url = await window.webContents.executeJavaScript(`(async () => { const given = ${JSON.stringify(given)}; const pen = c.getContext('2d'); const draw = async (src, x, y, w, h) => { const image = new Image(); image.src = src; await image.decode(); pen.drawImage(image, x, y, w, h) }; await draw(given.base, 0, 0, given.width, given.height); for (const part of given.parts) await draw(part.image, part.bounds.x, part.bounds.y, part.bounds.width, part.bounds.height); return c.toDataURL('image/png') })()`)
        window.destroy()
        return url
    }, png)
    const { writeFileSync } = await import('node:fs')
    writeFileSync(join(outDir, `${name}.png`), Buffer.from(sheet.split(',')[1], 'base64'))
}

console.log('\nWithout an address')
{
    const { app, page } = await launch({})
    await signIn(app, standInToken())
    await publish(page, '7')
    await until(() => choices(app), (value) => value?.length === 2, 'the switch has its two choices')
    await pause(1500)
    await until(() => views(app), (value) => value.bar?.bounds.width === 256, 'and its width of today', 3000)
    check(collab.calls.length === 0, 'and nothing was asked anywhere')
    await capture(app, 'without-an-address')
    await app.close()
}

console.log('\nWith an address')
let { app, page } = await launch({ CREW_CUBED_COLLAB_URL: collab.base })
let token = standInToken()
await publish(page, '7')
await pause(1200)
check(collab.calls.length === 0 && (await choices(app)).length === 2, 'signed out: nothing asked, nothing shown')

await signIn(app, token)
await until(() => choices(app), (value) => value?.join() === 'Conversation*,Crew HQ,Collab', 'signed in: Collab is the third choice')
await capture(app, 'switch')
await choose(app, 'Collab')
await until(() => views(app), (value) => value.collab?.url === `${collab.base}/`, 'Collab opens')
await until(() => choices(app), (value) => value?.[2] === 'Collab*', 'and the switch says so')
{
    const seen = await views(app)
    check(seen.collab.bounds.x === 0 && seen.collab.bounds.y > 0 && seen.collab.bounds.width === seen.content[0] && seen.last.includes('crew-bar'), 'under the title bar, over the whole width, with the switch above it')
    check(collab.opened.length === 1 && collab.opened[0].search === '' && collab.opened[0].known, 'with one ticket, never in the address')
    check(collab.calls.every((call) => call.token === token && call.workspace === '7' && !call.origin), 'Collab got the access token and the workspace from the app itself')
    check(!JSON.stringify(collab.calls).includes('never-to-collab'), 'and never what renews it')
    const world = await inView(app, `({ node: typeof require + typeof process, shell: typeof window.rerunShell + typeof window.crewBlocks, stored: JSON.stringify(Object.entries(localStorage)), cookie: document.cookie, opener: String(window.opener) })`)
    check(world.node === 'undefinedundefined' && world.shell === 'undefinedundefined' && world.cookie === '', 'the page has no node, no preload and no cookie it can read')
}
await app.evaluate(({ nativeTheme }) => void (nativeTheme.themeSource = 'light'))
await pause(400)
await capture(app, 'collab-light')
await app.evaluate(({ nativeTheme }) => void (nativeTheme.themeSource = 'dark'))
await pause(400)
await capture(app, 'collab-dark')

await inView(app, `document.getElementById('out').click()`)
await inView(app, `document.getElementById('blank').click()`)
await until(() => outsideOf(app), (value) => value.length === 2, 'links out open in the browser')
check((await views(app)).collab.url === `${collab.base}/` && collab.outside.length === 0, 'and never in the view')
await inView(app, `location.href = 'file:///etc/passwd'; 1`).catch(() => {})
await inView(app, `window.open('javascript:alert(1)'); 1`).catch(() => {})
await pause(300)
check((await outsideOf(app)).length === 2 && (await views(app)).collab.url === `${collab.base}/`, 'other kinds of address go nowhere')
await inView(app, `const frame = document.createElement('iframe'); frame.src = ${JSON.stringify(`${collab.outsideBase}/frame`)}; document.body.append(frame); 1`)
await pause(500)
check(!collab.outside.some((one) => one.url === '/frame'), 'no other website inside the page either')

const { existsSync, readdirSync } = await import('node:fs')
await inView(app, `document.getElementById('file').click()`)
await until(async () => readdirSync(downloads).filter((name) => existsSync(join(downloads, name))), (value) => value.length === 1, 'a file lands in Downloads')
await inView(app, `document.getElementById('fileblank').click()`)
await until(async () => readdirSync(downloads), (value) => value.length === 2, 'and one that opens in a new window too')
check((await views(app)).collab.url === `${collab.base}/` && (await outsideOf(app)).length === 2, 'with the page still there, and no browser opened for it')
check(collab.outside.every((one) => !one.headers['x-collab-ticket'] && !one.headers.authorization), 'storage never saw a ticket or a token')

const permissions = await app.evaluate(async ({ webContents }, base) => {
    const contents = webContents.getAllWebContents().find((one) => one.getURL().startsWith(base))
    return contents.executeJavaScript(`Promise.all(['microphone', 'camera', 'notifications', 'geolocation'].map((name) => navigator.permissions.query({ name }).then((one) => name + ':' + one.state)))`, true)
}, collab.base)
check(permissions.join() === 'microphone:granted,camera:denied,notifications:granted,geolocation:denied', `microphone and notifications, no camera or place (${permissions})`)

console.log('\nStaying in')
let before = collab.calls.length
token = standInToken({ lastsMs: 7_200_000 })
await signIn(app, token)
await until(async () => collab.calls.slice(before), (value) => value.length === 1 && value[0].method === 'PUT' && value[0].token === token, 'a renewed token is shown at once')
await choose(app, 'Conversation')
await until(() => views(app), (value) => !value.collab, 'Conversation puts Collab away')
before = collab.opened.length
await choose(app, 'Collab')
await until(() => views(app), (value) => value.collab?.url === `${collab.base}/`, 'Collab comes back as it was')
check(collab.opened.length === before, 'without another ticket')

console.log('\nThe page asks to sign in')
before = collab.opened.length
collab.sessions.clear()
await inView(app, `document.getElementById('room').click()`)
await until(async () => collab.opened.length, (value) => value === before + 1, 'one new ticket')
await until(() => views(app), (value) => value.collab?.url === `${collab.base}/`, 'and they are in again')
collab.signInAlways = true
await inView(app, `document.getElementById('room').click()`)
await until(() => words(app), (value) => value?.includes('Try again'), 'the second time it says so')
await capture(app, 'try-again')
before = collab.calls.length
await pause(2000)
check(collab.calls.length === before, 'and does not go round in circles')
collab.signInAlways = false
await inView(app, `document.querySelector('a').click()`, 'data:')
await until(() => views(app), (value) => value.collab?.url === `${collab.base}/`, 'Try again opens it')

for (const [status, says] of [[401, 'Sign out of Crew Cubed'], [429, 'Too many tries'], [503, 'can’t be reached']]) {
    collab.sessions.clear()
    collab.signInAlways = true
    collab.replies = { POST: status }
    await inView(app, `document.getElementById('room').click()`)
    await until(() => words(app), (value) => value?.includes('Try again'), `a page after ${status}`)
    await inView(app, `document.querySelector('a').click()`, 'data:')
    await until(() => words(app), (value) => value?.includes(says), `${status}: "${says}"`)
    collab.replies = {}
    collab.signInAlways = false
    await inView(app, `document.querySelector('a').click()`, 'data:')
    await until(() => views(app), (value) => value.collab?.url === `${collab.base}/`, `in again after ${status}`)
}

console.log('\nThe hub goes quiet, and the window closes')
await page.reload()
await until(() => views(app), (value) => !value.bar && !value.collab, 'without the switch Collab steps aside', 15_000)
before = collab.opened.length
await publish(page, '7')
await until(() => views(app), (value) => value.bar && value.collab?.url === `${collab.base}/`, 'and comes back with it')
check(collab.opened.length === before, 'without another ticket')
{
    const next = app.waitForEvent('window', { predicate: async (one) => one.url().startsWith(hub.base), timeout: 15_000 })
    await app.evaluate(({ app: electronApp, BrowserWindow }, base) => {
        BrowserWindow.getAllWindows().find((window) => window.webContents.getURL() === `${base}/`).destroy()
        electronApp.emit('activate')
    }, hub.base)
    page = await next
    await page.waitForLoadState()
    await publish(page, '7')
    await until(() => views(app), (value) => value.collab?.url === `${collab.base}/`, 'a window opened again shows Collab as it was left', 15_000)
}

console.log('\nAnother workspace, and signing out')
before = collab.calls.length
await publish(page, '8')
await until(async () => collab.calls.slice(before).map((call) => `${call.method} ${call.workspace}`).join(), (value) => value === 'DELETE 7,PUT 8', 'the old workspace is closed first, then the new one is asked about')
await until(() => choices(app), (value) => value?.join() === 'Conversation*,Crew HQ', 'a workspace without Collab does not show it')
check(!(await views(app)).collab, 'and the page is gone')
await publish(page, '7')
await until(() => views(app), (value) => value.collab?.url === `${collab.base}/`, 'back in the first one, it opens with a new ticket')
before = collab.calls.length
await signOut(app)
await until(async () => collab.calls.slice(before).map((call) => call.method).join(), (value) => value === 'DELETE', 'signing out is told to Collab')
check(collab.calls.at(-1).token === token && collab.sessions.size === 0, 'with the token the app still had')
await until(() => choices(app), (value) => value?.length === 2, 'and Collab is gone from the switch')
const left = await app.evaluate(async ({ session }, base) => {
    const { createHash } = process.getBuiltinModule('node:crypto')
    return (await session.fromPartition(`persist:collab-${createHash('sha256').update(base).digest('hex').slice(0, 16)}`).cookies.get({})).length
}, collab.base)
check(left === 0, 'nothing of it is kept on this computer')

console.log('\nOffline')
await collab.close()
await signIn(app, standInToken({ session: 'session-0000000000000002' }))
await pause(2500)
check((await choices(app)).length === 2, 'Collab does not show while it can’t be asked')
await app.close()
hub.close()
console.log(`\n${methods()}\n${failures.length ? `${failures.length} FAILED:\n${failures.join('\n')}` : 'all passed'}`)
process.exit(failures.length ? 1 : 0)
