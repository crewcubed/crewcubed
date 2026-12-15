// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Seasonal themes (docs/crew-cubed/crew-hq.md, "Seasonal hats"): on the days of a season every cube and
// Chief in Crew HQ wears that season's hat, on both apps, unless the customer switched Seasonal themes
// off. The switch is Rerun's holiday theme switch, renamed (Jason, 2026-12-15: "Share Rerun's switch"),
// stored as `rerun.holiday-theme` = 'off'. More seasons are added as their dates come near.

export type HqSeason = 'winter' | 'new-year' | 'st-patricks'

// Month 1-12 and day, both ends included, by the date where the customer is. A season may run past the
// new year (`from` later than `to`). New Year ends with Rerun's holiday season, on the 6th of January.
export const HQ_SEASONS: readonly { id: HqSeason; from: readonly [number, number]; to: readonly [number, number] }[] = [
    { id: 'winter', from: [12, 1], to: [12, 30] },
    { id: 'new-year', from: [12, 31], to: [1, 6] },
    { id: 'st-patricks', from: [3, 10], to: [3, 17] },
]

const dayOf = (month: number, day: number) => month * 100 + day

export function hqSeasonOn(date: Date): HqSeason | null {
    const today = dayOf(date.getMonth() + 1, date.getDate())
    for (const season of HQ_SEASONS) {
        const from = dayOf(...season.from)
        const to = dayOf(...season.to)
        if (from <= to ? today >= from && today <= to : today >= from || today <= to) return season.id
    }
    return null
}

// How each painted hat sits on a cube's head: `width` as a share of the body's width, `sink` the share of
// the hat's own height that covers the top of the head, `tilt` in degrees (positive to the right).
// `aspect` is the art's height over its width (art/seasons/<id>.webp, 160 px on its longer side).
export const HQ_SEASON_HATS: Readonly<Record<HqSeason, { width: number; sink: number; tilt: number; aspect: number }>> = {
    winter: { width: 1.05, sink: 0.42, tilt: -8, aspect: 123 / 160 },
    'new-year': { width: 0.5, sink: 0.12, tilt: 10, aspect: 160 / 97 },
    'st-patricks': { width: 0.9, sink: 0.22, tilt: -6, aspect: 148 / 160 },
}

// The customer's choice: on unless switched off (the value Rerun stores, `rerun.holiday-theme`).
export const HQ_SEASONAL_THEMES_KEY = 'rerun.holiday-theme'
export const hqSeasonalThemesOn = (stored: string | null | undefined) => stored !== 'off'

// The hat to wear now, or none.
export const hqHatOn = (date: Date, chosen: boolean): HqSeason | null => (chosen ? hqSeasonOn(date) : null)

// Where a hat goes on a character, in % of the character's box, from the body's box (`l`, `r`, `t`, in %
// of the picture as cube-bodies.json measures them) and the character's width and height.
export function hqHatBox(season: HqSeason, body: { l: number; r: number; t: number }, size: { width: number; height: number }) {
    const hat = HQ_SEASON_HATS[season]
    const bodyWidth = 100 - body.l - body.r
    const width = bodyWidth * hat.width
    const height = ((width * size.width) / size.height) * hat.aspect
    return { left: body.l + (bodyWidth - width) / 2, top: body.t - height * (1 - hat.sink), width, height, tilt: hat.tilt }
}
