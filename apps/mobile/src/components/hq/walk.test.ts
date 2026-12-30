import type { HqLimbValues, HqRig } from './cast'
import { phoneDriver } from './driver'
import { setPose } from './Character'

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }))
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'))

const value = (start = 0) => {
    let now = start
    return { get: () => now, set: (next: number) => void (now = next) }
}
const LIMBS = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg', 'drop', 'tilt', 'swingLeftArm', 'swingRightArm', 'swingLeftLeg', 'swingRightLeg']

it('walks somebody straight from a chair upright, on legs as long as everybody else', async () => {
    jest.useFakeTimers()
    const limbs = Object.fromEntries(LIMBS.map(name => [name, value()])) as unknown as HqLimbValues
    const rig = { base: { x: 0, y: 0 }, x: value(), y: value(), lift: value(), flip: value(1), opacity: value(1), limbs } as unknown as HqRig
    const cast = { rig: () => rig, hold: jest.fn(), heldBy: () => ({ hand: null }) } as unknown as Parameters<typeof phoneDriver>[0]['cast']
    setPose(limbs, 'head-down')
    const walked = phoneDriver({ cast, view: () => null, onFolder: jest.fn(), onDeskItem: jest.fn() }).move('gigi', { x: 0, y: 0, floor: 0 }, { x: 90, y: 0, floor: 0 }, 900, false)
    expect([limbs.drop.get(), limbs.tilt.get(), limbs.leftLeg.get(), limbs.rightLeg.get()]).toEqual([0, 0, 0, 0])
    jest.advanceTimersByTime(900)
    await walked
    jest.useRealTimers()
})
