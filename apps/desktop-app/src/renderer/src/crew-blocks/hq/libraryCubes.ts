// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Crew Member that wears a library picture holds only its id, and the organization's library keeps
// copies of the 40 cubes under ids of their own. Drawn 16 px on white, such a copy lies within about 2
// of its cube (mean difference per channel, 0 to 255), while the two most alike cubes lie 12 apart: a
// picture within MATCH of a cube is that cube, with its own arms and legs (Jason, 2026-12-15). The
// prints were made in Chromium, as this window draws them (art/cube-prints.json).
import { CUBE_NAMES } from '@rerun/contracts'
import { useEffect, useState } from 'react'

import prints from './art/cube-prints.json'

const MATCH = 5
const CUBE_PRINTS = CUBE_NAMES.map(name => (prints.prints as Record<string, number[]>)[name.toLowerCase()] ?? null)
const known = new Map<string, Promise<number | null>>()

function printOf(src: string): Promise<number[] | null> {
    const size = prints.size
    return new Promise(resolve => {
        const image = new Image()
        image.onload = () => {
            const canvas = document.createElement('canvas')
            canvas.width = size
            canvas.height = size
            const context = canvas.getContext('2d')
            if (!context) return resolve(null)
            context.fillStyle = '#fff'
            context.fillRect(0, 0, size, size)
            context.imageSmoothingQuality = 'high'
            context.drawImage(image, 0, 0, size, size)
            const data = context.getImageData(0, 0, size, size).data
            const rgb: number[] = []
            for (let i = 0; i < data.length; i += 4) rgb.push(data[i], data[i + 1], data[i + 2])
            resolve(rgb)
        }
        image.onerror = () => resolve(null)
        image.src = src
    })
}

export function nearestCube(print: number[]): number | null {
    let best: { index: number; distance: number } | null = null
    CUBE_PRINTS.forEach((cube, index) => {
        if (!cube || cube.length !== print.length) return
        let total = 0
        for (let i = 0; i < print.length; i++) total += Math.abs(print[i] - cube[i])
        const distance = total / print.length
        if (!best || distance < best.distance) best = { index, distance }
    })
    const found = best as { index: number; distance: number } | null
    return found && found.distance <= MATCH ? found.index : null
}

function cubeOfPicture(src: string): Promise<number | null> {
    let asked = known.get(src)
    if (!asked) {
        asked = printOf(src).then(print => (print ? nearestCube(print) : null))
        known.set(src, asked)
    }
    return asked
}

type Wearer = { id: string; pictureTile?: string | null; pictureUrl: string | null; pictureKind: string; cube: number | null }

// The cube each Crew Member's library picture is a copy of, by Crew Member id, once it is known.
export function useLibraryCubes(agents: readonly Wearer[] | undefined): Map<string, number> {
    const [cubes, setCubes] = useState<Map<string, number>>(new Map())
    const asked = (agents ?? []).filter(agent => agent.pictureKind === 'cutout' && agent.cube === null && (agent.pictureTile ?? agent.pictureUrl))
    const key = asked.map(agent => `${agent.id}=${agent.pictureTile ?? agent.pictureUrl}`).join('|')
    useEffect(() => {
        let live = true
        void Promise.all(asked.map(async agent => [agent.id, await cubeOfPicture((agent.pictureTile ?? agent.pictureUrl) as string)] as const)).then(found => {
            if (!live) return
            setCubes(new Map(found.filter((entry): entry is readonly [string, number] => entry[1] !== null)))
        })
        return () => {
            live = false
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` names every picture asked
    }, [key])
    return cubes
}
