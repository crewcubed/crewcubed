// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What scenes move that is not part of the set's art, as the desktop's HQ/Props.tsx: the extras (the
// courier and the delivery person, the balls, the bin, the elevator car), hidden until the driver
// places them, and the still things on a desk. All hidden from screen readers.

import { hqExtraActor, type HqExtra, type HqProp } from '@rerun/contracts'
import { Image } from 'expo-image'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'

import { CAR_HEIGHT, CAR_WIDTH, DESK_ART } from './art'
import { CHARACTER_SIZE, Figure, useRig } from './Character'
import { PropIcon, type HqThing } from './Decor'
import type { HqRig } from './cast'

const ORIGIN = { x: 0, y: 0 }
const STAND = 'stand' as const

function useMoved(rig: HqRig) {
    return useAnimatedStyle(() => ({ opacity: rig.opacity.get(), transform: [{ translateX: rig.x.get() }, { translateY: rig.y.get() + rig.lift.get() }, { scaleX: rig.flip.get() }] }))
}

function Walker({ extra, colour, cap }: { extra: 'courier' | 'delivery'; colour: string; cap: string }) {
    const id = hqExtraActor(extra)
    const rig = useRig(id, ORIGIN, STAND, true, null)
    const moved = useMoved(rig)
    return (
        <Animated.View pointerEvents="none" style={[styles.extra, { left: -CHARACTER_SIZE / 2, top: -CHARACTER_SIZE, width: CHARACTER_SIZE, height: CHARACTER_SIZE }, moved]}>
            <Figure id={id} rig={rig} face={null} colour={colour} armInset={{ l: 18, r: 18 }} greyed={false} cap={cap} />
        </Animated.View>
    )
}

function Thing({ extra, thing, size }: { extra: HqExtra; thing: HqThing; size: number }) {
    const rig = useRig(hqExtraActor(extra), ORIGIN, STAND, true, null)
    const moved = useMoved(rig)
    return (
        <Animated.View pointerEvents="none" style={[styles.extra, { left: -size / 2, top: -size, width: size, height: size }, moved]}>
            <PropIcon prop={thing} size={size} />
        </Animated.View>
    )
}

function Car() {
    const rig = useRig('extra:car', ORIGIN, STAND, true, null)
    const moved = useMoved(rig)
    return (
        <Animated.View pointerEvents="none" style={[styles.extra, { left: -CAR_WIDTH / 2, top: -CAR_HEIGHT, width: CAR_WIDTH, height: CAR_HEIGHT, zIndex: 5 }, moved]}>
            <Image source={DESK_ART.car} contentFit="fill" style={StyleSheet.absoluteFill} />
        </Animated.View>
    )
}

export function Extras() {
    return (
        <>
            <Car />
            <Walker extra="courier" colour="#2563eb" cap="#1e3a8a" />
            <Walker extra="delivery" colour="#b45309" cap="#78350f" />
            <Thing extra="ball" thing="ball" size={8} />
            <Thing extra="basketball" thing="basketball" size={12} />
            <Thing extra="paper" thing="paper-ball" size={8} />
            <Thing extra="bin" thing="bin" size={16} />
            <Thing extra="plane" thing="paper-plane" size={16} />
        </>
    )
}

export function DeskItem({ prop, x, y }: { prop: HqProp; x: number; y: number }) {
    return (
        <View pointerEvents="none" style={[styles.still, { left: x - 22, top: y - 44, width: 14, height: 14, zIndex: 5 }]}>
            <PropIcon prop={prop} size={14} />
        </View>
    )
}

export function DeskFolder({ x, y }: { x: number; y: number }) {
    return (
        <View pointerEvents="none" style={[styles.still, { left: x + 6, top: y - 46, width: 16, height: 16, zIndex: 4 }]}>
            <PropIcon prop="folder" size={16} />
        </View>
    )
}

const styles = StyleSheet.create({
    extra: { position: 'absolute', zIndex: 6, transformOrigin: '50% 100%' },
    still: { position: 'absolute' },
})
