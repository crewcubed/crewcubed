// [CREW-CUBED] A cube the customer made, stacked from its parts (docs/crew-cubed/designs/custom-cubes.md). Added by Crew
// Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { CUBE_PART_BOXES, customCubeFrame, customCubeLayers, type CubeLayer, type CustomCube as Cube } from '@rerun/contracts'
import { Image } from 'expo-image'
import { useState } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'

import { CUBE_PARTS } from './cube-parts'

type CubeLayersProps = {
    layers: readonly CubeLayer[]
    // Where the parts' own square lands in the view that holds them.
    x: number
    y: number
    scale: number
}

// Shown once every picture is there: a cube is never seen half dressed.
export function CubeLayers({ layers, x, y, scale }: CubeLayersProps) {
    const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set())
    // The same part may be there twice, the second time only its near side (`from`).
    const keyOf = (at: number) => `${at}-${layers[at]?.part}`
    const [whole, setWhole] = useState(false)
    if (!whole && layers.every((_, at) => loaded.has(keyOf(at)))) setWhole(true)
    return (
        <View pointerEvents="none" testID={whole ? 'cube-layers' : 'cube-layers-loading'} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: whole ? 1 : 0 }}>
            {layers.map(({ part, tint, from }, at) => {
                const [left, top, width, height] = CUBE_PART_BOXES[part]
                const cutLeft = Math.max(0, (from?.x ?? left) - left) * scale
                const cutTop = Math.max(0, (from?.y ?? top) - top) * scale
                const image = <Image source={CUBE_PARTS[part]} tintColor={tint} contentFit="fill" onLoad={() => setLoaded(before => (before.has(keyOf(at)) ? before : new Set(before).add(keyOf(at))))} style={{ position: 'absolute', left: -cutLeft, top: -cutTop, width: width * scale, height: height * scale }} accessibilityIgnoresInvertColors />
                return (
                    <View key={keyOf(at)} style={{ position: 'absolute', overflow: 'hidden', left: x + left * scale + cutLeft, top: y + top * scale + cutTop, width: Math.max(0, width * scale - cutLeft), height: Math.max(0, height * scale - cutTop) }}>
                        {image}
                    </View>
                )
            })}
        </View>
    )
}

export function CustomCube({ cube, size, style }: { cube: Cube; size: number; style?: StyleProp<ViewStyle> }) {
    const frame = customCubeFrame(cube)
    const scale = size / frame.side
    return (
        <View pointerEvents="none" testID="custom-cube" style={[{ width: size, height: size }, style]}>
            <CubeLayers layers={customCubeLayers(cube)} x={-frame.x * scale} y={-frame.y * scale} scale={scale} />
        </View>
    )
}
