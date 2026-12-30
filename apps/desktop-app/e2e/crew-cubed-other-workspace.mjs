// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The plan's other workspace on the desktop (docs/crew-cubed/crew-home-plan.md), against the fake hub and a fake service:
// the row under the list of workspaces, the name, the wait, the notice that opens it, and the File menu's line beside it.
//
//   pnpm --filter rerun-desktop build   (RERUN_DESKTOP_CHANNEL=dev)
//   node apps/desktop-app/e2e/crew-cubed-other-workspace.mjs

import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { DESKTOP_DIR, startFakeHub } from './crew-hub-fixture.mjs'
import { temporaryFolder } from './crew-cubed-temp-folder.mjs'

const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')

const hub = await startFakeHub()
const PERSONAL = { kind: 'work', other: 'personal', lead: 'Butler', dept: 'Home Base' }
let answer = { ...PERSONAL, state: 'none' }
const asked = []
const service = createServer((request, response) => {
    let body = ''
    request.on('data', (part) => (body += part)).on('end', () => {
        const json = (status, data) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data))
        if (request.url !== '/v1/workspaces/other') return json(404, {})
        if (request.method === 'POST') {
            asked.push({ workspace: request.headers['x-workspace-id'], ...JSON.parse(body) })
            answer = { ...PERSONAL, state: 'making' }
        }
        json(200, answer)
    })
})
await new Promise((done) => service.listen(0, '127.0.0.1', done))

let failed = false
const check = (what, ok, seen) => {
    console.log(`[e2e] ${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : `: ${JSON.stringify(seen)}`}`)
    if (!ok) failed = true
}
async function until(read, wanted, timeoutMs = 12_000) {
    const deadline = Date.now() + timeoutMs
    let seen = await read()
    while (!wanted(seen) && Date.now() < deadline) {
        await new Promise((done) => setTimeout(done, 200))
        seen = await read()
    }
    return seen
}

const app = await electron.launch({ executablePath: require('electron'), args: [DESKTOP_DIR], env: { ...process.env, RERUN_DESKTOP_URL: hub.base, RERUN_DESKTOP_USER_DATA: temporaryFolder('crew-cubed-other-workspace-e2e-'), CREW_CUBED_SERVICE_URL: `http://127.0.0.1:${service.address().port}` } })
try {
    const page = await app.firstWindow()
    await page.waitForURL((url) => url.toString().startsWith(hub.base), { timeout: 30000 })
    await app.evaluate(({ dialog }) => {
        globalThis.notices = []
        dialog.showMessageBox = async (...args) => (globalThis.notices.push(args.at(-1)), { response: 0, checkboxChecked: false })
    })
    await page.evaluate(() => {
        document.cookie = `sb-test-auth-token=${encodeURIComponent(JSON.stringify({ access_token: 'test-session' }))}; path=/`
        window.rerunShell.coworkerDock.publish({ coworkers: [], createBlockedReason: null, workspaceKey: '7', notes: [] })
        // The outline of Rerun's list of workspaces (WorkspaceMenuWorkspaces), with the props React keeps on its elements.
        const menu = document.createElement('div')
        menu.setAttribute('role', 'menu')
        menu.innerHTML = '<div role="menuitem"><img alt=""><span>Acme</span></div>'
        const session = { memoizedProps: { value: { workspaces: [{ id: 7 }] } }, return: null }
        menu.firstChild.__reactFiber$test = { memoizedProps: {}, return: { memoizedProps: { managed: true, onCreate() {} }, return: session } }
        document.querySelector('main').append(menu)
    })
    const row = () => page.evaluate(() => document.querySelector('[data-crew-cubed-other-workspace]')?.textContent ?? null)
    const line = () => app.evaluate(({ Menu }) => {
        const { label, visible, enabled } = Menu.getApplicationMenu().getMenuItemById('crew-other-workspace')
        return { label, visible, enabled }
    })

    check('the row offers Personal', (await until(row, Boolean)) === 'Add PersonalFree Upgrade', await row())
    check('and so does the File menu', JSON.stringify(await line()) === JSON.stringify({ label: 'Turn On Personal Workspace…', visible: true, enabled: true }), await line())

    await page.locator('[data-crew-cubed-other-workspace]').click()
    const typed = () => app.evaluate(({ BrowserWindow }) => {
        const contents = BrowserWindow.getAllWindows().find((window) => window.isModal() && window.isVisible())?.webContents
        if (!contents) return false
        contents.insertText('The Lees')
        for (const type of ['keyDown', 'char', 'keyUp']) contents.sendInputEvent({ type, keyCode: 'Return' })
        return true
    })
    check('it asks for a name', await until(typed, Boolean), null)
    await until(() => asked.length, Boolean)
    check('the name goes to the service, for the open workspace', JSON.stringify(asked) === JSON.stringify([{ workspace: '7', name: 'The Lees' }]), asked)
    check('the row says it is on its way', (await until(row, (text) => text?.startsWith('Setting Up'))) === 'Setting Up Personal…', await row())

    answer = { ...PERSONAL, state: 'ready', workspaceId: 9 }
    const opened = await until(() => page.url(), (url) => url.includes('workspace='), 20_000)
    check('once it is ready, Open It opens it', opened === `${hub.base}/?workspace=9`, opened)
    const [notice] = await app.evaluate(() => globalThis.notices)
    check('the notice offers it first', JSON.stringify(notice?.buttons) === '["Open It","Later"]', notice)
    check("the File menu's line stays, gray", JSON.stringify(await line()) === JSON.stringify({ label: 'Turn On Personal Workspace', visible: true, enabled: false }), await line())
} finally {
    await app.close()
    hub.close()
    service.close()
}
console.log(failed ? '[e2e] FAILED' : '[e2e] passed')
process.exit(failed ? 1 : 0)
