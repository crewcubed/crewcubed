// [CREW-CUBED] A custom cube drawn from its parts (docs/crew-cubed/designs/custom-cubes.md). Added by Crew Cubed to its
// fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew HQ gets a body and four limbs, the same five pictures as a cube of ours, so nothing in the rig knows the
// difference. The editor gets the whole cube.
import { CUBE_PART_BOXES, customCubeFrame, customCubeLayers, customCubeOf, type CubeLayer, type CustomCube } from '@rerun/contracts'

const FILES = import.meta.glob<string>('./parts/*.webp', { eager: true, query: '?url', import: 'default' })

const pictures = new Map<string, Promise<HTMLImageElement>>()

function picture(name: string): Promise<HTMLImageElement> {
    const known = pictures.get(name)
    if (known) return known
    const image = new Image()
    image.src = FILES[`./parts/${name}.webp`] ?? ''
    const loaded = image.decode().then(() => image)
    pictures.set(name, loaded)
    // A picture that failed once is read again next time.
    loaded.catch(() => pictures.delete(name))
    return loaded
}

// Every part, so a tap in the editor shows at once.
export const loadCubeParts = (): Promise<unknown> => Promise.all(Object.keys(FILES).map(path => picture(path.slice('./parts/'.length, -'.webp'.length))))

function surface(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('no canvas')
    context.imageSmoothingQuality = 'high'
    return { canvas, context }
}

function inColour(shape: HTMLImageElement, colour: string): HTMLCanvasElement {
    const { canvas, context } = surface(shape.naturalWidth, shape.naturalHeight)
    context.drawImage(shape, 0, 0)
    context.globalCompositeOperation = 'source-in'
    context.fillStyle = colour
    context.fillRect(0, 0, canvas.width, canvas.height)
    return canvas
}

// All of them are read before the first is drawn, so a cube is never seen half dressed.
async function stack(context: CanvasRenderingContext2D, layers: readonly CubeLayer[], scale: number, x: number, y: number): Promise<void> {
    const images = await Promise.all(layers.map(({ part }) => picture(part)))
    context.clearRect(0, 0, context.canvas.width, context.canvas.height)
    layers.forEach(({ part, tint }, at) => {
        const image = images[at] as HTMLImageElement
        const [left, top, width, height] = CUBE_PART_BOXES[part]
        context.drawImage(tint ? inColour(image, tint) : image, x + left * scale, y + top * scale, width * scale, height * scale)
    })
}

export async function wholeCube(cube: CustomCube, side: number): Promise<HTMLCanvasElement> {
    const { canvas, context } = surface(side, side)
    const frame = customCubeFrame(cube)
    const scale = side / frame.side
    await stack(context, customCubeLayers(cube), scale, -frame.x * scale, -frame.y * scale)
    return canvas
}

// The box a character stands in, and its body art of 1.5 boxes with the body where every cube of ours has it.
const BOX = 256
const BODY = { width: 0.66 * BOX, centre: 0.73 * BOX, bottom: 1.27 * BOX }

async function hqBody(cube: CustomCube): Promise<string> {
    const { canvas, context } = surface(BOX * 1.5, BOX * 1.5)
    const [left, top, width, height] = CUBE_PART_BOXES['body-tint']
    const scale = BODY.width / width
    await stack(context, customCubeLayers(cube, { limbs: false }), scale, BODY.centre - (left + width / 2) * scale, BODY.bottom - (top + height) * scale)
    return canvas.toDataURL()
}

async function hqLimb(kind: 'arm' | 'leg', colour: string): Promise<{ left: string; right: string }> {
    const [shape, over] = await Promise.all([picture(`limb-${kind}-tint`), picture(`limb-${kind}-over`)])
    const drawn = (mirrored: boolean) => {
        const { canvas, context } = surface(shape.naturalWidth, shape.naturalHeight)
        if (mirrored) context.setTransform(-1, 0, 0, 1, canvas.width, 0)
        context.drawImage(inColour(shape, colour), 0, 0)
        context.drawImage(over, 0, 0)
        return canvas.toDataURL()
    }
    return { left: drawn(false), right: drawn(true) }
}

export type HqCubeArt = { body: string; armL: string; armR: string; legL: string; legR: string }

const drawnForHq = new Map<string, Promise<HqCubeArt | null>>()

// Null for a code this app cannot draw.
export function hqCubeArt(code: string): Promise<HqCubeArt | null> {
    const known = drawnForHq.get(code)
    if (known) return known
    const cube = customCubeOf(code)
    const art = cube
        ? Promise.all([hqBody(cube), hqLimb('arm', cube.color), hqLimb('leg', cube.color)]).then(([body, arm, leg]) => ({ body, armL: arm.left, armR: arm.right, legL: leg.left, legR: leg.right }))
        : Promise.resolve(null)
    drawnForHq.set(code, art)
    art.catch(() => drawnForHq.delete(code))
    return art
}

