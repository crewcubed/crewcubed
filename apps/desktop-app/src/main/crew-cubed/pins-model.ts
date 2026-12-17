// [CREW-CUBED] Pins that follow the person (docs/crew-cubed/conversation-order.md, step 4). Added by
// Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

import { chiefIdOf, COWORKER_DOCK_FOREMAN_ID, type CoworkerDockCoworker } from '@rerun/contracts'

export type PinStripRow = { id: string; name: string; chief: boolean }

// What the strip shows: Chief first, then the pins this workspace has, in their order. A pin of a Crew
// Member this device does not list stays stored but is not drawn.
// `knownChief`: chief-identity.ts's id for the workspace, so a renamed Chief keeps his place.
export function pinnedRows(coworkers: readonly CoworkerDockCoworker[], pins: readonly string[], knownChief: string | null = null): PinStripRow[] {
    const listed = coworkers.filter(coworker => coworker.id !== COWORKER_DOCK_FOREMAN_ID)
    const chiefId = chiefIdOf(listed, knownChief)
    const byId = new Map(listed.map(coworker => [coworker.id, coworker]))
    const chief = chiefId ? byId.get(chiefId) : undefined
    const rows: PinStripRow[] = chief ? [{ id: chief.id, name: chief.name, chief: true }] : []
    for (const id of pins) {
        const coworker = byId.get(id)
        if (coworker && id !== chiefId) rows.push({ id, name: coworker.name, chief: false })
    }
    return rows
}

// The Supabase session the hub keeps in its `sb-<project>-auth-token` cookie, split into `.0`, `.1`…
// when long, its value optionally `base64-` + base64url JSON. Null when there is none or it is unreadable.
export function accessTokenOf(cookies: readonly { name: string; value: string }[]): string | null {
    const parts = cookies
        .map(cookie => ({ cookie, match: cookie.name.match(/^sb-[a-z0-9]+-auth-token(?:\.(\d+))?$/) }))
        .filter((entry): entry is { cookie: { name: string; value: string }; match: RegExpMatchArray } => entry.match !== null)
        .sort((a, b) => Number(a.match[1] ?? 0) - Number(b.match[1] ?? 0))
    if (!parts.length) return null
    let raw = parts.map(part => part.cookie.value).join('')
    try {
        raw = decodeURIComponent(raw)
        const json = raw.startsWith('base64-') ? Buffer.from(raw.slice('base64-'.length), 'base64url').toString('utf8') : raw
        const token = (JSON.parse(json) as { access_token?: unknown }).access_token
        return typeof token === 'string' && token ? token : null
    } catch {
        return null
    }
}

// The service that keeps pins answers Crew Cubed's own hub; another hub has none unless named.
export function pinsServiceFor(hubOrigin: string, configured: string | undefined): string | null {
    if (configured) return configured.replace(/\/+$/, '')
    return hubOrigin === 'https://app.crewcubed.com' ? 'https://service.crewcubed.com' : null
}
