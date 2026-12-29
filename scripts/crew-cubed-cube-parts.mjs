// [CREW-CUBED] The pictures of a custom cube (docs/crew-cubed/designs/custom-cubes.md) live in
// apps/crew-cubed-service/cube-parts and are copied to the apps, so all three draw the same cube.
//
//   node scripts/crew-cubed-cube-parts.mjs           copies
//   node scripts/crew-cubed-cube-parts.mjs --check   fails when a copy is missing, extra or different
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const FROM = join(ROOT, 'apps/crew-cubed-service/cube-parts')
const COPIES = ['apps/desktop-app/src/renderer/src/crew-cube/parts', 'apps/mobile/src/components/buddy/cube-parts'].map(path => join(ROOT, path))
const checking = process.argv.includes('--check')

const parts = readdirSync(FROM).filter(file => file.endsWith('.webp'))
const wrong = []
for (const copy of COPIES) {
    if (!checking) mkdirSync(copy, { recursive: true })
    for (const file of existsSync(copy) ? readdirSync(copy).filter(name => name.endsWith('.webp') && !parts.includes(name)) : []) {
        wrong.push(join(copy, file))
        if (!checking) rmSync(join(copy, file))
    }
    for (const file of parts) {
        const target = join(copy, file)
        if (existsSync(target) && readFileSync(target).equals(readFileSync(join(FROM, file)))) continue
        wrong.push(target)
        if (!checking) copyFileSync(join(FROM, file), target)
    }
}
// Metro only bundles a picture that is named in a require.
const PHONE_MAP = join(ROOT, 'apps/mobile/src/components/buddy/cube-parts/index.ts')
const phoneMap = `// [CREW-CUBED] Written by scripts/crew-cubed-cube-parts.mjs: do not edit.
import type { CubePart } from '@rerun/contracts'

type LimbPart = \`limb-\${'arm' | 'leg'}-\${'tint' | 'over'}\`

export const CUBE_PARTS: Record<CubePart | LimbPart, number> = {
${parts.map(file => `    '${file.replace(/\.webp$/, '')}': require('./${file}'),`).join('\n')}
}
`
if (!existsSync(PHONE_MAP) || readFileSync(PHONE_MAP, 'utf8') !== phoneMap) {
    wrong.push(PHONE_MAP)
    if (!checking) writeFileSync(PHONE_MAP, phoneMap)
}
if (checking && wrong.length > 0) {
    console.error(`Run node scripts/crew-cubed-cube-parts.mjs. Not the same as the service's:\n${wrong.join('\n')}`)
    process.exit(1)
}
console.log(checking ? 'The cube parts are the same everywhere.' : `${wrong.length} files changed.`)
