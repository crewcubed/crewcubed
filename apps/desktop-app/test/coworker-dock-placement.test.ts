import { describe, expect, it } from 'vitest'
import { COWORKER_DOCK_MIN_HEIGHT } from '@rerun/contracts'
import { DOCK_REGION_MARGIN, DOCK_WINDOW_WIDTH, dockBounds, dockDisplay, dockTakesPointer, dropPlacement, pointInRect, storedDockPlacement } from '../src/main/coworker-dock-placement'
import { pointerOver } from '../src/shared/crew-shell/dock-pointer'

const main = { id: 1, workArea: { x: 0, y: 25, width: 1440, height: 875 } }
const external = { id: 2, workArea: { x: 1440, y: 0, width: 1920, height: 1080 } }

describe('storedDockPlacement', () => {
    it('puts a fresh install on, on the right edge, in the middle', () => {
        expect(storedDockPlacement(undefined)).toEqual({ enabled: true, edge: 'right', y: 0.5, maxHeight: null, collapsed: false, displayId: null })
    })

    it('keeps what the person chose, and clamps a height out of bounds', () => {
        expect(storedDockPlacement({ enabled: false, edge: 'left', y: 3, collapsed: true, displayId: 2 })).toEqual({ enabled: false, edge: 'left', y: 1, maxHeight: null, collapsed: true, displayId: 2 })
        expect(storedDockPlacement({ y: Number.NaN }).y).toBe(0.5)
    })

    it('keeps the height the rail was dragged to, never shorter than the grip, a coworker and the "+"', () => {
        expect(storedDockPlacement({ maxHeight: 320.4 }).maxHeight).toBe(320)
        expect(storedDockPlacement({ maxHeight: 10 }).maxHeight).toBe(COWORKER_DOCK_MIN_HEIGHT)
        expect(storedDockPlacement({ maxHeight: null }).maxHeight).toBeNull()
        expect(storedDockPlacement({ maxHeight: Number.NaN }).maxHeight).toBeNull()
    })
})

describe('dockDisplay', () => {
    it('finds the display the dock was put on', () => {
        expect(dockDisplay([main, external], main, 2)).toBe(external)
    })

    it('falls back to the main display once that one is unplugged', () => {
        expect(dockDisplay([main], main, 2)).toBe(main)
        expect(dockDisplay([main, external], main, null)).toBe(main)
    })
})

describe('dockBounds', () => {
    it('glues a strip as tall as the work area to the edge', () => {
        expect(dockBounds(main.workArea, 'right')).toEqual({ x: 1440 - DOCK_WINDOW_WIDTH, y: 25, width: DOCK_WINDOW_WIDTH, height: 875 })
        expect(dockBounds(external.workArea, 'left')).toEqual({ x: 1440, y: 0, width: DOCK_WINDOW_WIDTH, height: 1080 })
    })
})

describe('dropPlacement', () => {
    it('picks the edge from the half of the display the rail is let go on', () => {
        expect(dropPlacement({ x: 100, y: 400 }, main.workArea).edge).toBe('left')
        expect(dropPlacement({ x: 1000, y: 400 }, main.workArea).edge).toBe('right')
        expect(dropPlacement({ x: 1500, y: 400 }, external.workArea).edge).toBe('left')
    })

    it('follows the pointer down the edge, from 0 at the top to 1 at the bottom', () => {
        expect(dropPlacement({ x: 1400, y: 0 }, main.workArea).y).toBe(0)
        expect(dropPlacement({ x: 1400, y: 2000 }, main.workArea).y).toBe(1)
        expect(dropPlacement({ x: 1400, y: 25 + 40 + (875 - 80) / 2 }, main.workArea).y).toBeCloseTo(0.5)
    })

    it('keeps the rail where the page moved it under the pointer', () => {
        expect(dropPlacement({ x: 1400, y: 800 }, main.workArea, 0.2)).toEqual({ edge: 'right', y: 0.2 })
        expect(dropPlacement({ x: 100, y: 800 }, main.workArea, 4)).toEqual({ edge: 'left', y: 1 })
    })
})

describe('pointInRect', () => {
    it('says whether the pointer is over the rail', () => {
        const rail = { x: 200, y: 300, width: 52, height: 240 }
        expect(pointInRect({ x: 220, y: 310 }, rail)).toBe(true)
        expect(pointInRect({ x: 120, y: 310 }, rail)).toBe(false)
    })
})

// The strip is 440 px wide and as tall as the screen: a page stuck on "wants the pointer" used to
// make all of it swallow the clicks meant for the apps under it.
describe('dockTakesPointer', () => {
    const rail = { x: 390, y: 300, width: 50, height: 200 }

    it('takes the pointer over the rail, and just around it', () => {
        expect(dockTakesPointer(true, { x: 410, y: 400 }, [rail])).toBe(true)
        expect(dockTakesPointer(true, { x: 390 - DOCK_REGION_MARGIN, y: 400 }, [rail])).toBe(true)
    })

    it('lets the clicks through anywhere else in the strip, even when the page still asks for the pointer', () => {
        expect(dockTakesPointer(true, { x: 100, y: 60 }, [rail])).toBe(false)
        expect(dockTakesPointer(true, { x: 420, y: 900 }, [rail])).toBe(false)
        expect(dockTakesPointer(true, { x: 389 - DOCK_REGION_MARGIN, y: 400 }, [rail])).toBe(false)
    })

    it('takes it over an open card too', () => {
        const card = { x: 30, y: 200, width: 352, height: 400 }
        expect(dockTakesPointer(true, { x: 100, y: 250 }, [rail, card])).toBe(true)
    })

    it('never takes it when the page does not ask', () => {
        expect(dockTakesPointer(false, { x: 410, y: 400 }, [rail])).toBe(false)
    })

    it('trusts the page before it reported what it draws', () => {
        expect(dockTakesPointer(true, { x: 100, y: 60 }, [])).toBe(true)
    })
})

describe('pointerOver', () => {
    const rail = { x: 390, y: 300, width: 50, height: 200 }

    it('is a hit test of where the pointer is, so a card closed under the pointer cannot leave the strip taking clicks', () => {
        const card = { x: 30, y: 200, width: 352, height: 400 }
        const onCard = { x: 100, y: 250 }
        expect(pointerOver(onCard, [rail, card])).toBe(true)
        expect(pointerOver(onCard, [rail])).toBe(false)
    })

    it('is false once the pointer left the window', () => {
        expect(pointerOver(null, [rail])).toBe(false)
    })
})
