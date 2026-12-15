// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The sky behind the building in four phases by the local time, as the desktop's HQ/Sky.tsx. One timer
// waits for the next change and is cleared while Crew HQ is hidden; the change is a short cross-fade,
// none under reduced motion.

import { hqSky, type HqSkyPhase } from '@rerun/contracts'
import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { clockNow, hourOverride } from './clock'
import { City, Stars, SunAndClouds } from './Decor'

const PHASES: readonly HqSkyPhase[] = ['dawn', 'day', 'sunset', 'night']
const FADE_MS = 1200
const SKY_ART_WIDTH = 400

// The desktop's `.hq-sky-*` gradients (HQ/hq.css), top to bottom.
const GRADIENTS: Record<HqSkyPhase, readonly [string, number][]> = {
    dawn: [['#f3b99a', 0], ['#cfdcf2', 0.7]],
    day: [['#7fbcf0', 0], ['#dcefff', 0.75]],
    sunset: [['#6d5aa6', 0], ['#f2936a', 0.7], ['#f8c48a', 1]],
    night: [['#070d1f', 0], ['#1b2850', 0.8]],
}

export function useSkyPhase(hidden: boolean): HqSkyPhase {
    const override = hourOverride()
    const [tick, setTick] = useState(0)
    // Read again on each change, and when Crew HQ shows again after a while hidden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const sky = useMemo(() => hqSky(clockNow(override)), [override, hidden, tick])
    useEffect(() => {
        if (hidden || override !== null) return
        const timer = setTimeout(() => setTick(count => count + 1), Math.max(1000, sky.nextChange.getTime() - Date.now()))
        return () => clearTimeout(timer)
    }, [hidden, override, sky])
    return sky.phase
}

function Layer({ phase, current, reducedMotion }: { phase: HqSkyPhase; current: boolean; reducedMotion: boolean }) {
    const shown = useSharedValue(current ? 1 : 0)
    useEffect(() => {
        shown.set(reducedMotion ? (current ? 1 : 0) : withTiming(current ? 1 : 0, { duration: FADE_MS }))
    }, [shown, current, reducedMotion])
    const fade = useAnimatedStyle(() => ({ opacity: shown.get() }))
    const stops = GRADIENTS[phase]
    return (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fade]}>
            <Svg width="100%" height="100%" preserveAspectRatio="none">
                <Defs>
                    <LinearGradient id={`hq-sky-${phase}`} x1="0" y1="0" x2="0" y2="1">
                        {stops.map(([colour, offset]) => (
                            <Stop key={offset} offset={offset} stopColor={colour} />
                        ))}
                    </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill={`url(#hq-sky-${phase})`} />
            </Svg>
            <View style={[styles.art, phase === 'sunset' && { opacity: 0.6 }]}>{phase === 'night' ? <Stars width={SKY_ART_WIDTH} /> : <SunAndClouds width={SKY_ART_WIDTH} />}</View>
        </Animated.View>
    )
}

export function Sky({ phase, reducedMotion, width }: { phase: HqSkyPhase; reducedMotion: boolean; width: number }) {
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {PHASES.map(each => (
                <Layer key={each} phase={each} current={each === phase} reducedMotion={reducedMotion} />
            ))}
            <View style={styles.city}>
                <City width={width} dim={phase === 'night'} />
            </View>
        </View>
    )
}

const styles = StyleSheet.create({
    art: { position: 'absolute', top: 0, right: 0 },
    city: { position: 'absolute', left: 0, bottom: 0, height: 200, overflow: 'hidden' },
})
