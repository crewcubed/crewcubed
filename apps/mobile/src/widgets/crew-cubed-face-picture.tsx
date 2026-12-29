// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Rerun's FacePicture for a CubeFace: the same drawing saved to a file, once the picture it shows has loaded.
import type { File } from 'expo-file-system'
import { useCallback, useEffect, useRef, useState } from 'react'
import type Svg from 'react-native-svg'

import { CubeFace, PICTURE_WAIT_MS } from './CubeFace'
import { exportSizeOf, FACE_SETTLE_MS } from './FacePicture'

type CubeFacePictureProps = { agentId: string; file: File; size: number; onSaved: () => void; onDone: (uri: string) => void }

export function CubeFacePicture({ agentId, file, size, onSaved, onDone }: CubeFacePictureProps) {
    const svg = useRef<Svg>(null)
    const callbacks = useRef({ onSaved, onDone })
    useEffect(() => {
        callbacks.current = { onSaved, onDone }
    })
    const [loaded, setLoaded] = useState(false)
    const ready = useCallback(() => setLoaded(true), [])
    // Saved anyway after the longest wait, so a picture that never says it loaded cannot hold the widgets back.
    useEffect(() => {
        const timer = setTimeout(ready, PICTURE_WAIT_MS + FACE_SETTLE_MS)
        return () => clearTimeout(timer)
    }, [ready])
    useEffect(() => {
        if (!loaded) return
        const timer = setTimeout(() => {
            const drawing = svg.current
            if (!drawing) return callbacks.current.onDone(file.uri)
            const exported = exportSizeOf(size)
            drawing.toDataURL(
                base64 => {
                    file.write(base64, { encoding: 'base64' })
                        .then(() => callbacks.current.onSaved())
                        .catch(error => console.warn('[widgets] a face was not saved', error))
                        .finally(() => callbacks.current.onDone(file.uri))
                },
                { width: exported, height: exported }
            )
        }, FACE_SETTLE_MS)
        return () => clearTimeout(timer)
    }, [loaded, file, size])
    return <CubeFace agentId={agentId} size={size} svgRef={svg} onReady={ready} />
}
