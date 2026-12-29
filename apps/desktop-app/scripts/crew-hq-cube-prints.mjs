// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Makes the print of each shipped cube picture that has none yet (docs/crew-cubed/crew-hq.md, answer 19):
// the picture cropped to its figure and drawn 16 px on white, in Chrome, exactly as hq/libraryCubes.ts
// reads a library picture. Prints already in art/cube-prints.json are kept; `--check` fails when a cube
// has none, or when Chrome no longer draws an old print the same.
//   node apps/desktop-app/scripts/crew-hq-cube-prints.mjs [--check]

import { readFileSync, writeFileSync } from 'node:fs'
import { CUBE_NAMES } from '@rerun/contracts'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const DESKTOP_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')
const CUBES_DIR = join(DESKTOP_DIR, 'resources/crew-cubed/cubes')
const OUT = join(DESKTOP_DIR, 'src/renderer/src/crew-blocks/hq/art/cube-prints.json')
const DRIFT = 2

const stored = JSON.parse(readFileSync(OUT, 'utf8'))
const names = CUBE_NAMES.map((name) => name.toLowerCase())
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
const printOf = (name) =>
    page.evaluate(
        async ({ src, size }) => {
            const image = new Image()
            image.src = src
            await image.decode()
            const { naturalWidth: width, naturalHeight: height } = image
            const whole = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')
            whole.drawImage(image, 0, 0)
            const alpha = whole.getImageData(0, 0, width, height).data
            let [left, top, right, bottom] = [width, height, -1, -1]
            for (let y = 0; y < height; y++)
                for (let x = 0; x < width; x++)
                    if (alpha[(y * width + x) * 4 + 3] > 24) {
                        left = Math.min(left, x)
                        right = Math.max(right, x)
                        top = Math.min(top, y)
                        bottom = Math.max(bottom, y)
                    }
            const context = Object.assign(document.createElement('canvas'), { width: size, height: size }).getContext('2d')
            context.fillStyle = '#fff'
            context.fillRect(0, 0, size, size)
            context.imageSmoothingQuality = 'high'
            context.drawImage(image, left, top, right - left + 1, bottom - top + 1, 0, 0, size, size)
            const data = context.getImageData(0, 0, size, size).data
            const rgb = []
            for (let i = 0; i < data.length; i += 4) rgb.push(data[i], data[i + 1], data[i + 2])
            return rgb
        },
        { src: `data:image/png;base64,${readFileSync(join(CUBES_DIR, `${name}.png`)).toString('base64')}`, size: stored.size },
    )
const distance = (a, b) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length

const check = process.argv.includes('--check')
const problems = []
const prints = { ...stored.prints }
for (const name of names) {
    if (!prints[name]) {
        if (check) problems.push(`${name}: no print`)
        else prints[name] = await printOf(name)
    } else if (check && name !== 'chief' && distance(await printOf(name), prints[name]) > DRIFT) problems.push(`${name}: Chrome draws it differently now`)
}
await browser.close()

if (check) {
    if (problems.length) {
        console.error(`cube-prints.json is stale: ${problems.join(', ')}. Run node apps/desktop-app/scripts/crew-hq-cube-prints.mjs`)
        process.exit(1)
    }
    console.log('cube-prints.json has a print for every cube')
} else {
    writeFileSync(OUT, `${JSON.stringify({ ...stored, prints })}\n`)
    console.log(`cube-prints.json: ${Object.keys(prints).length} prints`)
}
