// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { useEffect, useState } from 'react'
import { hqCubeArt, type HqCubeArt } from './art'

const NONE: ReadonlyMap<string, HqCubeArt> = new Map()

// The pictures of the custom cubes worn, by code. One already drawn stays while a new one is.
export function useCustomCubes(agents: readonly { customCube?: string | null }[] | undefined): ReadonlyMap<string, HqCubeArt> {
    const codes = [...new Set((agents ?? []).flatMap(agent => agent.customCube ?? []))].sort()
    const key = codes.join('|')
    const [drawn, setDrawn] = useState(NONE)
    useEffect(() => {
        let live = true
        for (const code of key ? key.split('|') : []) {
            hqCubeArt(code)
                .then(art => live && art && setDrawn(before => (before.get(code) === art ? before : new Map(before).set(code, art))))
                .catch(error => console.warn('[crew-cubed] a custom cube could not be drawn:', error))
        }
        return () => {
            live = false
        }
    }, [key])
    return drawn
}
