// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The sky by the device's local time: dawn 05:00, day 08:00, sunset 17:00, night 20:00. The time is
// given; nothing here reads the clock.

export type HqSkyPhase = 'dawn' | 'day' | 'sunset' | 'night'

const STARTS: readonly { hour: number; phase: HqSkyPhase }[] = [
    { hour: 5, phase: 'dawn' },
    { hour: 8, phase: 'day' },
    { hour: 17, phase: 'sunset' },
    { hour: 20, phase: 'night' },
]

export function hqSky(at: Date): { phase: HqSkyPhase; nextChange: Date } {
    const hour = at.getHours()
    const current = [...STARTS].reverse().find((start) => start.hour <= hour) ?? STARTS[STARTS.length - 1]
    const next = STARTS.find((start) => start.hour > hour)
    const nextChange = next
        ? new Date(at.getFullYear(), at.getMonth(), at.getDate(), next.hour)
        : new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1, STARTS[0].hour)
    return { phase: current.phase, nextChange }
}
