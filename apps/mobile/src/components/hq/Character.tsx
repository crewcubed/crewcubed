// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// One Crew Member as a style B character on the phone (docs/crew-cubed/crew-hq.md, "Characters"), as the
// desktop's HQ/Character.tsx draws it: the cube's own picture clipped to its body, its own arm and leg
// pictures (shapes in its colour where it has none) turned by plain transforms, in the still pose of its status, with the status mark. A tap opens
// its chat. The rig's values are registered in the cast, where the driver moves them.

import { CUBE_HAND_REACH, cubeArmRoom, cubeLimbBox, customCubeArm, customCubeInHq, customCubeTorso, HQ_BUBBLE_GLYPHS, HQ_POSES, hqPoseFor, type CubeLimb, type CubeSides, type CustomCube, type HqPose, type HqStatus } from '@rerun/contracts'
import { Image } from 'expo-image'
import { memo, use, useEffect, useMemo } from 'react'
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming, type SharedValue } from 'react-native-reanimated'

import { CUBE_PARTS } from '@/components/buddy/cube-parts'
import { CubeLayers } from '@/components/buddy/CustomCube'
import { AppText } from '@/components/ui/AppText'
import { useTheme } from '@/theme/theme'

import type { HqFace } from './adapt'
import { HqCastContext, useHeld, type HqLimbValues, type HqRig } from './cast'
import { MarkIcon, PropIcon } from './Decor'
import { Hat } from './season'

export const CHARACTER_SIZE = 50
const S = CHARACTER_SIZE
const BACK_ROW_SCALE = 0.92
const PART_SCALE = customCubeInHq(S).scale
const GREYED_OPACITY = 0.6

// Where the right hand shows, in % of the character from the top (HQ/Character.tsx `handTop`).
export function handTop(angle: number): number {
    'worklet'
    return 42 + 28 * Math.cos((angle * Math.PI) / 180)
}

export function setPose(limbs: HqLimbValues, pose: HqPose) {
    const angles = HQ_POSES[pose]
    limbs.leftArm.set(angles.leftArm)
    limbs.rightArm.set(angles.rightArm)
    limbs.leftLeg.set(angles.leftLeg)
    limbs.rightLeg.set(angles.rightLeg)
    limbs.drop.set(angles.bodyDrop)
    limbs.tilt.set(angles.bodyTilt)
}

function useLimbs(pose: HqPose): HqLimbValues {
    const angles = HQ_POSES[pose]
    return {
        leftArm: useSharedValue(angles.leftArm),
        rightArm: useSharedValue(angles.rightArm),
        leftLeg: useSharedValue(angles.leftLeg),
        rightLeg: useSharedValue(angles.rightLeg),
        drop: useSharedValue(angles.bodyDrop),
        tilt: useSharedValue(angles.bodyTilt),
        swingLeftArm: useSharedValue(0),
        swingRightArm: useSharedValue(0),
        swingLeftLeg: useSharedValue(0),
        swingRightLeg: useSharedValue(0),
    }
}

// The values of one actor, registered under `id` while it is drawn.
export function useRig(id: string, base: { x: number; y: number }, pose: HqPose, hidden: boolean, rest: ((limbs: HqLimbValues) => void) | null): HqRig {
    const cast = use(HqCastContext)
    const x = useSharedValue(0)
    const y = useSharedValue(0)
    const lift = useSharedValue(0)
    const flip = useSharedValue(1)
    const opacity = useSharedValue(hidden ? 0 : 1)
    const mark = useSharedValue(1)
    const limbs = useLimbs(pose)
    const rig = useMemo<HqRig>(() => ({ base, x, y, lift, flip, opacity, limbs, mark, rest: rest && (() => rest(limbs)) }), [base, x, y, lift, flip, opacity, limbs, mark, rest])
    useEffect(() => cast?.register(id, rig), [cast, id, rig])
    return rig
}

// A cube's own limb picture where it has one, hung from its body (`sides`); a custom cube's is drawn from its parts, its
// right arm the left one mirrored, sleeve and all. Else a shape in its colour.
function Limb({ limb, angle, swing, style, colour, art, sides, custom }: { limb: CubeLimb; angle: SharedValue<number>; swing: SharedValue<number>; style: StyleProp<ViewStyle>; colour: string; art?: number; sides?: CubeSides; custom?: CustomCube }) {
    const turned = useAnimatedStyle(() => ({ transform: limbTransform(swing.get(), angle.get()) }))
    if (!sides) return <Animated.View pointerEvents="none" style={[styles.limb, style, { backgroundColor: colour }, turned]} />
    const { left, top, width, height, pivotX, pivotY } = cubeLimbBox(limb, sides)
    const isArm = limb === 'armL' || limb === 'armR'
    return (
        <Animated.View pointerEvents="none" style={[styles.limbArt, style, { left: left * S, right: undefined, top: top * S, width: width * S, height: height * S, transformOrigin: `${pivotX * 100}% ${pivotY * 100}%` }, turned]}>
            {art !== undefined ? (
                <Image source={art} contentFit="fill" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
            ) : isArm && custom ? (
                <View style={[StyleSheet.absoluteFill, limb === 'armR' && styles.mirrored]}>
                    <CubeLayers layers={customCubeArm(custom)} {...cubeArmRoom(PART_SCALE)} scale={PART_SCALE} />
                </View>
            ) : (
                <View style={StyleSheet.absoluteFill}>
                    <Image source={CUBE_PARTS['limb-leg-tint']} tintColor={colour} contentFit="fill" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
                    <Image source={CUBE_PARTS['limb-leg-over']} contentFit="fill" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
                </View>
            )}
        </Animated.View>
    )
}

function Body({ face }: { face: HqFace | null }) {
    if (!face) return <View pointerEvents="none" style={[styles.plain, { backgroundColor: '#2563eb' }]} />
    if (face.kind === 'upload') return <Image source={{ uri: face.source as string }} contentFit="cover" cachePolicy="memory-disk" style={[styles.upload, { borderColor: face.colour }]} accessibilityIgnoresInvertColors />
    if (face.custom)
        return (
            <View pointerEvents="none" style={styles.whole}>
                <CubeLayers layers={customCubeTorso(face.custom)} {...customCubeInHq(S)} />
            </View>
        )
    if (face.whole) return <Image pointerEvents="none" source={face.source} contentFit="contain" style={styles.whole} accessibilityIgnoresInvertColors />
    const { l, r, t } = face.body
    if (face.asDrawn) return <Image pointerEvents="none" source={{ uri: face.source as string }} contentFit="contain" cachePolicy="memory-disk" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
    const clip = { top: (t / 100) * S, right: ((r + 1) / 100) * S, bottom: 0.23 * S, left: ((l + 1) / 100) * S }
    return (
        <View pointerEvents="none" style={[styles.clip, clip]}>
            <Image source={typeof face.source === 'string' ? { uri: face.source } : face.source} contentFit="contain" cachePolicy={typeof face.source === 'string' ? 'memory-disk' : undefined} style={{ position: 'absolute', top: (-t / 100) * S, left: -clip.left, width: S, height: S }} accessibilityIgnoresInvertColors />
        </View>
    )
}

// Nothing in a rig is turned in 3D. With no perspective, a turn about the width (rotateX) looks exactly
// like a squash (scaleY by its cosine, negative past 90 degrees: the back seen upside down). But one 3D
// part made iOS sort the whole rig by depth, and the head and the hat, level with each other, came out
// head first: seated cubes, whose arms and legs are turned, wore the hat behind the head (Jason,
// 2026-12-16, twice). Drawn flat, the parts keep their order and the hat stays in front.
export function limbTransform(swing: number, angle: number) {
    'worklet'
    return [{ rotate: `${swing}deg` }, { scaleY: Math.cos((angle * Math.PI) / 180) }]
}

// The torso's drop (percent of the rig) and lean (degrees), flat: see limbTransform.
export function torsoTransform(drop: number, tilt: number) {
    'worklet'
    return [{ translateY: (drop / 100) * S }, { scaleY: Math.cos((tilt * Math.PI) / 180) }]
}

// The rig itself: legs, torso with arms, body and what it holds. Shared by Crew Members and the extras.
export function Figure({ rig, face, colour, armInset, greyed, cap, id }: { rig: HqRig; face: HqFace | null; colour: string; armInset: { l: number; r: number }; greyed: boolean; cap?: string; id: string }) {
    const held = useHeld(id)
    const limbs = rig.limbs as HqLimbValues
    const torso = useAnimatedStyle(() => ({ transform: torsoTransform(limbs.drop.get(), limbs.tilt.get()) }))
    const hand = useAnimatedStyle(() => ({ transform: [{ translateY: (handTop(limbs.rightArm.get()) / 100) * S - 8 }] }))
    const faded = greyed ? { opacity: GREYED_OPACITY } : null
    const art = face?.limbs
    const sides = face && (art || face.custom) ? face.body : undefined
    const handInset = armInset.r - 14 - (sides ? CUBE_HAND_REACH : 0)
    const jointed = !face?.asDrawn
    const leftArm = jointed && <Limb angle={limbs.leftArm} swing={limbs.swingLeftArm} colour={colour} limb="armL" art={art?.armL} sides={sides} custom={face?.custom} style={[styles.arm, { left: ((armInset.l - 4) / 100) * S }]} />
    const rightArm = jointed && <Limb angle={limbs.rightArm} swing={limbs.swingRightArm} colour={colour} limb="armR" art={art?.armR} sides={sides} custom={face?.custom} style={[styles.arm, { right: ((armInset.r - 4) / 100) * S }]} />
    return (
        <>
            {jointed && <Limb angle={limbs.leftLeg} swing={limbs.swingLeftLeg} colour={colour} limb="legL" art={art?.legL} sides={sides} style={[styles.leg, { left: 0.26 * S }, faded]} />}
            {jointed && <Limb angle={limbs.rightLeg} swing={limbs.swingRightLeg} colour={colour} limb="legR" art={art?.legR} sides={sides} style={[styles.leg, { right: 0.26 * S }, faded]} />}
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.torso, faded, torso]}>
                {sides ? rightArm : leftArm}
                <Body face={face} />
                {face && !(face.whole && face.body.t === 0) && <Hat body={face.body} upload={face.kind === 'upload'} size={S} />}
                {cap && <View pointerEvents="none" style={[styles.cap, { backgroundColor: cap }]} />}
                {held.back && (
                    <View pointerEvents="none" style={styles.back}>
                        <PropIcon prop={held.back} size={14} />
                    </View>
                )}
                {sides ? leftArm : rightArm}
                {held.hand && (
                    <Animated.View pointerEvents="none" style={[styles.hand, { right: (handInset / 100) * S }, hand]}>
                        <PropIcon prop={held.hand} size={16} />
                    </Animated.View>
                )}
            </Animated.View>
            {held.bubble && <Bubble key={held.bubble.key} glyph={HQ_BUBBLE_GLYPHS[held.bubble.glyph]} ms={held.bubble.ms} />}
        </>
    )
}

// Pops in, holds and fades in one finite animation, as the desktop's `hq-bubble-life`.
function Bubble({ glyph, ms }: { glyph: string; ms: number }) {
    const life = useSharedValue(0)
    useEffect(() => {
        life.set(withSequence(withTiming(1, { duration: ms * 0.12 }), withTiming(1, { duration: ms * 0.73 }), withTiming(0, { duration: ms * 0.15 })))
    }, [life, ms])
    const pop = useAnimatedStyle(() => ({ opacity: life.get(), transform: [{ scale: 0.4 + 0.6 * life.get() }] }))
    return (
        <Animated.View pointerEvents="none" style={[styles.bubble, pop]}>
            <AppText style={styles.glyph}>{glyph}</AppText>
        </Animated.View>
    )
}

type Props = { id: string; label: string; face: HqFace; status: HqStatus; x: number; y: number; back: boolean; onPick(id: string): void }

function CharacterView({ id, label, face, status, x, y, back, onPick }: Props) {
    const theme = useTheme()
    const look = hqPoseFor(status)
    const base = useMemo(() => ({ x, y }), [x, y])
    const rig = useRig(id, base, look.pose, false, useMemo(() => (limbs: HqLimbValues) => setPose(limbs, look.pose), [look.pose]))
    const held = useHeld(id)
    const limbs = rig.limbs as HqLimbValues

    useEffect(() => {
        if (!held.acting) setPose(limbs, look.pose)
    }, [limbs, look.pose, held.acting])

    const moved = useAnimatedStyle(() => ({ opacity: rig.opacity.get(), transform: [{ translateX: rig.x.get() }, { translateY: rig.y.get() + rig.lift.get() }, { scale: back ? BACK_ROW_SCALE : 1 }, { scaleX: rig.flip.get() }] }))
    const pulse = useAnimatedStyle(() => ({ transform: [{ scale: (rig.mark as SharedValue<number>).get() }] }))
    const markColour = look.mark === 'hand' ? theme.attention : look.mark === 'warning' ? theme.destructive : theme.mutedForeground

    return (
        <Animated.View style={[styles.character, { left: x - S / 2, top: y - S, zIndex: held.acting ? 6 : back ? 1 : 3 }, moved]}>
            <Pressable testID={`hq-character-${id}`} onPress={() => onPick(id)} accessibilityRole="button" accessibilityLabel={label} style={StyleSheet.absoluteFill}>
                <Figure id={id} rig={rig} face={face} colour={face.colour} armInset={face.body} greyed={look.greyed} />
                {look.drawing === 'smoke-puff' && (
                    <View pointerEvents="none" style={styles.smoke}>
                        <View style={[styles.puff, { width: 18, height: 12 }]} />
                        <View style={[styles.puff, { width: 12, height: 9, left: 9, top: -6 }]} />
                        <View style={[styles.puff, { width: 8, height: 6, left: 15, top: -11 }]} />
                    </View>
                )}
                {look.drawing === 'zzz' && <AppText style={[styles.zzz, { color: theme.mutedForeground }]}>Zzz</AppText>}
                {look.mark && (
                    <Animated.View pointerEvents="none" style={[styles.mark, { backgroundColor: markColour }, pulse]}>
                        <MarkIcon mark={look.mark} size={12} />
                    </Animated.View>
                )}
            </Pressable>
        </Animated.View>
    )
}

export const Character = memo(CharacterView)

const styles = StyleSheet.create({
    character: { position: 'absolute', width: S, height: S, transformOrigin: '50% 100%' },
    torso: { transformOrigin: '50% 100%' },
    limb: { position: 'absolute', borderRadius: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(0,0,0,0.25)' },
    arm: { top: 0.4 * S, width: 0.13 * S, height: 0.3 * S, transformOrigin: '50% 8%' },
    leg: { top: 0.76 * S, width: 0.17 * S, height: 0.22 * S, transformOrigin: '50% 5%', borderBottomLeftRadius: 5, borderBottomRightRadius: 5 },
    limbArt: { position: 'absolute' },
    mirrored: { transform: [{ scaleX: -1 }] },
    clip: { position: 'absolute', overflow: 'hidden', borderRadius: 6 },
    whole: { position: 'absolute', left: -0.25 * S, top: -0.5 * S, width: 1.5 * S, height: 1.5 * S },
    upload: { position: 'absolute', top: 0.06 * S, right: 0.18 * S, bottom: 0.24 * S, left: 0.18 * S, borderRadius: 10, borderWidth: 2 },
    plain: { position: 'absolute', top: 0.04 * S, right: 0.18 * S, bottom: 0.24 * S, left: 0.18 * S, borderRadius: 10 },
    cap: { position: 'absolute', top: 0.01 * S, left: 0.26 * S, width: 0.48 * S, height: 0.12 * S, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
    back: { position: 'absolute', top: 0.34 * S, left: S / 2 - 7, width: 14, height: 14 },
    hand: { position: 'absolute', top: 0, width: 16, height: 16 },
    bubble: { position: 'absolute', top: -30, left: S / 2 - 4, width: 28, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#ffffff', transformOrigin: '30% 120%' },
    glyph: { fontSize: 15, lineHeight: 18 },
    mark: { position: 'absolute', top: -4, right: 2, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    smoke: { position: 'absolute', top: -2, left: 8 },
    puff: { position: 'absolute', borderRadius: 9, backgroundColor: '#9ca3af', opacity: 0.85 },
    zzz: { position: 'absolute', top: -10, left: 2, fontSize: 11, lineHeight: 13, fontStyle: 'italic', fontWeight: '700' },
})
