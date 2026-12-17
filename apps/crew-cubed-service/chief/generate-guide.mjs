// Rewrites app-guide.generated.ts from skills/crew-cubed-app-guide.md, so the service ships the guide without
// reading a file at run time. Run with `pnpm chief:guide`. The test fails when the two differ, and when the
// guide changed without a new version in guide-versions.json (docs/crew-cubed/app-guide.md, decision 6).
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const markdown = readFileSync(new URL('./skills/crew-cubed-app-guide.md', import.meta.url), 'utf8')
const versionsUrl = new URL('./guide-versions.json', import.meta.url)
const versions = JSON.parse(readFileSync(versionsUrl, 'utf8'))
const sha256 = createHash('sha256').update(markdown).digest('hex')
const latest = Math.max(0, ...Object.keys(versions).map(Number))
if (versions[latest] !== sha256) {
    versions[latest + 1] = sha256
    writeFileSync(versionsUrl, `${JSON.stringify(versions, null, 4)}\n`)
}
writeFileSync(new URL('./app-guide.generated.ts', import.meta.url), `// Written by chief/generate-guide.mjs from skills/crew-cubed-app-guide.md. Do not edit.\nexport const APP_GUIDE_MARKDOWN = ${JSON.stringify(markdown)}\n`)
