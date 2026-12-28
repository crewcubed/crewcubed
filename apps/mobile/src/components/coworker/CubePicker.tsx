// [CREW-CUBED] Cube faces. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The cube agents to pick from (the 40, then Chief's), wrapped in rows that fit the screen. The Home
// Crew's cubes are offered where Butler leads; elsewhere only the one already worn shows.
import { Image, Pressable, View } from 'react-native'

import { isHomeCube } from '@rerun/contracts'

import { CUBES } from '@/components/buddy/cubes'
import { currentLeadKind } from '@/config/crew-cubed-lead'
import { useTheme } from '@/theme/theme'
import { radius, spacing } from '@/theme/tokens'

const TILE = 56

export function CubePicker({ picked, onPick, disabled }: { picked: number; onPick: (index: number) => void; disabled?: boolean }) {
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
        </View>
    )
}
