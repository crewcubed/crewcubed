// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Seasonal hats (docs/crew-cubed/crew-hq.md, "Seasonal hats"): the season's painted hat on every
// character's head, while the customer keeps Seasonal themes on (the web app's switch, relayed by the
// main process in the window status). `?season=winter` (or new-year, st-patricks, none) shows one for
// captures whatever the date.
import { createContext, useContext } from 'react'
import { hqHatBox, hqHatOn, type HqSeason } from '@rerun/contracts'

const FILES = import.meta.glob<string>('./art/seasons/*.webp', { eager: true, query: '?url', import: 'default' })
const ART = (season: HqSeason) => FILES[`./art/seasons/${season}.webp`]
const SEASONS = new Set<string>(['winter', 'new-year', 'st-patricks'])

export function seasonOverride(search: string): HqSeason | 'none' | null {
    const raw = new URLSearchParams(search).get('season')
    if (raw === 'none') return 'none'
    return raw && SEASONS.has(raw) ? (raw as HqSeason) : null
}

export function hatFor(chosen: boolean, now: Date, override: HqSeason | 'none' | null): HqSeason | null {
    if (override === 'none') return null
    return override ?? hqHatOn(now, chosen)
}

export const HatContext = createContext<HqSeason | null>(null)

const PLAIN_BODY = { l: 18, r: 18, t: 5 }

export function Hat({ body, plain }: { body: { l: number; r: number; t: number }; plain: boolean }) {
    const season = useContext(HatContext)
    if (!season) return null
    const box = hqHatBox(season, plain ? PLAIN_BODY : body, { width: 1, height: 1 })
    return <img className="hq-hat" data-season={season} src={ART(season)} alt="" draggable={false} style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%`, transform: `rotate(${box.tilt}deg)` }} />
}
