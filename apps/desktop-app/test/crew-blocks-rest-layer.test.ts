// [CREW-CUBED] A character back at rest returns to its own layer, behind its desk: clearing the layer
// left a cube that had once moved under every desk, its Santa hat too (Jason, 2026-12-16).
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

// The driver is renderer code that pulls in JSX, which this folder's typecheck has no setting for: it is
// loaded by a path the typecheck does not follow. Character ids are `hq-c-<id>` (Character.tsx).
const DRIVER = '../src/renderer/src/crew-blocks/hq/driver'
const characterDomId = (id: string) => `hq-c-${id}`

describe('Crew HQ driver at rest', () => {
    it('puts a character back on the layer it carries, not on none', async () => {
        const { webDriver } = (await import(/* @vite-ignore */ DRIVER)) as { webDriver: (...args: unknown[]) => { rest: (id: string) => void } }
        const root = document.createElement('div')
        document.body.appendChild(root)
        const front = document.createElement('button')
        front.id = characterDomId('front')
        front.dataset.restZ = '3'
        front.style.zIndex = '6'
        const back = document.createElement('button')
        back.id = characterDomId('back')
        back.dataset.restZ = '1'
        back.style.zIndex = '6'
        root.append(front, back)
        const driver = webDriver(() => root, () => null, () => {}, () => {})
        driver.rest('front')
        driver.rest('back')
        expect(front.style.zIndex).toBe('3')
        expect(back.style.zIndex).toBe('1')
    })
})
