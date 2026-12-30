// [CREW-CUBED] Cube faces. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The cube agents to pick from (the 40, then Chief's), wrapped in rows that fit the screen. The Home
// Crew's cubes are offered where Butler leads; elsewhere only the one already worn shows.
import { Image, Pressable, View } from 'react-native'

import { isHomeCube } from '@rerun/contracts'
import { useTranslations } from 'use-intl'

import { CUBES } from '@/components/buddy/cubes'
import { AppText } from '@/components/ui/AppText'
import { currentLeadKind } from '@/config/crew-cubed-lead'
import { Icon } from '@/components/ui/Icon'
import { useTheme } from '@/theme/theme'
import { radius, spacing } from '@/theme/tokens'

const TILE = 56

type CubePickerProps = {
    // Null while a cube of the customer's own is worn.
    picked: number | null
    onPick: (index: number) => void
    onMake?: () => void
    disabled?: boolean
}

export function CubePicker({ picked, onPick, onMake, disabled }: CubePickerProps) {
    const t = useTranslations('mobileCubeMaker.maker')
    const theme = useTheme()
    const home = currentLeadKind() === 'butler'
    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm }}>
            {CUBES.map((cube, index) => {
                if (isHomeCube(index) && !home && index !== picked) return null
                const selected = index === picked
                return (
                    <Pressable
                        key={cube.name}
                        testID={`cube-${cube.name}`}
                        accessibilityRole="button"
                        accessibilityLabel={cube.name}
                        accessibilityState={{ selected, disabled }}
                        disabled={disabled}
                        onPress={() => onPick(index)}
                        style={({ pressed }) => ({
                            width: TILE,
                            height: TILE,
                            borderRadius: radius.md,
                            borderCurve: 'continuous',
                            borderWidth: 2,
                            borderColor: selected ? theme.primary : 'transparent',
                            backgroundColor: selected ? theme.card : 'transparent',
                            alignItems: 'center',
                            justifyContent: 'center',
                            opacity: pressed ? 0.6 : 1,
                        })}
                    >
                        <Image source={cube.image} style={{ width: TILE - 10, height: TILE - 10 }} resizeMode="contain" />
                    </Pressable>
                )
            })}
            {onMake && (
                <Pressable
                    testID="cube-make"
                    accessibilityRole="button"
                    accessibilityLabel={t('open')}
                    accessibilityState={{ selected: picked === null, disabled }}
                    disabled={disabled}
                    onPress={onMake}
                    style={({ pressed }) => ({ flexDirection: 'row', gap: spacing.sm, height: TILE, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderCurve: 'continuous', borderWidth: 2, borderColor: picked === null ? theme.primary : theme.border, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
                >
                    <Icon name="paintbrush" size={18} color={theme.foreground} />
                    <AppText variant="callout">{t('open')}</AppText>
                </Pressable>
            )}
        </View>
    )
}
