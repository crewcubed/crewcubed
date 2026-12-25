// [CREW-CUBED] Every temporary folder the tests make goes in one folder, deleted when the run ends. Most of
// the tests are Rerun's and never delete theirs: they filled the disk of the Mac that runs them.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Kept short: some tests open a socket in their folder, and macOS allows a socket's path about 100 characters.
export default function setup() {
    const folder = mkdtempSync(join(tmpdir(), 'cc-'))
    for (const name of ['TMPDIR', 'TEMP', 'TMP']) process.env[name] = folder
    return () => rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
