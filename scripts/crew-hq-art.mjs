#!/usr/bin/env node
// [CREW-CUBED] Crew HQ. Copies the desktop's room art into the phone app (docs/crew-cubed/crew-hq.md,
// step 5): the phone cannot read the desktop's files at run time. The WebP pictures are drawn at twice
// their size on screen, so each lands as `<name>@2x.webp` and React Native sizes it in points on its
// own. The cube body insets come along, and each cube's limb pictures (`art/limbs/<cube>/`) as they
// are, with `limbs.ts`, the static require map Metro needs to bundle them; the same for a cube's body
// art (`art/bodies/<cube>.webp`) and `bodies.ts`. `--check` fails when a copy is stale or missing.
//
//   node scripts/crew-hq-art.mjs [--check]
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DESKTOP = join(ROOT, 'apps/desktop-app/src/renderer/src/crew-blocks/hq')
const PHONE = join(ROOT, 'apps/mobile/src/components/hq/art')
const LIMB_PARTS = [['armL', 'arm-l'], ['armR', 'arm-r'], ['legL', 'leg-l'], ['legR', 'leg-r']]

// [CREW-CUBED] Home Base: the mansion's pictures come along the same way.
const SETS = ['corporate', 'mansion']
const picturesOf = (set) => readdirSync(join(DESKTOP, 'art', set)).filter((name) => name.endsWith('.webp'))
const pictures = SETS.flatMap((set) => picturesOf(set).map((name) => `${set}/${name}`))
const limbCubes = readdirSync(join(DESKTOP, 'art/limbs')).filter((name) => LIMB_PARTS.every(([, part]) => existsSync(join(DESKTOP, 'art/limbs', name, `${part}.webp`)))).sort()
const limbFiles = limbCubes.flatMap((cube) => LIMB_PARTS.map(([, part]) => `${cube}/${part}.webp`))
const bodyFiles = readdirSync(join(DESKTOP, 'art/bodies')).filter((name) => name.endsWith('.webp')).sort()
const pairs = [
    ...bodyFiles.map((file) => [join(DESKTOP, 'art/bodies', file), join(PHONE, 'bodies', file)]),
    ...pictures.map((name) => [join(DESKTOP, 'art', name), join(PHONE, name.replace(/\.webp$/, '@2x.webp'))]),
    ...limbFiles.map((file) => [join(DESKTOP, 'art/limbs', file), join(PHONE, 'limbs', file)]),
    [join(DESKTOP, 'cube-bodies.json'), join(PHONE, 'cube-bodies.json')],
]

const limbMap = [
    '// [CREW-CUBED] Crew HQ. Written by scripts/crew-hq-art.mjs from the desktop\'s art/limbs: do not edit.',
    '// Each cube\'s own arm and leg pictures, by lowercase cube name (and `chief`).',
    '',
    'export type HqLimbArt = { armL: number; armR: number; legL: number; legR: number }',
    '',
    'export const HQ_LIMB_ART: Record<string, HqLimbArt> = {',
    ...limbCubes.map((cube) => `    ${cube}: { ${LIMB_PARTS.map(([key, part]) => `${key}: require('./limbs/${cube}/${part}.webp')`).join(', ')} },`),
    '}',
    '',
].join('\n')
const LIMB_MAP_FILE = join(PHONE, 'limbs.ts')
const bodyMap = [
    '// [CREW-CUBED] Crew HQ. Written by scripts/crew-hq-art.mjs from the desktop\'s art/bodies: do not edit.',
    '// A cube\'s body art, by lowercase cube name: the body and what it wears, drawn whole.',
    '',
    'export const HQ_BODY_ART: Record<string, number> = {',
    ...bodyFiles.map((file) => `    ${file.replace(/\.webp$/, '')}: require('./bodies/${file}'),`),
    '}',
    '',
].join('\n')
const BODY_MAP_FILE = join(PHONE, 'bodies.ts')
const phoneBodyFiles = () => (existsSync(join(PHONE, 'bodies')) ? readdirSync(join(PHONE, 'bodies')) : [])

const phoneLimbFiles = () => (existsSync(join(PHONE, 'limbs')) ? readdirSync(join(PHONE, 'limbs')).flatMap((cube) => readdirSync(join(PHONE, 'limbs', cube)).map((part) => `${cube}/${part}`)) : [])

if (process.argv.includes('--check')) {
    const stale = pairs.filter(([from, to]) => !existsSync(to) || !readFileSync(from).equals(readFileSync(to)))
    const extra = [
        ...SETS.flatMap((set) => (existsSync(join(PHONE, set)) ? readdirSync(join(PHONE, set)).map((name) => `${set}/${name}`) : [])).filter((name) => !pictures.includes(name.replace('@2x.webp', '.webp'))),
        ...phoneLimbFiles().filter((file) => !limbFiles.includes(file)).map((file) => `limbs/${file}`),
        ...phoneBodyFiles().filter((file) => !bodyFiles.includes(file)).map((file) => `bodies/${file}`),
    ]
    const staleMaps = [[LIMB_MAP_FILE, limbMap], [BODY_MAP_FILE, bodyMap]].filter(([file, text]) => !existsSync(file) || readFileSync(file, 'utf8') !== text).map(([file]) => file)
    if (stale.length || extra.length || staleMaps.length) {
        console.error(`Crew HQ phone art is stale: ${[...stale.map(([, to]) => to), ...extra, ...staleMaps].join(', ')}. Run node scripts/crew-hq-art.mjs`)
        process.exit(1)
    }
    console.log(`Crew HQ phone art matches the desktop (${pictures.length} pictures, limbs for ${limbCubes.length} cubes)`)
} else {
    for (const dir of [...SETS, 'limbs', 'bodies']) rmSync(join(PHONE, dir), { recursive: true, force: true })
    for (const [, to] of pairs) mkdirSync(dirname(to), { recursive: true })
    for (const [from, to] of pairs) copyFileSync(from, to)
    writeFileSync(LIMB_MAP_FILE, limbMap)
    writeFileSync(BODY_MAP_FILE, bodyMap)
    console.log(`Copied ${pictures.length} pictures, limbs for ${limbCubes.length} cubes and cube-bodies.json into ${PHONE}`)
}
