// [CREW-CUBED] A cube of the customer's own, made from parts (docs/crew-cubed/designs/custom-cubes.md). Added by Crew
// Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { CUBE_PART_BOXES, cubeColorAt, CUSTOM_CUBE_CLOTHES_GROUPS, CUSTOM_CUBE_COLOR_NAMES, CUSTOM_CUBE_COLORS, CUSTOM_CUBE_FACES, CUSTOM_CUBE_HATS, CUSTOM_CUBE_HELD, CUSTOM_CUBE_TEXTURES, drawableCubeColor, randomCustomCube, type CubePart, type CustomCube as Cube } from '@rerun/contracts'
import { Image } from 'expo-image'
import { useId, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { useTranslations } from 'use-intl'

import { CUBE_PARTS } from '@/components/buddy/cube-parts'
import { CustomCube } from '@/components/buddy/CustomCube'
import { AppText } from '@/components/ui/AppText'
import { Icon } from '@/components/ui/Icon'
import { PillButton } from '@/components/ui/PillButton'
import * as Haptics from '@/lib/haptics'
import { useTheme } from '@/theme/theme'
import { radius, spacing } from '@/theme/tokens'

const TILE = 60
const SWATCH = 40
const STRIP = 32
// The cube's own screen, the same in both themes.
const SCREEN = '#0a0a0c'
const CLOTHES_GROUPS = ['womens', 'mens', 'anyones'] as const
const HUES = Array.from({ length: 13 }, (_, at) => at / 12)

type CubeMakerProps = {
    cube: Cube
    onChange: (cube: Cube) => void
    onSave: () => void
    saveLabel: string
    saving?: boolean
}

export function CubeMaker({ cube, onChange, onSave, saveLabel, saving = false }: CubeMakerProps) {
    const theme = useTheme()
    const t = useTranslations('mobileCubeMaker.maker')
    const pick = (change: Partial<Cube>) => {
        Haptics.selectionAsync()
        onChange({ ...cube, ...change })
    }
    return (
        <View pointerEvents={saving ? 'none' : 'auto'} style={{ gap: spacing.lg }}>
            <View accessible accessibilityLabel={t('cube')} style={{ alignItems: 'center' }}>
                <CustomCube cube={cube} size={200} />
            </View>
            <PillButton variant="secondary" label={t('surprise')} icon={<Icon name="dices" size={18} color={theme.foreground} />} onPress={() => pick(randomCustomCube())} />

            <Row title={t('rows.color')}>
                {CUSTOM_CUBE_COLORS.map(color => (
                    <Choice key={color} label={CUSTOM_CUBE_COLOR_NAMES[color]} selected={cube.color === color} onPress={() => pick({ color })} round size={SWATCH}>
                        <View style={{ width: SWATCH - 10, height: SWATCH - 10, borderRadius: SWATCH, backgroundColor: color, borderWidth: 1, borderColor: theme.border }} />
                    </Choice>
                ))}
            </Row>
            <HueStrip label={t('anyColor')} onPick={color => onChange({ ...cube, color })} />

            <Row title={t('rows.texture')}>
                <None label={t('none')} selected={cube.texture === null} onPress={() => pick({ texture: null })} />
                {CUSTOM_CUBE_TEXTURES.map(texture => (
                    <Choice key={texture} testID={`part-${texture}`} label={t(`parts.${texture}`)} selected={cube.texture === texture} onPress={() => pick({ texture })}>
                        <Part part={`swatch-${texture}`} />
                    </Choice>
                ))}
            </Row>
            <Row title={t('rows.face')}>
                {CUSTOM_CUBE_FACES.map(face => (
                    <Choice key={face} testID={`part-${face}`} label={t(`parts.${face}`)} selected={cube.face === face} onPress={() => pick({ face })} dark>
                        <Part part={`face-${face}`} />
                    </Choice>
                ))}
            </Row>
            <Row title={t('rows.hat')}>
                <None label={t('none')} selected={cube.hat === null} onPress={() => pick({ hat: null })} />
                {CUSTOM_CUBE_HATS.map(hat => (
                    <Choice key={hat} testID={`part-${hat}`} label={t(`parts.${hat}`)} selected={cube.hat === hat} onPress={() => pick({ hat })}>
                        <Part part={`hat-${hat}`} />
                    </Choice>
                ))}
            </Row>
            {CLOTHES_GROUPS.map(group => (
                <Row key={group} title={t(`rows.${group}`)}>
                    <None label={t('none')} selected={cube.clothes === null} onPress={() => pick({ clothes: null })} />
                    {CUSTOM_CUBE_CLOTHES_GROUPS[group].map(clothes => (
                        <Choice key={clothes} testID={`part-${clothes}`} label={t(`parts.${clothes}`)} selected={cube.clothes === clothes} onPress={() => pick({ clothes })}>
                            <Part part={`wear-${clothes}`} />
                        </Choice>
                    ))}
                </Row>
            ))}
            <Row title={t('rows.held')}>
                <None label={t('none')} selected={cube.held === null} onPress={() => pick({ held: null })} />
                {CUSTOM_CUBE_HELD.map(held => (
                    <Choice key={held} testID={`part-${held}`} label={t(`parts.${held}`)} selected={cube.held === held} onPress={() => pick({ held })}>
                        <Part part={`hold-${held}`} />
                    </Choice>
                ))}
            </Row>
            <PillButton label={saveLabel} onPress={onSave} loading={saving} />
        </View>
    )
}

function Row({ title, children }: { title: string; children: ReactNode }) {
    return (
        <View style={{ gap: spacing.sm }}>
            <AppText variant="callout" tone="muted" accessibilityRole="header">
                {title}
            </AppText>
            {/* To the edges of the sheet, so the last tile shows cut and the row says it goes on. */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing.lg }} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}>
                {children}
            </ScrollView>
        </View>
    )
}

type ChoiceProps = { label: string; selected: boolean; onPress: () => void; children: ReactNode; size?: number; round?: boolean; dark?: boolean; testID?: string }

function Choice({ label, selected, onPress, children, size = TILE, round, dark, testID }: ChoiceProps) {
    const theme = useTheme()
    return (
        <Pressable
            testID={testID}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            hitSlop={2}
            onPress={onPress}
            style={({ pressed }) => ({ width: size, height: size, borderRadius: round ? size : radius.md, borderCurve: 'continuous', borderWidth: 2, borderColor: selected ? theme.primary : 'transparent', backgroundColor: dark || round ? 'transparent' : theme.card, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
        >
            {dark ? <View style={{ width: size - 10, height: size - 10, borderRadius: radius.md - 4, borderCurve: 'continuous', backgroundColor: SCREEN, alignItems: 'center', justifyContent: 'center' }}>{children}</View> : children}
        </Pressable>
    )
}

function None({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
    const theme = useTheme()
    return (
        <Choice label={label} selected={selected} onPress={onPress}>
            <Icon name="x" size={20} color={theme.mutedForeground} />
        </Choice>
    )
}

function Part({ part }: { part: CubePart }) {
    const [, , width, height] = CUBE_PART_BOXES[part]
    const scale = (TILE - 14) / Math.max(width, height)
    return <Image source={CUBE_PARTS[part]} contentFit="contain" style={{ width: width * scale, height: height * scale }} accessibilityIgnoresInvertColors />
}

// Every color of the wheel in a strip: the cube follows the finger.
function HueStrip({ label, onPick }: { label: string; onPick: (color: string) => void }) {
    const gradient = `hue-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
    const theme = useTheme()
    const [width, setWidth] = useState(0)
    const [hue, setHue] = useState<number | null>(null)
    const at = (x: number) => {
        if (width === 0) return
        const picked = Math.min(1, Math.max(0, x / width))
        setHue(picked)
        onPick(drawableCubeColor(cubeColorAt(picked)))
    }
    // Sideways only: a finger that starts here to scroll the sheet still scrolls it.
    const drag = Gesture.Pan().runOnJS(true).activeOffsetX([-4, 4]).failOffsetY([-12, 12]).onUpdate(event => at(event.x))
    const tap = Gesture.Tap().runOnJS(true).onEnd(event => at(event.x))
    const step = (by: number) => {
        const next = ((hue ?? 0) + by + 1) % 1
        setHue(next)
        onPick(drawableCubeColor(cubeColorAt(next)))
    }
    return (
        <GestureDetector gesture={Gesture.Race(drag, tap)}>
            <View testID="hue-strip" accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={event => step(event.nativeEvent.actionName === 'increment' ? 1 / 24 : -1 / 24)} onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ height: STRIP, borderRadius: STRIP / 2, overflow: 'hidden' }}>
                <Svg width="100%" height={STRIP}>
                    <Defs>
                        <LinearGradient id={gradient} x1="0" y1="0" x2="1" y2="0">
                            {HUES.map(stop => (
                                <Stop key={stop} offset={stop} stopColor={cubeColorAt(stop)} />
                            ))}
                        </LinearGradient>
                    </Defs>
                    <Rect width="100%" height={STRIP} fill={`url(#${gradient})`} />
                </Svg>
                {hue !== null && <View pointerEvents="none" style={{ position: 'absolute', top: 2, left: Math.min(width - STRIP + 2, Math.max(2, hue * width - STRIP / 2 + 2)), width: STRIP - 4, height: STRIP - 4, borderRadius: STRIP, borderWidth: 3, borderColor: '#ffffff', backgroundColor: cubeColorAt(hue), boxShadow: `0 1px 4px ${theme.border}` }} />}
            </View>
        </GestureDetector>
    )
}
