// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Depts. picked for somebody invited (docs/crew-cubed/invite-depts.md): the hosted page's calls, made to the
// Crew Cubed service as the person.
import { inviteDeptsViewSchema, savedInviteDeptsSchema, type InviteDepts } from '@rerun/contracts'
import { ipcMain } from 'electron'
import { CREW_CUBED_PAGE_IPC } from '../../shared/crew-shell/channels'
import { upgradesText } from '../../shared/crew-upgrades/strings'
import { getMainWindow } from '../main-window'
import { serverOrigin } from '../server'
import { isMainPage } from './recent-order-model'
import { callCrewService } from './service-call'
import { serviceRequest } from './upgrades-model'

const PATH = '/v1/members/depts'
const signedOut = upgradesText('signedOut')

async function read(): Promise<InviteDepts | null> {
    const answer = await callCrewService((service, token, workspace) => serviceRequest(service, token, workspace, PATH, 'GET'), inviteDeptsViewSchema, { signedOut })
    return answer.ok ? answer.value : null
}

async function save(email: unknown, deptIds: unknown): Promise<{ ok: boolean; message: string | null }> {
    if (typeof email !== 'string' || email.length > 200 || !Array.isArray(deptIds)) return { ok: false, message: null }
    const body = { email, deptIds: deptIds.filter((id): id is string => typeof id === 'string').slice(0, 200) }
    const answer = await callCrewService((service, token, workspace) => serviceRequest(service, token, workspace, PATH, 'POST', body), savedInviteDeptsSchema, { signedOut })
    return answer.ok ? { ok: true, message: null } : { ok: false, message: answer.message }
}

let registered = false

// Called from Rerun's start(): a failure here must never stop the main window from opening.
export function registerInviteDepts(): void {
    if (registered) return
    registered = true
    const fromMain = (event: Electron.IpcMainInvokeEvent) => isMainPage(event.sender, getMainWindow()?.webContents, serverOrigin())
    try {
        ipcMain.handle(CREW_CUBED_PAGE_IPC.inviteDepts, event => (fromMain(event) ? read() : null))
        ipcMain.handle(CREW_CUBED_PAGE_IPC.saveInviteDepts, (event, email: unknown, deptIds: unknown) => (fromMain(event) ? save(email, deptIds) : { ok: false, message: null }))
    } catch (error) {
        console.error('[invite-depts] not available:', error)
    }
}
