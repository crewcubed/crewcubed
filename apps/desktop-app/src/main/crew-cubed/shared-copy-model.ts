// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What the shared Crew Member window and the hosted page's Share send to the Crew Cubed service, kept free of
// Electron so it is tested on its own (docs/crew-cubed/designs/own-add-a-copy.md).
import { LOCAL_ORIGIN } from '../url-policy'
import { CREW_SHARED_COPY_PAGE } from '../../shared/crew-shared-copy/channels'
import { serviceRequest, type ServiceCall } from './upgrades-model'

const CODE = /^[A-Za-z0-9]{32}$/
const RERUN_TOKEN = /^[A-Za-z0-9_-]{16,64}$/

export const isShareCode = (code: unknown): code is string => typeof code === 'string' && CODE.test(code)
export const isRerunShareToken = (token: unknown): token is string => typeof token === 'string' && RERUN_TOKEN.test(token)

type Build = (service: string, token: string, workspace: string) => ServiceCall

export const readCardCall = (code: string): Build => (service, token, workspace) => serviceRequest(service, token, workspace, `/v1/shares/${code}`, 'GET')
export const deptsCall: Build = (service, token, workspace) => serviceRequest(service, token, workspace, '/v1/depts', 'GET')
export const addCall = (code: string, deptId: string): Build => (service, token, workspace) => serviceRequest(service, token, workspace, `/v1/shares/${code}/add`, 'POST', { deptId })
export const wrapCall = (rerunToken: string): Build => (service, token, workspace) => serviceRequest(service, token, workspace, '/v1/shares', 'POST', { token: rerunToken })

export function isSharedCopyPage(raw: string): boolean {
    try {
        const url = new URL(raw)
        return `${url.protocol}//${url.host}` === LOCAL_ORIGIN && url.pathname === CREW_SHARED_COPY_PAGE
    } catch {
        return false
    }
}
