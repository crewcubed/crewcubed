// [CREW-CUBED] A custom cube drawn from its parts (docs/crew-cubed/designs/custom-cubes.md). Added by Crew Cubed to its
// fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew HQ gets a body and four limbs, the same five pictures as a cube of ours, so nothing in the rig knows the
// difference. The editor gets the whole cube.
import { CUBE_PART_BOXES, cubeArmRoom, customCubeArm, customCubeFrame, customCubeInHq, customCubeLayers, customCubeOf, customCubeTorso, type CubeLayer, type CubePart, type CustomCube } from '@rerun/contracts'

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

export const cubePartUrl = (part: CubePart): string => FILES[`./parts/${part}.webp`] ?? ''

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
    layers.forEach(({ part, tint, from }, at) => {
        const image = images[at] as HTMLImageElement
        const [left, top, width, height] = CUBE_PART_BOXES[part]
        context.save()
        if (from) {
            context.beginPath()
            context.rect(x + (from.x ?? left) * scale, y + (from.y ?? top) * scale, context.canvas.width, context.canvas.height)
            context.clip()
        }
        context.drawImage(tint ? inColour(image, tint) : image, x + left * scale, y + top * scale, width * scale, height * scale)
        context.restore()
    })
}

export async function wholeCube(cube: CustomCube, side: number): Promise<HTMLCanvasElement> {
    const { canvas, context } = surface(side, side)
    const frame = customCubeFrame(cube)
    const scale = side / frame.side
    await stack(context, customCubeLayers(cube), scale, -frame.x * scale, -frame.y * scale)
    return canvas
}

// Twice the largest a character is drawn on a screen of two pixels to the point.
const BOX = 256

async function hqBody(cube: CustomCube): Promise<string> {
    const { canvas, context } = surface(BOX * 1.5, BOX * 1.5)
    const { x, y, scale } = customCubeInHq(BOX)
    await stack(context, customCubeTorso(cube), scale, x, y)
    return canvas.toDataURL()
}

async function hqArms(cube: CustomCube): Promise<{ armL: string; armR: string }> {
    const { x, y, width, height } = cubeArmRoom(1)
    const left = surface(width, height)
    await stack(left.context, customCubeArm(cube), 1, x, y)
    const right = surface(width, height)
    right.context.setTransform(-1, 0, 0, 1, width, 0)
    right.context.drawImage(left.canvas, 0, 0)
    return { armL: left.canvas.toDataURL(), armR: right.canvas.toDataURL() }
}

async function hqLeg(colour: string): Promise<string> {
    const [shape, over] = await Promise.all([picture('limb-leg-tint'), picture('limb-leg-over')])
    const { canvas, context } = surface(shape.naturalWidth, shape.naturalHeight)
    context.drawImage(inColour(shape, colour), 0, 0)
    context.drawImage(over, 0, 0)
    return canvas.toDataURL()
}

export type HqCubeArt = { body: string; armL: string; armR: string; legL: string; legR: string }

const drawnForHq = new Map<string, Promise<HqCubeArt | null>>()

// Null for a code this app cannot draw.
export function hqCubeArt(code: string): Promise<HqCubeArt | null> {
    const known = drawnForHq.get(code)
    if (known) return known
    const cube = customCubeOf(code)
    const art = cube
        ? Promise.all([hqBody(cube), hqArms(cube), hqLeg(cube.color)]).then(([body, arms, leg]) => ({ body, ...arms, legL: leg, legR: leg }))
        : Promise.resolve(null)
    drawnForHq.set(code, art)
    art.catch(() => drawnForHq.delete(code))
    return art
}

