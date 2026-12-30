// [CREW-CUBED] A custom cube as one picture (docs/crew-cubed/designs/custom-cubes.md), stacked from the same parts the
// apps draw. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { fileURLToPath } from 'node:url'

import { CUBE_PART_BOXES, customCubeFrame, customCubeLayers, type CubeLayer, type CustomCube } from '@rerun/contracts'
import sharp, { type OverlayOptions } from 'sharp'

const PARTS = fileURLToPath(new URL('../cube-parts/', import.meta.url))
export const CUBE_PICTURE_SIDE = 512

async function overlay({ part, tint, from }: CubeLayer, frame: { x: number; y: number }): Promise<OverlayOptions[]> {
    const [x, y, width, height] = CUBE_PART_BOXES[part]
    const file = `${PARTS}${part}.webp`
    const input = tint
        ? await sharp({ create: { width, height, channels: 4, background: tint } }).composite([{ input: file, blend: 'dest-in' }]).png().toBuffer()
        : file
    const left = Math.max(0, (from?.x ?? x) - x)
    const top = Math.max(0, (from?.y ?? y) - y)
    if (left >= width || top >= height) return []
    const seen = left || top ? await sharp(input).extract({ left, top, width: width - left, height: height - top }).png().toBuffer() : input
    return [{ input: seen, left: x + left - frame.x, top: y + top - frame.y }]
}

export async function cubePicture(cube: CustomCube): Promise<Uint8Array<ArrayBuffer>> {
    const frame = customCubeFrame(cube)
    const layers = await Promise.all(customCubeLayers(cube).map(layer => overlay(layer, frame)))
    const whole = await sharp({ create: { width: frame.side, height: frame.side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
        .composite(layers.flat())
        .png()
        .toBuffer()
    return new Uint8Array(await sharp(whole).resize(CUBE_PICTURE_SIDE, CUBE_PICTURE_SIDE).png().toBuffer())
}
