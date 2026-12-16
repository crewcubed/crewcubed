// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Seasonal hats on the phone (docs/crew-cubed/crew-hq.md, "Seasonal hats"), as the desktop's
// HQ/season.tsx: the season's painted hat on every character's head while the customer keeps Seasonal
// themes on (Rerun's holiday theme switch in Preferences, renamed). In a development build the
// `/crew-hq-demo` route's `season` shows one whatever the date.
import { hqHatBox, hqHatOn, type HqSeason } from '@rerun/contracts'
import { Image } from 'expo-image'
import { createContext, use } from 'react'
import { StyleSheet } from 'react-native'

import { useHolidayThemeChoice } from '@/components/festive/holiday-theme'

const ART: Record<HqSeason, number> = {
    winter: require('./art/seasons/winter.webp'),
    'new-year': require('./art/seasons/new-year.webp'),
    'st-patricks': require('./art/seasons/st-patricks.webp'),
}
const SEASONS = new Set<string>(Object.keys(ART))

let devSeason: HqSeason | 'none' | null = null
export function setDevSeason(season: string | undefined) {
    if (__DEV__) devSeason = season === 'none' ? 'none' : season && SEASONS.has(season) ? (season as HqSeason) : null
}

export function hatFor(chosen: boolean, now: Date, override: HqSeason | 'none' | null): HqSeason | null {
    if (override === 'none') return null
    return override ?? hqHatOn(now, chosen)
}

export function useHqHat(): HqSeason | null {
    const [chosen] = useHolidayThemeChoice()
    return hatFor(chosen, new Date(), __DEV__ ? devSeason : null)
}

export const HatContext = createContext<HqSeason | null>(null)

const UPLOAD_BODY = { l: 18, r: 18, t: 6 }

export function Hat({ body, upload, size }: { body: { l: number; r: number; t: number }; upload: boolean; size: number }) {
    const season = use(HatContext)
    if (!season) return null
    const box = hqHatBox(season, upload ? UPLOAD_BODY : body, { width: 1, height: 1 })
    return (
        <Image
            testID={`hq-hat-${season}`}
            source={ART[season]}
            contentFit="contain"
            pointerEvents="none"
            style={[styles.hat, { left: (box.left / 100) * size, top: (box.top / 100) * size, width: (box.width / 100) * size, height: (box.height / 100) * size, transform: [{ rotate: `${box.tilt}deg` }] }]}
        />
    )
}

// zIndex sets the layer's depth on iOS: a torso that leans while working turns in 3D, and the hat, level
// with the head, was drawn behind it (seated cubes, 2026-12-15).
const styles = StyleSheet.create({ hat: { position: 'absolute', transformOrigin: '50% 90%', zIndex: 1 } })
