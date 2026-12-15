import { describe, expect, it } from 'vitest'

import { hqFloors } from './crew-cubed-hq-floors.js'
import type { HqInput, HqMember } from './crew-cubed-hq-input.js'
import { HqPlayer, type HqDriver } from './crew-cubed-hq-player.js'
import { HQ_SCENES, hqPlanOf, hqRoute, type HqPoint } from './crew-cubed-hq-scenes.js'

const member = (i: number): HqMember => ({ id: `m${i}`, name: `M ${i}`, deptId: 'd0', status: 'idle', order: i, picture: null, look: null })
const input: HqInput = { workspaceName: null, depts: [{ id: 'd0', name: 'Sales', createdAt: null }], members: [member(0), member(1), member(2)], chiefOfStaff: { status: 'idle' }, healthy: true, setId: 'corporate' }
const plane = hqFloors(input)
const flush = () => new Promise((done) => setTimeout(done, 0))

// Records what the player asks for. Moves and poses end when `release` is called, or at once.
function fakeDriver(onScreen = true, held = false) {
    const log: string[] = []
    const waiting: (() => void)[] = []
    const later = () => (held ? new Promise<void>((done) => waiting.push(done)) : Promise.resolve())
    const driver: HqDriver = {
        move: (actor, _from, to, _ms, ride) => (log.push(`${ride ? 'ride' : 'move'} ${actor} ${to.x},${to.y}`), later()),
        pose: (actor, pose) => (log.push(`pose ${actor} ${pose}`), later()),
        emote: (actor, bubble) => (log.push(`emote ${actor} ${bubble}`), later()),
        wait: (actor) => (log.push(`wait ${actor}`), later()),
        place: (actor, at: HqPoint) => void log.push(`place ${actor} ${at.x},${at.y}`),
        prop: (actor, where, prop) => void log.push(`prop ${actor} ${where} ${prop}`),
        deskFolder: (id) => void log.push(`folder ${id}`),
        onScreen: () => onScreen,
        stop: (actor) => (log.push(`stop ${actor}`), waiting.splice(0).forEach((done) => done()), plane.floors[1] ? { x: 200, y: plane.floors[1].floorLine, floor: 1 } : null),
        rest: (actor) => void log.push(`rest ${actor}`),
    }
    return { driver, log, release: () => waiting.splice(0).forEach((done) => done()) }
}

const route = (from: HqPoint, to: HqPoint) => hqRoute(plane, from, to)

describe('HqPlayer', () => {
    it('plays every part, keeps the cues in order and rests everyone at the end', async () => {
        const { driver, log } = fakeDriver()
        const done: string[] = []
        const player = new HqPlayer(driver, route, (id) => done.push(id))
        player.play(hqPlanOf('p1', HQ_SCENES['desk-chat'], { a: 'm0', b: 'm1' }, plane, () => 0)!)
        await flush()
        expect(done).toEqual(['p1'])
        expect(log.indexOf('pose m1 sit-idle')).toBeGreaterThan(log.findIndex((line) => line.startsWith('move m0')))
        expect(log.filter((line) => line.startsWith('rest'))).toEqual(['rest m1', 'rest m0'])
        expect(player.playing).toEqual([])
    })

    it('places an actor at the end of a move that is off screen instead of playing it', async () => {
        const { driver, log } = fakeDriver(false)
        const player = new HqPlayer(driver, route, () => {})
        player.play(hqPlanOf('p1', HQ_SCENES['desk-chat'], { a: 'm0', b: 'm1' }, plane, () => 0)!)
        await flush()
        expect(log.some((line) => line.startsWith('move'))).toBe(false)
        expect(player.skipped).toBeGreaterThan(0)
    })

    it('snaps everyone home on cancel without a walk-back', async () => {
        const { driver, log } = fakeDriver(true, true)
        const done: string[] = []
        const player = new HqPlayer(driver, route, (id) => done.push(id))
        player.play(hqPlanOf('p1', HQ_SCENES['sticky-note'], { a: 'm0', b: 'm1' }, plane, () => 0)!)
        await flush()
        player.cancelAll()
        await flush()
        expect(done).toEqual(['p1'])
        expect(log).toContain('rest m0')
        expect(log).toContain('rest m1')
    })

    it('walks a cancelled scene back home and reports it done once', async () => {
        const { driver, log } = fakeDriver(true, false)
        const done: string[] = []
        const player = new HqPlayer(driver, route, (id) => done.push(id))
        const held = fakeDriver(true, true)
        const slow = new HqPlayer({ ...driver, move: held.driver.move }, route, (id) => done.push(id))
        slow.play(hqPlanOf('p2', HQ_SCENES['desk-chat'], { a: 'm0', b: 'm1' }, plane, () => 0)!)
        await flush()
        slow.cancel('p2', true)
        slow.cancel('p2', true)
        held.release()
        await flush()
        await flush()
        expect(done).toEqual(['p2'])
        expect(log).toContain('prop m0 hand null')
        expect(player.playing).toEqual([])
    })

    it('ends a plan at once, everyone home, when the driver fails', async () => {
        const { driver, log } = fakeDriver()
        const done: string[] = []
        const player = new HqPlayer({ ...driver, move: () => Promise.reject(new Error('no element')) }, route, (id) => done.push(id))
        player.play(hqPlanOf('p3', HQ_SCENES['chief-putt'], { chief: plane.chief!.id }, plane, () => 0)!)
        await flush()
        expect(done).toEqual(['p3'])
        expect(log).toContain(`rest ${plane.chief!.id}`)
    })
})
