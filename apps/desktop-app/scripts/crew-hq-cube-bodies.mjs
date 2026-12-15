// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Measures each shipped cube picture for Crew HQ's characters (style B, docs/crew-cubed/crew-hq.md):
// the box of its body, as insets in % of the picture, so the stage clips off the picture's own arms and
// held props, and the cube's colour for the drawn arms and legs; the same for the Chief of Staff's
// picture. Writes src/renderer/src/crew-blocks/hq/cube-bodies.json; `--check` fails when that file is stale.
//   node apps/desktop-app/scripts/crew-hq-cube-bodies.mjs [--check]

import { readFileSync, writeFileSync } from 'node:fs'
import { CUBE_NAMES } from '@rerun/contracts'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const DESKTOP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')
const CUBES_DIR = join(DESKTOP_DIR, 'resources/crew-cubed/cubes')
const CHIEF_OF_STAFF = join(DESKTOP_DIR, 'src/renderer/src/crew-blocks/chief.png')
const OUT = join(DESKTOP_DIR, 'src/renderer/src/crew-blocks/hq/cube-bodies.json')

const OPAQUE = 128
const hex = (channel) => Math.round(channel).toString(16).padStart(2, '0')
// The head sits above the arms: its sides are read on this band below the top edge, in % of the height.
const SIDE_BAND = [3, 12]

const round = (value) => Math.round(value * 10) / 10
// The legs are what the drawn limbs replace, so their colour is read there first: the most common hue
// among clearly coloured pixels (chrome joints, highlights, shadows and black shoes left out), its
// middle shade. A grey, white or black cube has too few coloured pixels: its middle grey is taken.
function colourOf(data, width, [fromY, toY]) {
    const coloured = new Map()
    const all = []
    for (let y = fromY; y <= toY; y++) {
        for (let x = 0; x < width; x++) {
            const at = (y * width + x) * 4
            if (data[at + 3] < OPAQUE) continue
            const rgb = [data[at], data[at + 1], data[at + 2]]
            const max = Math.max(...rgb)
            const min = Math.min(...rgb)
            const pixel = { rgb, value: max }
            all.push(pixel)
            if (max < 70 || (max - min) / max < 0.35) continue
            const [r, g, b] = rgb
            const hue = max === r ? ((g - b) / (max - min) + 6) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4
            const bin = Math.floor(hue * 4)
            coloured.set(bin, [...(coloured.get(bin) ?? []), pixel])
        }
    }
    if (all.length === 0) return null
    const best = [...coloured.values()].sort((a, b) => b.length - a.length)[0]
    const pick = best && best.length * 6 >= all.length ? best : all
    const middle = [...pick].sort((a, b) => a.value - b.value)[Math.floor(pick.length / 2)].rgb
    return `#${middle.map(hex).join('')}`
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

async function measure(file) {
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const { width, height } = info
    const alpha = (x, y) => data[(y * width + x) * 4 + 3]
    const rowCover = (y) => {
        let count = 0
        for (let x = 0; x < width; x++) if (alpha(x, y) >= OPAQUE) count++
        return count
    }
    let top = 0
    while (top < height && rowCover(top) < width * 0.3) top++
    const lefts = []
    const rights = []
    const centre = Math.floor(width / 2)
    for (let y = top + Math.round((SIDE_BAND[0] / 100) * height); y <= top + Math.round((SIDE_BAND[1] / 100) * height); y++) {
        if (alpha(centre, y) < OPAQUE) continue
        let left = centre
        while (left > 0 && alpha(left - 1, y) >= OPAQUE) left--
        let right = centre
        while (right < width - 1 && alpha(right + 1, y) >= OPAQUE) right++
        lefts.push(left)
        rights.push(width - 1 - right)
    }
    const l = median(lefts)
    const r = median(rights)
    const colour = colourOf(data, width, [Math.round(height * 0.8), Math.round(height * 0.97)]) ?? colourOf(data, width, [top, Math.round(height * 0.7)]) ?? '#8a8f99'
    return { l: round((l / width) * 100), r: round((r / width) * 100), t: round((top / height) * 100), colour }
}

const cubes = {}
for (const name of CUBE_NAMES) cubes[name] = await measure(join(CUBES_DIR, `${name.toLowerCase()}.png`))
const chiefOfStaff = await measure(CHIEF_OF_STAFF)
const all = Object.values(cubes)
const fallback = { l: median(all.map((cube) => cube.l)), r: median(all.map((cube) => cube.r)), t: median(all.map((cube) => cube.t)) }
const lines = Object.entries(cubes).map(([name, cube]) => `  ${JSON.stringify(name)}: ${JSON.stringify(cube)}`)
const text = `{\n "fallback": ${JSON.stringify(fallback)},\n "chiefOfStaff": ${JSON.stringify(chiefOfStaff)},\n "cubes": {\n${lines.join(',\n')}\n }\n}\n`

if (process.argv.includes('--check')) {
    const current = readFileSync(OUT, 'utf8')
    if (current !== text) {
        console.error('cube-bodies.json is stale: run node apps/desktop-app/scripts/crew-hq-cube-bodies.mjs')
        process.exit(1)
    }
    console.log('cube-bodies.json is current')
} else {
    writeFileSync(OUT, text)
    console.log(`wrote ${CUBE_NAMES.length} cubes to ${OUT}`)
}
