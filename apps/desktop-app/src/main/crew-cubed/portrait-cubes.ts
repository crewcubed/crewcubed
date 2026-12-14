// [CREW-CUBED] Cube portraits (docs/crew-cubed/cube-portraits.md). Added by Crew Cubed to its fork of
// Rerun (AGPL-3.0-only); not part of Rerun.
//
// What the hosted page's portrait part needs from the main process: the cube the dock shows for each
// coworker of the workspace, and the Chief of Staff's picture.

import { bestEffort, CUBE_SALT, cubeIndexOf } from '@rerun/contracts'
import { hashUnit } from '@rerun/ui/iso-grid/iso'
import { app, type WebContents } from 'electron'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { latestDockState, onDockState } from '../crew-blocks/data'
import { getMainWindow } from '../main-window'

let chiefPicture: string | null | undefined

function chiefOfStaffPicture(): string | null {
    if (chiefPicture !== undefined) return chiefPicture
    try {
        chiefPicture = `data:image/png;base64,${readFileSync(join(app.getAppPath(), 'resources', 'crew-cubed', 'chief.png')).toString('base64')}`
    } catch (error) {
        console.warn('[crew-cubed] Chief picture missing', error instanceof Error ? error.message : error)
        chiefPicture = null
    }
    return chiefPicture
}

export function coworkerCubes(): Record<string, number> {
    const cubes: Record<string, number> = {}
    for (const coworker of latestDockState()?.coworkers ?? []) cubes[coworker.id] = cubeIndexOf(coworker.look, hashUnit(coworker.id, CUBE_SALT))
    return cubes
}

export function tellPagePortraitCubes(contents: WebContents | undefined = getMainWindow()?.webContents): void {
    if (!contents || contents.isDestroyed()) return
    const script = `window.__crewCubedChief?.(${JSON.stringify(chiefOfStaffPicture())}); window.__crewCubedCoworkerCubes?.(${JSON.stringify(coworkerCubes())})`
    bestEffort(contents.executeJavaScript(script, true), 'crew-cubed portrait cubes')
}

onDockState(() => tellPagePortraitCubes())
