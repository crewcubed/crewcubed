import type { WhatsNewEntry } from '@rerun/contracts'
import { View } from 'react-native'

import { useTheme } from '@/theme/theme'
import { radius } from '@/theme/tokens'

import { CrewCubedNewsScene } from './CrewCubedNewsScene' // [CREW-CUBED] our cubes

type Format = 'banner' | 'portrait'

const RATIO: Record<Format, number> = { banner: 16 / 9, portrait: 5 / 6 }

// [CREW-CUBED] The frame of the hub's picture, with our cubes in it (docs/crew-cubed/whats-new.md).
export function WhatsNewVisual({ entry, format, rounded = true }: { entry: WhatsNewEntry; format: Format; rounded?: boolean }) {
    const theme = useTheme()
    return (
        <View style={{ aspectRatio: RATIO[format], overflow: 'hidden', borderRadius: rounded ? radius.md : 0, borderCurve: 'continuous', backgroundColor: theme.muted }}>
            <CrewCubedNewsScene entry={entry} />
        </View>
    )
}
