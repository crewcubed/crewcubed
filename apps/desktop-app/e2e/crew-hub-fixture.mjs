// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A fake hub on 127.0.0.1 for Crew HQ / Crew HQ: it answers the GET routes the view reads from
// fixture data, so the window draws through the real read path, pictures included. Never a real hub,
// never a real account. Used by e2e/crew-blocks.mjs and scripts/crew-hq-measure.mjs.

import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CUBE_NAMES, lookWearingCube } from '@rerun/contracts'

export const DESKTOP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')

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
        look: i % 4 === 3 ? null : lookWearingCube({ eyes: 'dot', mouth: 'smile', color: '#3fa7ff', image: { id: `img-${i}`, url: `/coworker-images/cube-${CUBE_NAMES[(i + Math.floor(i / boxCount) * 7) % CUBE_NAMES.length].toLowerCase()}.png` } }, (i + Math.floor(i / boxCount) * 7) % CUBE_NAMES.length),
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

// A and B are the e2e's loads (45 and 500 Crew Members); crew30, crew200 and crew500 the fixed sets of
// the Crew HQ design (crew30 is the measurement's).
const B = load(40, 500)
export const LOADS = { A: load(12, 45), B, ORGANIZATION, crew30: load(8, 30), crew200: load(30, 200), crew500: B }

export const overviewRow = (agentId, sessionId, origin, pending) => {
    const at = new Date().toISOString()
    return { agentId, pending, latest: { id: null, agentId, engineSessionId: sessionId, title: 'Hand-off', status: 'working', source: 'agent', updatedAt: at, createdAt: at, originAgentId: origin?.id ?? null, originAgentName: origin?.name ?? null } }
}

// Like Rerun's page: a sidebar column holding an aside with a nav, the chat on its right.
const HUB_PAGE = `<!doctype html><title>hub</title><body style="margin:0;display:flex;height:100vh">
<div id="sidebar" style="width:240px;flex:none"><aside><nav><button id="coworker" style="margin-top:80px" onclick="document.body.dataset.clicked='yes'">Test Assistant</button></nav></aside></div>
<main style="flex:1"><p>fixture hub</p></main></body>`

// `hub.current` and `hub.overview` are read on every request, so a caller swaps them between reads.
export async function startFakeHub(initial = LOADS.A) {
    const hub = { current: initial, overview: [], pictures: new Map(), pictureDelayMs: 0, picturesAsked: 0, base: '', close: () => server.close() }
    const server = createServer((request, response) => {
        const url = request.url ?? ''
        const json = (body) => response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body))
        const cube = /^\/coworker-images\/cube-([a-z0-9-]+)\.png$/.exec(url)?.[1]
        if (cube && CUBE_NAMES.some((name) => name.toLowerCase() === cube)) return void response.writeHead(200, { 'content-type': 'image/png' }).end(readFileSync(join(DESKTOP_DIR, 'resources/crew-cubed/cubes', `${cube}.png`)))
        const sent = hub.pictures.get(url)
        if (sent) {
            hub.picturesAsked++
            return void setTimeout(() => response.writeHead(200, { 'content-type': 'image/png' }).end(sent), hub.pictureDelayMs)
        }
        if (url.startsWith('/coworker-images/')) return void response.writeHead(200, { 'content-type': 'image/png', 'content-length': picture.length }).end(picture)
        if (url === '/api/desktop/config') return json({ app: 'rerun', apiVersion: 1, minShellVersion: '0.0.0' })
        if (url === '/api/v1/workspaces') return json([{ id: 7, name: 'Acme', slug: 'acme' }])
        if (url === '/api/v1/boxes') return json(hub.current.boxes)
        if (url === '/api/v1/agents') return json(hub.current.agents)
        if (url === '/api/v1/agents/conversations') return json(hub.overview)
        if (url === '/api/v1/me') return json({ workspace: { id: 7, ...(hub.current.chiefOfStaff === false ? { chiefOfStaff: false } : {}) } })
        if (url.startsWith('/api/')) return void response.writeHead(404).end()
        response.writeHead(200, { 'content-type': 'text/html' }).end(HUB_PAGE)
    })
    await new Promise((done) => server.listen(0, '127.0.0.1', done))
    hub.base = `http://127.0.0.1:${server.address().port}`
    return hub
}
