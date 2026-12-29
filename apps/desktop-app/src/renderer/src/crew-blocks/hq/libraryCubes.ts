// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Crew Member that wears a library picture holds only its id, and the organization's library keeps
// copies of the 40 cubes and of Chief under ids of their own, framed a little differently. Cropped to the
// figure and drawn 16 px on white, a copy lies within about 3 of its cube (mean difference per channel,
// 0 to 255) and Chief's copy, a slightly different render, 11; the two most alike cubes lie 13.5 apart. The
// nearest cube is the one when it lies within NEAR and at least GAP closer than the next (Jason,
// 2026-12-15: none of them in a box). The prints were made in Chromium, as this window draws them
// (art/cube-prints.json).
import { CUBE_NAMES } from '@rerun/contracts'
import { useEffect, useMemo, useState } from 'react'

import prints from './art/cube-prints.json'

const NEAR = 12
const GAP = 6
export type LibraryCube = number | 'chief'
const PRINTS = prints.prints as Record<string, number[]>
const CUBE_PRINTS: { cube: LibraryCube; print: number[] }[] = [
    // Chief is one of CUBE_NAMES too (#147): his print is listed once, as 'chief', or the two would tie.
    ...CUBE_NAMES.flatMap((name, index) => (name !== 'Chief' && PRINTS[name.toLowerCase()] ? [{ cube: index, print: PRINTS[name.toLowerCase()] }] : [])),
    ...(PRINTS.chief ? [{ cube: 'chief' as const, print: PRINTS.chief }] : []),
]
const known = new Map<string, Promise<LibraryCube | null>>()

function printOf(src: string): Promise<number[] | null> {
    const size = prints.size
    return new Promise(resolve => {
        const image = new Image()
        image.onload = () => {
            const { naturalWidth: width, naturalHeight: height } = image
            const whole = document.createElement('canvas')
            whole.width = width
            whole.height = height
            const wholeContext = whole.getContext('2d')
            const canvas = document.createElement('canvas')
            canvas.width = size
            canvas.height = size
            const context = canvas.getContext('2d')
            if (!wholeContext || !context) return resolve(null)
            wholeContext.drawImage(image, 0, 0)
            const alpha = wholeContext.getImageData(0, 0, width, height).data
            let [left, top, right, bottom] = [width, height, -1, -1]
            for (let y = 0; y < height; y++)
                for (let x = 0; x < width; x++)
                    if (alpha[(y * width + x) * 4 + 3] > 24) {
                        left = Math.min(left, x)
                        right = Math.max(right, x)
                        top = Math.min(top, y)
                        bottom = Math.max(bottom, y)
                    }
            if (right < 0) [left, top, right, bottom] = [0, 0, width - 1, height - 1]
            context.fillStyle = '#fff'
            context.fillRect(0, 0, size, size)
            context.imageSmoothingQuality = 'high'
            context.drawImage(image, left, top, right - left + 1, bottom - top + 1, 0, 0, size, size)
            const data = context.getImageData(0, 0, size, size).data
            const rgb: number[] = []
            for (let i = 0; i < data.length; i += 4) rgb.push(data[i], data[i + 1], data[i + 2])
            resolve(rgb)
        }
        image.onerror = () => resolve(null)
        image.src = src
    })
}

export function nearestCube(print: number[]): LibraryCube | null {
    const ranked = CUBE_PRINTS.filter(entry => entry.print.length === print.length)
        .map(entry => {
            let total = 0
            for (let i = 0; i < print.length; i++) total += Math.abs(print[i] - entry.print[i])
            return { cube: entry.cube, distance: total / print.length }
        })
        .sort((a, b) => a.distance - b.distance)
    const [best, next] = ranked
    if (!best || best.distance > NEAR) return null
    return !next || next.distance - best.distance >= GAP ? best.cube : null
}

// Matches already made, kept on this computer by picture address (without its query, which may be a
// signature that changes; an inline picture by its hash): the next Crew HQ knows a copy, Chief's above all, from its first frame instead
// of drawing a plain body until the picture has loaded (Jason, 2026-12-16: "Chief has green arms and legs
// when he loads and then switches to the proper look, 3 seconds later").
const STORE_KEY = 'crew-cubed.library-cubes'
// A picture sent inline (a data: address) is kept by a short hash of itself, not by its whole text.
function pictureKey(src: string): string {
    if (!src.startsWith('data:')) return src.split(/[?#]/)[0]
    let hash = 0x811c9dc5
    for (let index = 0; index < src.length; index++) hash = Math.imul(hash ^ src.charCodeAt(index), 0x01000193)
    return `data#${src.length}#${(hash >>> 0).toString(36)}`
}
let stored: Record<string, LibraryCube | null> | undefined

function storedCubes(): Record<string, LibraryCube | null> {
    if (stored) return stored
    stored = {}
    try {
        const parsed: unknown = JSON.parse(localStorage.getItem(STORE_KEY) ?? '{}')
        if (parsed && typeof parsed === 'object') {
            for (const [key, value] of Object.entries(parsed)) {
                if (value === null || value === 'chief' || (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < CUBE_NAMES.length)) stored[key] = value
            }
        }
    } catch {}
    return stored
}

function keepCube(src: string, cube: LibraryCube | null) {
    const all = storedCubes()
    if (all[pictureKey(src)] === cube) return
    all[pictureKey(src)] = cube
    try {
        localStorage.setItem(STORE_KEY, JSON.stringify(all))
    } catch {}
}

export const keepCubeForTest = keepCube

// The match kept from an earlier visit, or undefined where this picture was never matched here.
export function keptCubeOf(src: string): LibraryCube | null | undefined {
    return storedCubes()[pictureKey(src)]
}

function cubeOfPicture(src: string): Promise<LibraryCube | null> {
    let asked = known.get(src)
    if (!asked) {
        asked = printOf(src).then(print => {
            const cube = print ? nearestCube(print) : null
            if (print) keepCube(src, cube)
            return cube
        })
        known.set(src, asked)
    }
    return asked
}

type Wearer = { id: string; pictureTile?: string | null; pictureUrl: string | null; pictureKind: string; cube: number | null; customCube?: string | null }

// The cube (or Chief) each Crew Member's library picture is a copy of, by Crew Member id, once it is known.
export function useLibraryCubes(agents: readonly Wearer[] | undefined): Map<string, LibraryCube> {
    const asked = (agents ?? []).filter(agent => agent.pictureKind === 'cutout' && agent.cube === null && !agent.customCube && (agent.pictureTile ?? agent.pictureUrl))
    const key = asked.map(agent => `${agent.id}=${agent.pictureTile ?? agent.pictureUrl}`).join('|')
    const [found, setFound] = useState<{ key: string; cubes: Map<string, LibraryCube> } | null>(null)
    useEffect(() => {
        let live = true
        void Promise.all(asked.map(async agent => [agent.id, await cubeOfPicture((agent.pictureTile ?? agent.pictureUrl) as string)] as const)).then(matches => {
            if (!live) return
            setFound({ key, cubes: new Map(matches.filter((entry): entry is readonly [string, LibraryCube] => entry[1] !== null)) })
        })
        return () => {
            live = false
        }
    }, [key])
    const kept = useMemo(() => new Map(asked.flatMap(agent => {
        const cube = keptCubeOf((agent.pictureTile ?? agent.pictureUrl) as string)
        return cube === undefined || cube === null ? [] : [[agent.id, cube] as const]
    })), [key])
    return found?.key === key ? found.cubes : kept
}
