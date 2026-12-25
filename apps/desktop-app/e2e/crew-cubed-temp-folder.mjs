// [CREW-CUBED] A temporary folder for a script that opens the app, deleted when the script ends. One run of
// the app leaves about 10 MB of browser data in its folder.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export function temporaryFolder(prefix) {
    const folder = mkdtempSync(join(tmpdir(), prefix))
    process.on('exit', () => rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }))
    return folder
}
