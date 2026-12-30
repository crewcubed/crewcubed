// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A workspace made by the organization API has no time zone, so its whole crew goes by UTC. The app asks an admin once
// whether to use this computer's, then saves it (docs/crew-cubed/designs/check-in-time-zone.md).
import { bestEffort } from '@rerun/contracts'
import { app, dialog, type BrowserWindow } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { hubGet, latestDockState, onDockState, resolveWorkspace, workspaceNameOf, type HubFetcher } from '../crew-blocks/data'
import { getMainWindow } from '../main-window'
import { serverOrigin } from '../server'
import { knownChiefId, onChiefLearnt } from './chief-identity'
import { hubSessionFetch } from './hub-session'
import { openSettingsScript } from './open-settings-script'
import { cleanAsks, isOwnAdmin, mayAsk, ZONE_BY_HAND, zoneOfAgent, zoneQuestion, type ZoneAsks } from './time-zone-model'
import { CLOSE_SETTINGS, PAGE_IS_BUSY, saveZoneScript } from './time-zone-script'

const LATER_MS = 30_000
// The hub gives the zone to each Crew Member before the form is done.
const KEPT_TRIES = 15

let looking = false
let timer: ReturnType<typeof setTimeout> | null = null
const settled = new Set<string>()

const asksFile = () => join(app.getPath('userData'), 'crew-cubed-time-zone.json')

function readAsks(): ZoneAsks {
    try {
        return cleanAsks(JSON.parse(readFileSync(asksFile(), 'utf8')))
    } catch {
        return {}
    }
}

function rememberAsked(workspaceId: string): void {
    try {
        writeFileSync(asksFile(), JSON.stringify({ ...readAsks(), [workspaceId]: Date.now() }))
    } catch (error) {
        console.error('[crew-cubed] time zone question not remembered:', error)
    }
}

const openWorkspace = () => latestDockState()?.workspaceKey ?? null

function lookLater(): void {
    if (timer) clearTimeout(timer)
    timer = setTimeout(look, LATER_MS)
}

async function free(window: BrowserWindow | null): Promise<boolean> {
    if (!window || window.isDestroyed() || !window.isVisible() || window.isMinimized()) return false
    return (await window.webContents.executeJavaScript(PAGE_IS_BUSY, true)) === false
}

async function kept(readZone: () => Promise<string | null | undefined>): Promise<boolean> {
    for (let i = 0; i < KEPT_TRIES; i++) {
        if (await readZone()) return true
        await new Promise((next) => setTimeout(next, 1000))
    }
    return false
}

async function save(window: BrowserWindow, zone: string, readZone: () => Promise<string | null | undefined>): Promise<void> {
    const run = (script: string) => window.webContents.executeJavaScript(script, true).catch(() => false)
    const opened = await run(openSettingsScript('general'))
    if (opened && (await run(saveZoneScript(zone))) && (await kept(readZone))) return void (await run(CLOSE_SETTINGS))
    if (opened) await dialog.showMessageBox(window, { type: 'info', ...ZONE_BY_HAND })
}

async function ask(key: string, chiefId: string): Promise<void> {
    const origin = serverOrigin()
    if (!origin) return
    const fetcher = hubSessionFetch(origin) as unknown as HubFetcher
    const get = async (path: string, workspaceId: string | null) => {
        const answer = await hubGet(fetcher, origin, path, workspaceId)
        return answer.status === 'ok' ? answer.body : null
    }
    const workspaces = await get('/api/v1/workspaces', null)
    const workspaceId = resolveWorkspace(key, workspaces)
    if (!workspaceId || !mayAsk(readAsks(), workspaceId, Date.now())) return
    const readZone = async () => zoneOfAgent(await get(`/api/v1/agents/${encodeURIComponent(chiefId)}`, workspaceId))
    const [zone, me, members] = await Promise.all([readZone(), get('/api/v1/me', workspaceId), get('/api/v1/members', workspaceId)])
    if (zone !== null || !isOwnAdmin(me, members)) return
    const question = zoneQuestion(Intl.DateTimeFormat().resolvedOptions().timeZone, workspaceNameOf(workspaces, workspaceId), new Date())
    if (!question) return
    const window = getMainWindow()
    if (!window || !(await free(window)) || openWorkspace() !== key) {
        settled.delete(key)
        return lookLater()
    }
    rememberAsked(workspaceId)
    const { response } = await dialog.showMessageBox(window, { type: 'question', message: question.message, detail: question.detail, buttons: question.buttons, defaultId: 0, cancelId: 1 })
    if (response === 0 && openWorkspace() === key && !window.isDestroyed()) await save(window, question.zone, readZone)
}

function look(): void {
    const key = openWorkspace()
    const chiefId = knownChiefId(key)
    if (!key || !chiefId || looking || settled.has(key)) return
    looking = true
    settled.add(key)
    bestEffort(
        ask(key, chiefId).finally(() => {
            looking = false
            if (openWorkspace() !== key) look()
        }),
        'crew-cubed time zone',
    )
}

export function registerCrewTimeZone(): void {
    onDockState(look)
    onChiefLearnt(look)
}
