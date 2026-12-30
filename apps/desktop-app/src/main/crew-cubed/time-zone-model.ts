// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// When the app asks for a workspace's time zone, and its words (docs/crew-cubed/designs/check-in-time-zone.md).
import { isRecord, personsTimeZone } from '@rerun/contracts'

const ASK_AGAIN_MS = 7 * 24 * 60 * 60 * 1000

export type ZoneAsks = Record<string, number>

export function cleanAsks(raw: unknown): ZoneAsks {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, number] => /^\d+$/.test(entry[0]) && typeof entry[1] === 'number'))
}

export const mayAsk = (asks: ZoneAsks, workspaceId: string, now: number): boolean => now - (asks[workspaceId] ?? -Infinity) >= ASK_AGAIN_MS

const recordOf = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {})

// Our own team works in a customer's workspace as an admin, and is listed there without a role: the zone is never theirs to give.
export function isOwnAdmin(me: unknown, members: unknown): boolean {
    const id = recordOf(recordOf(me).user).id
    return typeof id === 'string' && Array.isArray(members) && members.some((member) => recordOf(member).id === id && recordOf(member).role === 'admin')
}

// The hub writes the workspace's zone on every Crew Member. Undefined when the answer does not say.
export function zoneOfAgent(view: unknown): string | null | undefined {
    const { timezone } = recordOf(recordOf(recordOf(view).detail).config)
    return timezone === null || typeof timezone === 'string' ? timezone : undefined
}

const placeOf = (zone: string) => (zone.split('/').at(-1) ?? zone).replaceAll('_', ' ')

export type ZoneQuestion = { zone: string; message: string; detail: string; buttons: [string, string] }

export function zoneQuestion(sent: string, workspaceName: string | null, now: Date): ZoneQuestion | null {
    const zone = personsTimeZone(sent)
    if (!zone) return null
    const nine = new Date(now)
    nine.setUTCHours(9, 0, 0, 0)
    const theirs = new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' }).format(nine)
    const example = theirs.startsWith('9:00') && theirs.endsWith('AM') ? '' : ` A 9:00 AM reminder would reach you at ${theirs}.`
    return {
        zone,
        message: `Set your crew to ${placeOf(zone)} time?`,
        detail: `${workspaceName ?? 'This workspace'} has no time zone yet, so your Crew Members go by UTC.${example} Reminders and schedules you already have keep their times. You can change this in Settings, under General.`,
        buttons: [`Use ${placeOf(zone)} Time`, 'Not Now'],
    }
}

export const ZONE_BY_HAND = { message: 'Pick your time zone here', detail: 'Choose it under Time Zone, then press Save.', buttons: ['OK'] }
