#!/usr/bin/env node
// [CREW-CUBED] Crew HQ. Copies the desktop's room art into the phone app (docs/crew-cubed/crew-hq.md,
// step 5): the phone cannot read the desktop's files at run time. The WebP pictures are drawn at twice
// their size on screen, so each lands as `<name>@2x.webp` and React Native sizes it in points on its
// own. The cube body insets come along. `--check` fails when a copy is stale or missing.
//
//   node scripts/crew-hq-art.mjs [--check]
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DESKTOP = join(ROOT, 'apps/desktop-app/src/renderer/src/crew-blocks/hq')
const PHONE = join(ROOT, 'apps/mobile/src/components/hq/art')

const pictures = readdirSync(join(DESKTOP, 'art/corporate')).filter((name) => name.endsWith('.webp'))
const pairs = [
    ...pictures.map((name) => [join(DESKTOP, 'art/corporate', name), join(PHONE, 'corporate', name.replace(/\.webp$/, '@2x.webp'))]),
    [join(DESKTOP, 'cube-bodies.json'), join(PHONE, 'cube-bodies.json')],
]

if (process.argv.includes('--check')) {
    const stale = pairs.filter(([from, to]) => !existsSync(to) || !readFileSync(from).equals(readFileSync(to)))
    const extra = readdirSync(join(PHONE, 'corporate')).filter((name) => !pictures.includes(name.replace('@2x.webp', '.webp')))
    if (stale.length || extra.length) {
        console.error(`Crew HQ phone art is stale: ${[...stale.map(([, to]) => to), ...extra].join(', ')}. Run node scripts/crew-hq-art.mjs`)
        process.exit(1)
    }
    console.log(`Crew HQ phone art matches the desktop (${pictures.length} pictures)`)
} else {
    rmSync(join(PHONE, 'corporate'), { recursive: true, force: true })
    mkdirSync(join(PHONE, 'corporate'), { recursive: true })
    for (const [from, to] of pairs) copyFileSync(from, to)
    console.log(`Copied ${pictures.length} pictures and cube-bodies.json into ${PHONE}`)
}
