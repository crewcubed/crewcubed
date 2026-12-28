// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// Our Chief's gold star (crew-cubed-chief.ts), the same on the desktop: a badge on the corner of his
// picture, and a star before his name. He keeps it whatever a workspace renames him or however it
// changes his picture. "Chief" is his role's name in every language, so it is not translated.
import { Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { CHIEF_STAR, CHIEF_STAR_COLOUR, leadLabel } from '@rerun/contracts'

import { currentLeadKind } from '@/config/crew-cubed-lead'

import { useTheme } from '@/theme/theme'

export const CHIEF_STAR_LABEL = 'Chief'

// What a screen reader says for the lead: the name, and "Chief" (or "Butler", in a Personal workspace) after a name
// of a workspace's own.
export function chiefLabel(name: string): string {
    const label = leadLabel(currentLeadKind())
    return name.trim().toLowerCase() === label.toLowerCase() ? name : `${name} (${label})`
}

// Placed by the caller (absolute, on the picture's corner); `size` is the disc's width.
export function ChiefStarBadge({ size = 16, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
    const theme = useTheme()
    return (
        <View
            testID="chief-star"
            // Drawn only: the name beside it, or the button it sits on, says "Chief" (chiefLabel).
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            pointerEvents="none"
            style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: CHIEF_STAR_COLOUR, borderWidth: 2, borderColor: theme.background }, style]}
        >
            <Text allowFontScaling={false} style={{ color: '#fff', fontSize: Math.round(size * 0.6), lineHeight: Math.round(size * 0.72), textAlign: 'center' }}>
                {CHIEF_STAR}
            </Text>
        </View>
    )
}

// Inside the Text that holds the name, before it.
export function ChiefStarText() {
    return <Text accessibilityElementsHidden importantForAccessibility="no" style={{ color: CHIEF_STAR_COLOUR }}>{`${CHIEF_STAR} `}</Text>
}
