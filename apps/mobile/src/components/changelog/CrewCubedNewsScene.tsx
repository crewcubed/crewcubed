// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The picture of an announcement: our cubes, as on the desktop, never the hub's own (docs/crew-cubed/whats-new.md).
import { newsCubes, type WhatsNewEntry } from '@rerun/contracts'
import { Image } from 'expo-image'
import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'

import { CUBES } from '@/components/buddy/cubes'
import { currentLeadKind } from '@/config/crew-cubed-lead'

const imageOf = (name: string) => CUBES.find(cube => cube.name === name)?.image

export function CrewCubedNewsScene({ entry }: { entry: WhatsNewEntry }) {
    const [size, setSize] = useState({ width: 0, height: 0 })
    const least = Math.min(size.width, size.height)
    const side = least * 0.46
    const middle = least * 0.64
    const lead = currentLeadKind() === 'butler' ? 'Butler' : 'Chief'
    const [front, left, right] = newsCubes(entry.title, entry.body).map(name => (name === 'Chief' ? lead : name))
    const standing = [
        { name: left, size: side, left: size.width * 0.03, bottom: size.height / 2 - least * 0.14 },
        { name: right, size: side, left: size.width * 0.97 - side, bottom: size.height / 2 - least * 0.14 },
        { name: front, size: middle, left: (size.width - middle) / 2, bottom: size.height / 2 - least * 0.38 },
    ]
    return (
        <View testID="news-scene" style={{ flex: 1 }} onLayout={event => setSize(event.nativeEvent.layout)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg width="100%" height="100%" style={{ position: 'absolute' }}>
                <Defs>
                    <RadialGradient id="news" cx="50%" cy="40%" r="75%">
                        <Stop offset="0" stopColor="#3a34d6" />
                        <Stop offset="0.48" stopColor="#1a1770" />
                        <Stop offset="1" stopColor="#0b0a35" />
                    </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#news)" />
            </Svg>
            {least > 0 && standing.map(cube => <Image key={cube.name} source={imageOf(cube.name)} contentFit="contain" style={{ position: 'absolute', width: cube.size, height: cube.size, left: cube.left, bottom: cube.bottom }} />)}
        </View>
    )
}
