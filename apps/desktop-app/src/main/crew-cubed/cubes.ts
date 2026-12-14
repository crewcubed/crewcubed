// [CREW-CUBED] Cube faces. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The cube agent a coworker without a picture wears, as a data: URL (the local pages' CSP allows no
// other image), read from the PNGs packed beside the tray icons: the one picked for it on the phone
// and saved in its look, else the one hashed from its id, the same cube the phone shows.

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

export function cubePicture(agentId: string, look: Partial<Pick<CoworkerLook, 'eyes' | 'mouth' | 'material'>> | null | undefined): string | null {
    return cubeAt(cubeIndexOf(look, hashUnit(agentId, CUBE_SALT)))
}
