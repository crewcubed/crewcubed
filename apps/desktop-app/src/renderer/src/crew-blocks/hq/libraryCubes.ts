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
import { useEffect, useState } from 'react'

import prints from './art/cube-prints.json'

const NEAR = 12
const GAP = 6
export type LibraryCube = number | 'chief'
const PRINTS = prints.prints as Record<string, number[]>
const CUBE_PRINTS: { cube: LibraryCube; print: number[] }[] = [
    ...CUBE_NAMES.flatMap((name, index) => (PRINTS[name.toLowerCase()] ? [{ cube: index, print: PRINTS[name.toLowerCase()] }] : [])),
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

function cubeOfPicture(src: string): Promise<LibraryCube | null> {
    let asked = known.get(src)
    if (!asked) {
        asked = printOf(src).then(print => (print ? nearestCube(print) : null))
        known.set(src, asked)
    }
    return asked
}

type Wearer = { id: string; pictureTile?: string | null; pictureUrl: string | null; pictureKind: string; cube: number | null }

// The cube (or Chief) each Crew Member's library picture is a copy of, by Crew Member id, once it is known.
export function useLibraryCubes(agents: readonly Wearer[] | undefined): Map<string, LibraryCube> {
    const [cubes, setCubes] = useState<Map<string, LibraryCube>>(new Map())
    const asked = (agents ?? []).filter(agent => agent.pictureKind === 'cutout' && agent.cube === null && (agent.pictureTile ?? agent.pictureUrl))
    const key = asked.map(agent => `${agent.id}=${agent.pictureTile ?? agent.pictureUrl}`).join('|')
    useEffect(() => {
        let live = true
        void Promise.all(asked.map(async agent => [agent.id, await cubeOfPicture((agent.pictureTile ?? agent.pictureUrl) as string)] as const)).then(found => {
            if (!live) return
            setCubes(new Map(found.filter((entry): entry is readonly [string, LibraryCube] => entry[1] !== null)))
        })
        return () => {
            live = false
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` names every picture asked
    }, [key])
    return cubes
}
