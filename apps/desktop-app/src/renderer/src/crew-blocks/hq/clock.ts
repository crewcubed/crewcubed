// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The time the sky follows: the real time, or the hour of `?hour=` (0 to 23) for repeatable captures.

export function hourOverride(search: string): number | null {
    const raw = new URLSearchParams(search).get('hour')
    if (raw === null || !/^\d{1,2}$/.test(raw)) return null
    const hour = Number(raw)
    return hour <= 23 ? hour : null
}

export function clockNow(override: number | null, real: Date = new Date()): Date {
    if (override === null) return real
    const at = new Date(real)
    at.setHours(override, 30, 0, 0)
    return at
}
