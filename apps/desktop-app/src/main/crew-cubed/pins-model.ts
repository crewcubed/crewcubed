// [CREW-CUBED] Pins that follow the person (docs/crew-cubed/conversation-order.md, step 4). Added by
// Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

import { chiefIdOf, cleanPins, COWORKER_DOCK_FOREMAN_ID, PINS_MAX, type CoworkerDockCoworker } from '@rerun/contracts'

export type PinChange = { kind: 'pin'; id: string } | { kind: 'unpin'; id: string } | { kind: 'order'; ids: string[] }

// One change applied on top of the stored list, so a change made while another device saved can be
// applied again on the newer list. An order keeps the ids it does not name, after the named ones.
export function applyPinChange(pins: readonly string[], change: PinChange): string[] {
    if (change.kind === 'pin') return pins.includes(change.id) ? [...pins] : cleanPins([...pins, change.id]).slice(0, PINS_MAX)
    if (change.kind === 'unpin') return pins.filter(id => id !== change.id)
    const named = change.ids.filter(id => pins.includes(id))
    return cleanPins([...named, ...pins.filter(id => !named.includes(id))])
}

export type PinStripRow = { id: string; name: string; chief: boolean }

// What the strip shows: Chief first, then the pins this workspace has, in their order. A pin of a Crew
// Member this device does not list stays stored but is not drawn.
export function pinnedRows(coworkers: readonly CoworkerDockCoworker[], pins: readonly string[]): PinStripRow[] {
    const listed = coworkers.filter(coworker => coworker.id !== COWORKER_DOCK_FOREMAN_ID)
    const chiefId = chiefIdOf(listed)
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
