// [CREW-CUBED] Template cards. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A coworker installed from a template wears the cube its card showed (docs/crew-cubed/template-cards.md,
// T3): a coworker the dock shows for the first time is looked up a minute later (so the template's
// other coworkers are there too), and dressed once if it came from a template and has neither a library picture nor a picked cube.
// Writes apart from Crew HQ's client, which only reads.

import { COWORKER_COLORS, COWORKER_EYES, COWORKER_MOUTHS, dialogCubesToWear, lookWearingCube, pickedCubeIndex, noteSeenCoworkers, savedCoworkerLookSchema, templateCubesToWear, type CoworkerDockState, type CoworkerLook } from '@rerun/contracts'
import { hashUnit } from '@rerun/ui/iso-grid/iso'
import { app, ipcMain } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { hubGet, onDockState, readAgents, resolveWorkspace, type HubFetcher } from '../crew-blocks/data'
import { getMainWindow } from '../main-window'
import { serverOrigin } from '../server'
import { hubSessionFetch } from './hub-session'
import { isMainPage } from './recent-order-model'
import { CREW_CUBED_PAGE_IPC } from '../../shared/crew-shell/channels'

const FILE_NAME = 'crew-cubed-seen-coworkers.json'
// The e2e waits less than a minute (e2e/crew-cubed-local-shell.mjs).
const SETTLE_MS = Number(process.env.CREW_CUBED_TEMPLATE_SETTLE_MS) || 60_000

type SeenFile = Record<string, string[]>

let file: SeenFile | null = null
const scheduled = new Map<string, Set<string>>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()

function seenFile(): SeenFile {
    if (file) return file
    try {
        const parsed: unknown = JSON.parse(readFileSync(join(app.getPath('userData'), FILE_NAME), 'utf8'))
        file = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as SeenFile) : {}
    } catch {
        file = {}
    }
    return file
}

function saveSeen(workspaceKey: string, seen: string[]): void {
    seenFile()[workspaceKey] = seen
    try {
        writeFileSync(join(app.getPath('userData'), FILE_NAME), JSON.stringify(file))
    } catch (error) {
        console.error('[crew-cubed] seen coworkers not saved:', error)
    }
}

// A coworker nobody dressed has no saved look: the cube replaces its eyes and mouth, and it keeps
// the colour hashed from its id (hashedBuddyLook's, whose module the main process can't import).
function undressedLook(id: string): CoworkerLook {
    return { eyes: COWORKER_EYES[0], mouth: COWORKER_MOUTHS[0], color: COWORKER_COLORS[Math.floor(hashUnit(id, 23) * COWORKER_COLORS.length)] }
}

// The names typed in the hosted page's New coworker dialog (portrait-cubes-script.ts), for P3 of
// docs/crew-cubed/cube-portraits.md.
async function dialogNames(): Promise<string[]> {
    const contents = getMainWindow()?.webContents
    if (!contents || contents.isDestroyed()) return []
    try {
        const names: unknown = await contents.executeJavaScript('window.__crewCubedDialogNames?.() ?? []', true)
        return Array.isArray(names) ? names.filter((name): name is string => typeof name === 'string').slice(0, 50) : []
    } catch {
        return []
    }
}

async function dress(workspaceKey: string): Promise<void> {
    const ids = scheduled.get(workspaceKey)
    scheduled.delete(workspaceKey)
    const origin = serverOrigin()
    if (!ids || !origin) return
    const fetch = hubSessionFetch(origin)
    const workspaces = await hubGet(fetch as HubFetcher, origin, '/api/v1/workspaces', null)
    const workspaceId = workspaces.status === 'ok' ? resolveWorkspace(workspaceKey, workspaces.body) : null
    if (!workspaceId) return
    const agents = await hubGet(fetch as HubFetcher, origin, '/api/v1/agents', workspaceId)
    if (agents.status !== 'ok') return
    const headers = { accept: 'application/json', 'content-type': 'application/json', 'x-workspace-id': workspaceId }
    const listed = readAgents(agents.body)
    const keepsPicture = new Set<string>()
    const wear = templateCubesToWear(listed, ids)
    for (const choice of dialogCubesToWear(listed, ids, await dialogNames())) {
        if (wear.some((other) => other.id === choice.id)) continue
        keepsPicture.add(choice.id)
        wear.push(choice)
    }
    for (const { id, cube } of wear) {
        try {
            const read = await fetch(`${origin}/api/v1/agents/${encodeURIComponent(id)}/look`, { method: 'GET', headers, credentials: 'include' })
            if (!read.ok) continue
            const saved = savedCoworkerLookSchema.parse(await read.json()).look ?? undressedLook(id)
            if ((saved.image && !keepsPicture.has(id)) || pickedCubeIndex(saved) !== null) continue
            const write = await fetch(`${origin}/api/v1/agents/${encodeURIComponent(id)}`, { method: 'PATCH', headers, credentials: 'include', body: JSON.stringify({ look: lookWearingCube(saved, cube) }) })
            if (!write.ok) console.warn('[crew-cubed] template cube not saved', id, write.status)
        } catch (error) {
            console.warn('[crew-cubed] template cube not saved', id, error instanceof Error ? error.message : error)
        }
    }
    saveSeen(workspaceKey, [...new Set([...(seenFile()[workspaceKey] ?? []), ...ids])])
}

// A coworker stays off the saved list until it has been looked up: one the app closed on is looked
// up again at the next start.
function noteDock(state: CoworkerDockState | null): void {
    const key = state?.workspaceKey
    if (key) shownWorkspaceKey = key
    if (!state) return
    if (!key) return
    const current = state.coworkers.map((coworker) => coworker.id)
    const before = seenFile()[key] ?? null
    if (!before) return saveSeen(key, noteSeenCoworkers(null, current).seen)
    const waiting = scheduled.get(key) ?? new Set<string>()
    const fresh = noteSeenCoworkers(before, current).fresh.filter((id) => !waiting.has(id))
    if (fresh.length === 0) return
    for (const id of fresh) waiting.add(id)
    scheduled.set(key, waiting)
    clearTimeout(timers.get(key))
    timers.set(key, setTimeout(() => void dress(key), SETTLE_MS))
}

onDockState(noteDock)

let shownWorkspaceKey: string | null = null

// A library picture worn from the hub's picture editor drops the coworker's picked cube, or the cube would
// show over it and the mini's checker would put the cube's picture back (Jason, 2026-12-17: Chief's look
// switched back over time).
async function forgetCubePick(agentId: string): Promise<void> {
    const origin = serverOrigin()
    if (!origin || !shownWorkspaceKey) return
    const fetch = hubSessionFetch(origin)
    const workspaces = await hubGet(fetch as HubFetcher, origin, '/api/v1/workspaces', null)
    const workspaceId = workspaces.status === 'ok' ? resolveWorkspace(shownWorkspaceKey, workspaces.body) : null
    if (!workspaceId) return
    const headers = { accept: 'application/json', 'content-type': 'application/json', 'x-workspace-id': workspaceId }
    const id = encodeURIComponent(agentId)
    const read = await fetch(`${origin}/api/v1/agents/${id}/look`, { method: 'GET', headers, credentials: 'include' })
    if (!read.ok) return
    const saved = savedCoworkerLookSchema.parse(await read.json()).look
    if (!saved || pickedCubeIndex(saved) === null) return
    const { material: _picked, image: _image, upload: _upload, ...rest } = saved
    const write = await fetch(`${origin}/api/v1/agents/${id}`, { method: 'PATCH', headers, credentials: 'include', body: JSON.stringify({ look: rest }) })
    if (!write.ok) console.warn('[crew-cubed] cube pick not dropped', agentId, write.status)
}

ipcMain.handle(CREW_CUBED_PAGE_IPC.forgetCubePick, (event, agentId: unknown) => {
    if (typeof agentId !== 'string' || !isMainPage(event.sender, getMainWindow()?.webContents, serverOrigin())) return
    void forgetCubePick(agentId).catch((error) => console.warn('[crew-cubed] cube pick not dropped', agentId, error instanceof Error ? error.message : error))
})
