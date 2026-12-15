// [CREW-CUBED] New Dept. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The empty Crew HQ Dept. room the New Dept. screen shows (new-dept-script.ts), as a data: URL: the
// hosted page takes no file URL from the app.
import { app } from 'electron'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

let room: string | null | undefined

export function deptRoomPicture(): string | null {
    if (room !== undefined) return room
    try {
        room = `data:image/webp;base64,${readFileSync(join(app.getAppPath(), 'resources', 'crew-cubed', 'hq', 'dept-room.webp')).toString('base64')}`
    } catch (error) {
        console.warn('[crew-cubed] Dept. room picture missing', error instanceof Error ? error.message : error)
        room = null
    }
    return room
}
