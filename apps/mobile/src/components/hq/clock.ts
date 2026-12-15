// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The time the sky follows: the real time, or in a development build an hour set for repeatable
// captures (the `/crew-hq-demo` route's `hour`). A release build always reads the real time.

let devHour: number | null = null

export function setDevHour(hour: number | null) {
    if (__DEV__) devHour = hour !== null && Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : null
}

export function hourOverride(): number | null {
    return __DEV__ ? devHour : null
}

export function clockNow(override: number | null, real: Date = new Date()): Date {
    if (override === null) return real
    const at = new Date(real)
    at.setHours(override, 30, 0, 0)
    return at
}
