// [CREW-CUBED] Crew Collab. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A stand-in for Crew Collab on 127.0.0.1: it answers what the apps ask (packages/contracts/src/crew-cubed-collab.ts)
// and shows a page of its own. Never the real one, never a real account. Used by e2e/crew-collab.mjs, and started
// alone to try the phone app: node apps/desktop-app/e2e/crew-collab-fixture.mjs [port]

import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

// A token that looks like the hub's, signed by nobody.
export function standInToken({ person = 'person-1', session = 'session-0000000000000001', lastsMs = 3_600_000 } = {}) {
    return `${encode({ alg: 'none' })}.${encode({ sub: person, session_id: session, exp: Math.floor((Date.now() + lastsMs) / 1000), n: randomBytes(4).toString('hex') })}.${'x'.repeat(24)}`
}

const claimsOf = (token) => {
    try {
        return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))
    } catch {
        return null
    }
}

const PAGE = (outside) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Stand-in</title><style>
:root{color-scheme:light dark}*{box-sizing:border-box}body{margin:0;height:100dvh;display:flex;flex-direction:column;font:16px/1.5 system-ui;background:light-dark(#fff,#12131c);color:light-dark(#16172b,#f1f1f8)}
header{padding:calc(12px + env(safe-area-inset-top)) 16px 12px;border-bottom:1px solid light-dark(#ddd,#333);font-weight:600}
main{flex:1;overflow:auto;padding:16px;display:flex;flex-wrap:wrap;gap:12px;align-content:flex-start}
main>*{padding:8px 14px;border-radius:10px;border:1px solid light-dark(#bbb,#444);color:inherit;background:none;font:inherit;text-decoration:none}
footer{padding:12px 16px calc(12px + env(safe-area-inset-bottom));border-top:1px solid light-dark(#ddd,#333)}
input[type=text]{width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid light-dark(#bbb,#444);background:none;color:inherit}</style>
<header>Stand-in for Crew Collab</header><main>
<a id="room" href="/room">A room</a><a id="out" href="${outside}/page">A link out</a><a id="blank" href="${outside}/blank" target="_blank">A link out in a new window</a>
<a id="file" href="/api/files/1?save" download="notes.txt">Download a file</a><a id="fileblank" href="/api/files/2" target="_blank">Open a file</a>
<button id="mic">Microphone</button><button id="ask">Notifications</button><input id="pick" type="file"><span id="said">Ready</span></main>
<footer><input id="say" type="text" placeholder="Say something"></footer><script>
const say=(t)=>{document.getElementById('said').textContent=t}
mic.onclick=()=>navigator.mediaDevices.getUserMedia({audio:true}).then((s)=>{s.getTracks().forEach((t)=>t.stop());say('microphone: yes')},(e)=>say('microphone: '+e.name))
ask.onclick=()=>window.Notification?Notification.requestPermission().then((p)=>say('notifications: '+p)):say('notifications: none')
pick.onchange=()=>say('file: '+pick.files[0]?.name)
</script></html>`

export async function startStandIn(port = 0) {
    const standIn = { calls: [], outside: [], opened: [], replies: {}, allowed: ['7'], tickets: new Map(), sessions: new Map(), signInAlways: false, base: '', outsideBase: '', close: () => Promise.all([server, elsewhere].map((one) => new Promise((done) => { one.close(done); one.closeAllConnections() }))) }
    const elsewhere = createServer((request, response) => {
        standIn.outside.push({ url: request.url, headers: request.headers })
        if (request.url.startsWith('/storage')) return void response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="notes.txt"' }).end('hello')
        response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>elsewhere</title>Elsewhere')
    })
    await new Promise((done) => elsewhere.listen(0, '127.0.0.1', done))
    standIn.outsideBase = `http://127.0.0.1:${elsewhere.address().port}`

    const server = createServer((request, response) => {
        const url = new URL(request.url, 'http://stand-in')
        const json = (status, body) => response.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(body))
        const cookie = /(?:^|; )collab=([\w-]+)/.exec(request.headers.cookie ?? '')?.[1]
        const inside = !!cookie && [...standIn.sessions.values()].some((one) => one.cookie === cookie && one.until > Date.now())
        if (url.pathname === '/api/app') {
            const token = /^Bearer ([\w.-]{20,8000})$/.exec(request.headers.authorization ?? '')?.[1]
            const workspace = request.headers['x-workspace-id']
            standIn.calls.push({ method: request.method, workspace, token, origin: request.headers.origin })
            if (request.headers.origin) return json(403, { error: 'for the app itself' })
            const claims = token ? claimsOf(token) : null
            const forced = standIn.replies[request.method]
            if (forced) return json(forced, { error: 'forced' })
            if (!claims) return json(401, { error: 'sign in again' })
            if (request.method === 'DELETE') {
                standIn.sessions.delete(claims.session_id)
                return json(200, { ok: true })
            }
            if (!standIn.allowed.includes(workspace)) return json(403, { error: 'not for this workspace' })
            const until = claims.exp * 1000 - 5000
            if (until < Date.now()) return json(401, { error: 'sign in again' })
            if (request.method === 'PUT') {
                const open = standIn.sessions.get(claims.session_id)
                if (open) open.until = Math.max(open.until, until)
                return json(200, { open: !!open, until })
            }
            const ticket = randomBytes(32).toString('base64url')
            standIn.tickets.set(ticket, { session: claims.session_id, until, ends: Date.now() + 60_000 })
            return json(200, { ticket, until })
        }
        if (url.pathname === '/api/app/open') {
            const ticket = request.headers['x-collab-ticket']
            const known = standIn.tickets.get(ticket)
            standIn.tickets.delete(ticket)
            standIn.opened.push({ search: url.search, known: !!known })
            if (url.search || !known || known.ends < Date.now()) return void response.writeHead(401, { 'content-type': 'text/plain' }).end('This took too long.')
            const value = randomBytes(16).toString('base64url')
            standIn.sessions.set(known.session, { cookie: value, until: known.until })
            return void response.writeHead(303, { location: '/', 'cache-control': 'no-store', 'set-cookie': `collab=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000` }).end()
        }
        if (url.pathname === '/signin') return void response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>Sign in</title>Sign in')
        if (!inside || standIn.signInAlways) return void response.writeHead(303, { location: '/signin' }).end()
        if (url.pathname.startsWith('/api/files/')) return void response.writeHead(302, { location: `${standIn.outsideBase}/storage${url.pathname}` }).end()
        response.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }).end(PAGE(standIn.outsideBase))
    })
    await new Promise((done) => server.listen(port, '127.0.0.1', done))
    standIn.base = `http://127.0.0.1:${server.address().port}`
    return standIn
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const standIn = await startStandIn(Number(process.argv[2] ?? 0))
    console.log(standIn.base)
}
