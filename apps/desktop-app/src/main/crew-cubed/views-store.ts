// [CREW-CUBED] Two views. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The views file on this computer, apart from Rerun's settings so a sync never touches it.

import { app } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanViews, EMPTY_VIEWS, type ViewsFile } from '../../shared/crew-blocks/views'

const FILE_NAME = 'crew-cubed-views.json'

let known: ViewsFile | null = null

export function readViews(): ViewsFile {
    if (known) return known
    try {
        known = cleanViews(JSON.parse(readFileSync(join(app.getPath('userData'), FILE_NAME), 'utf8')))
    } catch {
        known = EMPTY_VIEWS
    }
    return known
}

export function writeViews(next: ViewsFile): void {
    known = cleanViews(next)
    try {
        writeFileSync(join(app.getPath('userData'), FILE_NAME), JSON.stringify(known))
    } catch (error) {
        console.error('[crew-cubed] views not saved:', error)
    }
}
