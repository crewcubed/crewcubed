// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The face a widget shows for a coworker: the picture it wears, else its Crew Cubed cube agent, the same
// faces as in the app. Drawn into an SVG so the widgets keep their one way of saving a face (toDataURL):
// that also keeps it at the size the Live Activity can show (FACE_SIZE points, 192 px on a 3x iPhone).
import { useEffect, useState, type Ref } from 'react'
import type { ImageSourcePropType } from 'react-native'
import Svg, { Image as SvgImage } from 'react-native-svg'

import { useBuddyLookOf } from '@/components/buddy/looks'
import { cubeOf } from '@/components/buddy/cubes'
import type { BuddyLook } from '@/components/buddy/look'

// A picture that has not loaded by then is given up for the cube, which is in the app's bundle.
export const PICTURE_WAIT_MS = 4000

export function cubeFaceSource(agentId: string, look: BuddyLook, pictureFailed: boolean): ImageSourcePropType {
    return look.picture && !pictureFailed ? { uri: look.picture } : cubeOf(agentId, look).image
}

export function CubeFace({ agentId, size, svgRef, onReady }: { agentId: string; size: number; svgRef: Ref<Svg>; onReady: () => void }) {
    const look = useBuddyLookOf(agentId)
    const picture = look.picture
    const [failed, setFailed] = useState(false)
    const source = cubeFaceSource(agentId, look, failed)
    const remote = !!picture && !failed

    useEffect(() => {
        if (!remote) return
        const timer = setTimeout(() => setFailed(true), PICTURE_WAIT_MS)
        return () => clearTimeout(timer)
    }, [remote])

    return (
        <Svg ref={svgRef} width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <SvgImage href={source} x={0} y={0} width={size} height={size} preserveAspectRatio="xMidYMid meet" onLoad={onReady} />
        </Svg>
    )
}
