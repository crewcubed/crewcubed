// [CREW-CUBED] Cube faces. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The cube agent a coworker without a picture wears, as a data: URL (the local pages' CSP allows no
// other image), read from the PNGs packed beside the tray icons: the one saved in its look (picked
// on the phone, or set from its template card), else the one hashed from its id, the same cube the phone shows.

import { CUBE_NAMES, CUBE_SALT, cubeIndexOf, type CoworkerLook } from '@rerun/contracts'
import { hashUnit } from '@rerun/ui/iso-grid/iso'
import { app } from 'electron'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const cubes = new Map<number, string | null>()

function cubeAt(index: number): string | null {
    if (!cubes.has(index)) {
        try {
            const file = join(app.getAppPath(), 'resources', 'crew-cubed', 'cubes', `${CUBE_NAMES[index].toLowerCase()}.png`)
            cubes.set(index, `data:image/png;base64,${readFileSync(file).toString('base64')}`)
        } catch (err) {
            console.warn('[crew-cubed] cube picture missing', CUBE_NAMES[index], err instanceof Error ? err.message : err)
            cubes.set(index, null)
        }
    }
    return cubes.get(index) ?? null
}

type CubeLook = Partial<Pick<CoworkerLook, 'eyes' | 'mouth' | 'material'>> | null | undefined

export function cubeIndexFor(agentId: string, look: CubeLook): number {
    return cubeIndexOf(look, hashUnit(agentId, CUBE_SALT))
}

export function cubePicture(agentId: string, look: CubeLook): string | null {
    return cubeAt(cubeIndexFor(agentId, look))
}

// Every cube, in CUBE_NAMES order, for the template cards the hosted page draws.
export function allCubePictures(): (string | null)[] {
    return CUBE_NAMES.map((_, index) => cubeAt(index))
}
