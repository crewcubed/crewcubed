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
import { mkdirSync, mkdtempSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DESKTOP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(DESKTOP_DIR, 'package.json'))
const { _electron: electron } = require('playwright')
const outDir = process.argv[2] ?? join(DESKTOP_DIR, '../../.context/verify/crew-cubed-local-shell')
mkdirSync(outDir, { recursive: true })

const SESSION = '3f2b8a1e-6c4d-4f1a-9b7e-2d5c8e9f0a1b'
const NEW_SESSION = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a'
const now = new Date().toISOString()
const COWORKERS = [
    { id: 'chief-1', name: 'Chief', mood: 'working', pending: 0, activity: { line: 'Planning the week', since: now } },
    { id: 'ava-1', name: 'Ava', mood: 'waiting', pending: 1, activity: { line: 'Wants to send the invoice', since: now } },
    { id: 'max-1', name: 'Max', mood: 'idle', pending: 0 },
    { id: 'iris-1', name: 'Iris', mood: 'error', pending: 0, activity: { line: 'Could not reach the CRM', since: now } },
]
const DONE_NOTE = { id: 'n-done', agentId: 'max-1', status: 'done', title: 'Weekly report is ready', text: null, updatedAt: now, sessionId: null, engineSessionId: null }
const REQUEST_NOTE = { id: 'n-ask', agentId: 'ava-1', status: 'awaiting_approval', title: 'Send the invoice', text: 'Send invoice #1042 to Acme?', updatedAt: new Date(Date.now() + 1000).toISOString(), sessionId: SESSION, engineSessionId: 'e1' }

const received = []
const page = `<!doctype html><html><body><h1>Fake hub</h1><script>
window.published = (notes) => window.rerunShell.coworkerDock.publish({ coworkers: ${JSON.stringify(COWORKERS)}, createBlockedReason: null, workspaceKey: '42', notes })
window.opened = []
window.rerunShell?.coworkerDock.onOpenChat?.((agentId, sessionId) => window.opened.push({ agentId, sessionId }))
window.published([${JSON.stringify(DONE_NOTE)}])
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

const userData = mkdtempSync(join(tmpdir(), 'crew-shell-e2e-'))
const app = await electron.launch({ executablePath: require('electron'), args: [DESKTOP_DIR], env: { ...process.env, RERUN_DESKTOP_URL: base, RERUN_DESKTOP_USER_DATA: userData, CREW_CUBED_LOCAL_SHELL: '1' } })
const errors = []
app.on('window', (window) => window.on('console', (message) => message.type() === 'error' && errors.push(`${window.url()}: ${message.text()}`)))

try {
    const hub = await waitFor(() => app.windows().find((candidate) => candidate.url().startsWith(base)), Boolean, 60_000)
    await hub.waitForSelector('h1')

    // The dock: the shell's page, shown, with the crew.
    const dock = await pageOf(app, '/coworker-dock.html')
    check(!!dock, 'the dock loads the shell’s own page')
    const dockShown = await waitFor(() => windowUrls(app), (urls) => urls.some((entry) => entry.url.endsWith('/coworker-dock.html') && entry.visible))
    check(dockShown.some((entry) => entry.url.endsWith('/coworker-dock.html') && entry.visible), 'the dock window is shown')
    check(!dockShown.some((entry) => /\/(coworker-dock|notch-island|quick-ask)$/.test(entry.url)), 'no hub page for the three windows')
    if (dock) {
        await dock.waitForSelector('button[aria-label="Ava needs you"]')
        check((await dock.locator('button[aria-label^="Chief"]').count()) === 1, 'the dock shows the crew')
        await dock.click('button[aria-label="Inbox"]')
        await dock.waitForSelector('text=Weekly report is ready')
        await dock.screenshot({ path: join(outDir, 'dock.png') })
    }

    // Quick Ask: Chief, sent, the main window opens the conversation.
    await app.evaluate(({ Menu }) => Menu.getApplicationMenu().getMenuItemById('quick-ask')?.click())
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
            await hub.evaluate((notes) => {
                window.notes = notes
                window.published(notes)
            }, [DONE_NOTE, REQUEST_NOTE])
            await island.waitForSelector('text=Send invoice #1042 to Acme ($1,200)', { timeout: 15_000 })
            await island.screenshot({ path: join(outDir, 'island-request.png') })
            await island.click('button:has-text("Approve")')
            const reply = await waitFor(() => received.find((entry) => entry.path.endsWith('/reply')), Boolean)
            check(reply && JSON.stringify(JSON.parse(reply.body)) === JSON.stringify({ action: 'approve', toolCallId: 'call-42' }), 'Approve sends the tool call the shell read')
        }
    }
    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`)
} finally {
    await app.close()
    server.close()
}
console.log(`[e2e] captures in ${outDir}`)
process.exit(failed ? 1 : 0)
