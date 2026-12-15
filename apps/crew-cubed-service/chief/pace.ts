// Is the workspace on pace for the month? One word, never a number (docs/crew-cubed/chief-powers.md,
// "Pace"). The thresholds are the console's: credit that lasts under 14 days is low.
export type Pace = 'onPace' | 'fastPace' | 'runsOutSoon' | 'notShown'

export const RUNS_OUT_SOON_DAYS = 7
export const FAST_PACE_DAYS = 14

export type PaceInput = {
    // The workspace's `usage` feature: off means its people do not see spend, so Chief says nothing either.
    usageShown: boolean
    // Credit we gave; false means the workspace runs on its own AI and our credit says nothing about it.
    creditGiven: boolean
    leftMicros: number
    // The hub's pace for this month, from getUsage.
    spentPerDayMicros: number
}

export function paceOf({ usageShown, creditGiven, leftMicros, spentPerDayMicros }: PaceInput): Pace {
    if (!usageShown || !creditGiven) return 'notShown'
    if (leftMicros <= 0) return 'runsOutSoon'
    if (spentPerDayMicros <= 0) return 'onPace'
    const runway = Math.floor(leftMicros / spentPerDayMicros)
    if (runway < RUNS_OUT_SOON_DAYS) return 'runsOutSoon'
    if (runway < FAST_PACE_DAYS) return 'fastPace'
    return 'onPace'
}

export const PACE_TEXTS: Record<Pace, string> = {
    onPace: 'The workspace is on pace for the month.',
    fastPace: 'The workspace is spending fast: at this pace its credit runs out within two weeks.',
    runsOutSoon: 'The workspace runs out of credit within a week at this pace. An admin sees the detail in the app.',
    notShown: 'Spend is not shown in this workspace.',
}
