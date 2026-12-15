import { HQ_CAP, hqFloors } from '@rerun/contracts'

import { hqInputFrom, hqStatusesFrom } from './adapt'
import { HqCast } from './cast'
import { hqFixture } from './fixture'
import { hqEngine, type HqStageInput } from './Stage'

function stageOf(hidden = false) {
    const { coworkers, boxes } = hqFixture(12, 60)
    const input = hqInputFrom({ workspaceName: 'Acme', coworkers, boxes, chiefOfStaff: { running: false }, healthy: true })
    const plane = hqFloors(input)
    const state: HqStageInput = { plane, planeKey: 'k', statuses: hqStatusesFrom(input, plane.chief?.id ?? null), healthy: true, handoffs: [], read: { workspaceId: '1', id: 1 }, hidden, reducedMotion: false, pinned: [] }
    const view = { x: 0, y: 0, width: plane.width, height: plane.height }
    const engine = hqEngine(() => state, new HqCast(), () => view, jest.fn(), jest.fn())
    return { engine, state }
}

describe('Crew HQ stage on the phone', () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    it('never moves more Crew Members at once than the phone cap', () => {
        const { engine } = stageOf()
        engine.ask()
        for (let step = 0; step < 120; step += 1) {
            jest.advanceTimersByTime(1000)
            expect(engine.movers()).toBeLessThanOrEqual(HQ_CAP.phone)
        }
    })

    it('stops every scene, animation and timer when hidden', () => {
        const { engine } = stageOf()
        engine.ask()
        jest.advanceTimersByTime(30_000)
        engine.pause()
        expect(engine.paused()).toBe(true)
        expect(engine.timer()).toBe(false)
        expect(engine.playing()).toEqual([])
        expect(engine.running()).toBe(0)
    })

    it('starts nothing while hidden', () => {
        const { engine } = stageOf(true)
        engine.ask()
        expect(engine.timer()).toBe(false)
        expect(engine.playing()).toEqual([])
    })
})
