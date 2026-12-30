// [CREW-CUBED] Local shell pages. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The rules of the local Quick Ask, notch island and coworker dock, without Electron, so they are
// unit tested: which server gets them, who Chief is, what the island may answer on the spot.

import { chiefIdOf, COWORKER_DOCK_FOREMAN_ID, COWORKER_DOCK_PATH, isUuid, NOTCH_ISLAND_PATH, pendingApprovals, pendingQuestions, type CoworkerDockState, type PendingHitl } from '@rerun/contracts'
import { CREW_SHELL_PAGES, type CrewShellPage, type IslandAsk } from '../../../shared/crew-shell/channels'
import { LOCAL_ORIGIN, originOf, parseUrl } from '../../url-policy'
import { pictureAddress } from '../../crew-blocks/pictures'

const CREW_CUBED_DOMAIN = 'crewcubed.com'

// The hub serves its own Quick Ask, island and dock only on Rerun's domain: an organization's brand
// (or Crew Cubed's domain, before the page has said which brand it wears) gets the shell's. `override`
// is CREW_CUBED_LOCAL_SHELL, for a developer.
export function wantsLocalShell(origin: string, underBrand: boolean, override: string | undefined): boolean {
    if (override === '1') return true
    if (override === '0') return false
    if (underBrand) return true
    const host = parseUrl(origin)?.hostname ?? ''
    return host === CREW_CUBED_DOMAIN || host.endsWith(`.${CREW_CUBED_DOMAIN}`)
}

export function crewShellPageUrl(page: CrewShellPage): string {
    return `${LOCAL_ORIGIN}${CREW_SHELL_PAGES[page]}`
}

export function isCrewShellUrl(raw: string, page: CrewShellPage): boolean {
    const url = parseUrl(raw)
    return !!url && originOf(url) === LOCAL_ORIGIN && url.pathname === CREW_SHELL_PAGES[page]
}

// Our own page standing in for one the dock or the island would load from the hub.
export function isCrewShellPageOf(raw: string, hubPath: string): boolean {
    if (hubPath === COWORKER_DOCK_PATH) return isCrewShellUrl(raw, 'dock')
    return hubPath === NOTCH_ISLAND_PATH && isCrewShellUrl(raw, 'island')
}

// Crew Cubed's lead coworker, Chief, whatever he is called now: the same rule as Crew HQ's top floor.
// `knownChief`: chief-identity.ts's id for the workspace.
export function chiefOf(state: CoworkerDockState, knownChief: string | null = null): { id: string; name: string } | null {
    const chiefId = chiefIdOf(state?.coworkers.filter((coworker) => coworker.id !== COWORKER_DOCK_FOREMAN_ID) ?? [], knownChief)
    const chief = state?.coworkers.find((coworker) => coworker.id === chiefId)
    return chief ? { id: chief.id, name: chief.name } : null
}

// The dock's workspace key is the workspace's id; anything else sends no header and the hub takes
// the member's own workspace.
export function workspaceIdOf(state: CoworkerDockState): string | null {
    const key = state?.workspaceKey
    return key && /^\d+$/.test(key) ? key : null
}

export function conversationPath(sessionId: string, action: 'messages' | 'reply'): string | null {
    return isUuid(sessionId) ? `/api/v1/conversations/${encodeURIComponent(sessionId)}/${action}` : null
}

// The island's shortcuts stop at four options; a longer list, several questions, a choice of many,
// a secret or a spend are answered in the app.
const OPTIONS_MAX = 4

export type ReadRequest = { ask: IslandAsk; toolCallId: string | null; options: readonly string[] }

const OPEN_IN_APP: ReadRequest = { ask: { kind: 'open' }, toolCallId: null, options: [] }

export function requestOf(pending: PendingHitl | null): ReadRequest {
    if (pending?.kind === 'approval') {
        const text = pendingApprovals(pending.input)
            .map((item) => item.action)
            .join('\n')
        return { ask: { kind: 'approval', text }, toolCallId: pending.toolCallId, options: [] }
    }
    if (pending?.kind === 'question') {
        const questions = pendingQuestions(pending.input)
        const [question] = questions
        if (questions.length !== 1 || question.multiple || question.options.length === 0 || question.options.length > OPTIONS_MAX) return OPEN_IN_APP
        const options = question.options.map((option) => option.label)
        return { ask: { kind: 'question', text: question.question, options }, toolCallId: pending.toolCallId, options }
    }
    return OPEN_IN_APP
}

export type ReplyBody = { action: 'approve' | 'deny'; toolCallId: string } | { action: 'reply'; toolCallId: string; text: string }

// `allow` / `deny` for an approval, an option's label for a question: only what was read before.
export function replyBodyOf(request: ReadRequest, answer: string): ReplyBody | null {
    if (!request.toolCallId) return null
    if (request.ask.kind === 'approval') {
        if (answer === 'allow') return { action: 'approve', toolCallId: request.toolCallId }
        if (answer === 'deny') return { action: 'deny', toolCallId: request.toolCallId }
        return null
    }
    if (request.ask.kind === 'question' && request.options.includes(answer)) return { action: 'reply', toolCallId: request.toolCallId, text: answer }
    return null
}

// Each coworker's picture address on the published crew, made absolute against the hub; a coworker
// whose look has no picture (or an address the hub could not have given) is left out.
export function pictureAddressesOf(state: CoworkerDockState, hubOrigin: string): Map<string, string> {
    const addresses = new Map<string, string>()
    for (const coworker of state?.coworkers ?? []) {
        // Field by field, as Crew HQ reads it: a look field added to the hub after this build
        // fails the whole look's schema, and must not take the picture with it.
        const look: unknown = coworker.look
        const image = look && typeof look === 'object' ? (look as Record<string, unknown>).image : null
        const url = image && typeof image === 'object' ? (image as Record<string, unknown>).url : null
        const address = pictureAddress(typeof url === 'string' ? url.slice(0, 2000) : null, hubOrigin)
        if (address) addresses.set(coworker.id, address)
    }
    return addresses
}
