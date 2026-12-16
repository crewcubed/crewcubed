// [CREW-CUBED] Upgrades. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Upgrades window (docs/crew-cubed/upgrades.md): the phone's Settings → Upgrades, on the desktop.
// The main process calls the Crew Cubed service as the person (the hub's own session token, read
// from the main window's cookies, as the pins do) and sends Crew Cubed's pay page and Stripe's billing portal
// to the browser.

import { billingPortalSchema, creditCheckoutSchema, upgradeCheckoutSchema, upgradeChoiceSchema, upgradesViewSchema, type UpgradesView } from '@rerun/contracts'
import { BrowserWindow, session as electronSession, shell, type IpcMainInvokeEvent, type MenuItemConstructorOptions } from 'electron'
import { join } from 'node:path'
import { CREW_UPGRADES_EVENTS, CREW_UPGRADES_IPC, CREW_UPGRADES_PAGE, type UpgradesResult } from '../../shared/crew-upgrades/channels'
import { upgradesText } from '../../shared/crew-upgrades/strings'
import { coworkerDockState } from '../coworker-dock'
import { handle } from '../ipc'
import { getMainWindow } from '../main-window'
import { shellLocale } from '../messages'
import { partitionFor, serverOrigin } from '../server'
import { prepareSession } from '../session'
import { LOCAL_ORIGIN } from '../url-policy'
import { workspaceIdOf } from './local-shell/model'
import { accessTokenOf, pinsServiceFor } from './pins-model'
import { isPaymentPage, isUpgradesPage, readAnswer, upgradesCall, type UpgradesPath } from './upgrades-model'

const PRELOAD = join(import.meta.dirname, '../preload/crew-upgrades.cjs')
const SERVICE_TIMEOUT_MS = 20_000
const FAILED = { ok: false, message: null } as const

let window: BrowserWindow | null = null

async function call<T>(path: UpgradesPath, schema: Parameters<typeof readAnswer<T>>[2], body?: unknown): Promise<UpgradesResult<T>> {
    const hub = serverOrigin()
    const service = serviceOrigin()
    const workspace = workspaceIdOf(coworkerDockState())
    if (!hub || !service || !workspace) return FAILED
    const token = accessTokenOf(await electronSession.fromPartition(partitionFor(hub)).cookies.get({ url: hub }))
    if (!token) return { ok: false, message: upgradesText('signedOut') }
    const { url, init } = upgradesCall(service, token, workspace, path, body)
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(SERVICE_TIMEOUT_MS) }).catch(() => null)
    if (!res) return FAILED
    return readAnswer(res.status, await res.json().catch(() => null), schema)
}

function serviceOrigin(): string | null {
    const hub = serverOrigin()
    return hub ? pinsServiceFor(hub, process.env.CREW_CUBED_SERVICE_URL) : null
}

function openStripe(url: string): void {
    if (isPaymentPage(url, serviceOrigin())) void shell.openExternal(url)
}

async function change(raw: unknown): Promise<UpgradesResult<UpgradesView>> {
    const choice = upgradeChoiceSchema.safeParse(raw)
    if (!choice.success) return FAILED
    const answer = await call('/v1/upgrades', upgradeCheckoutSchema, choice.data)
    if (!answer.ok) return answer
    if (answer.value.url) openStripe(answer.value.url)
    return { ok: true, value: answer.value.view }
}

async function billing(): Promise<UpgradesResult<null>> {
    const answer = await call('/v1/upgrades/billing', billingPortalSchema, {})
    if (!answer.ok) return answer
    openStripe(answer.value.url)
    return { ok: true, value: null }
}

async function buyCredits(priceId: unknown): Promise<UpgradesResult<null>> {
    if (typeof priceId !== 'string' || !priceId || priceId.length > 200) return FAILED
    const answer = await call('/v1/upgrades/credits', creditCheckoutSchema, { priceId })
    if (!answer.ok) return answer
    openStripe(answer.value.url)
    return { ok: true, value: null }
}

function fromPage(event: IpcMainInvokeEvent): boolean {
    const frame = event.senderFrame
    return !!frame && !frame.isDestroyed() && frame === event.sender.mainFrame && isUpgradesPage(frame.url)
}

function on<Args extends unknown[], Result>(channel: string, fallback: Result, handler: (...args: Args) => Result | Promise<Result>): void {
    handle<Args, Result>(channel, ['local'], (event, ...args) => (fromPage(event) ? handler(...args) : fallback))
}

export function openUpgrades(): void {
    if (window && !window.isDestroyed()) {
        window.show()
        window.focus()
        return
    }
    const hub = serverOrigin()
    if (!hub) return
    const partition = partitionFor(hub)
    prepareSession(partition, hub)
    const created = new BrowserWindow({
        width: 520,
        height: 760,
        minWidth: 360,
        minHeight: 480,
        title: upgradesText('title'),
        parent: getMainWindow() ?? undefined,
        show: false,
        webPreferences: { preload: PRELOAD, partition, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
    })
    const contents = created.webContents
    contents.on('will-navigate', event => event.preventDefault())
    contents.setWindowOpenHandler(({ url }) => {
        openStripe(url)
        return { action: 'deny' }
    })
    created.on('focus', () => {
        if (!contents.isDestroyed()) contents.send(CREW_UPGRADES_EVENTS.refresh)
    })
    created.once('ready-to-show', () => created.show())
    created.on('closed', () => {
        if (window === created) window = null
    })
    window = created
    void contents.loadURL(`${LOCAL_ORIGIN}${CREW_UPGRADES_PAGE}`)
}

// Called while Rerun builds its menu: on any failure the menu simply has no Upgrades item.
export function crewUpgradesMenuItems(): MenuItemConstructorOptions[] {
    try {
        return [{ id: 'crew-upgrades', label: upgradesText('menu'), click: openUpgrades }]
    } catch {
        return []
    }
}

let registered = false

// Called from Rerun's start(): a failure here must never stop the main window from opening.
export function registerCrewUpgrades(): void {
    if (registered) return
    registered = true
    try {
        on(CREW_UPGRADES_IPC.view, FAILED, () => call('/v1/upgrades', upgradesViewSchema))
        on(CREW_UPGRADES_IPC.change, FAILED, (choice: unknown) => change(choice))
        on(CREW_UPGRADES_IPC.billing, FAILED, () => billing())
        on(CREW_UPGRADES_IPC.buyCredits, FAILED, (priceId: unknown) => buyCredits(priceId))
        on(CREW_UPGRADES_IPC.locale, 'en', () => shellLocale())
    } catch (error) {
        console.error('[crew-upgrades] not available:', error)
    }
}
