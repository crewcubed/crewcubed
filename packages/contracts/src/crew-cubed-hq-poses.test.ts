import { describe, expect, it } from 'vitest'

import { HQ_STATUSES } from './crew-cubed-hq-input.js'
import { HQ_POSES, hqPoseFor } from './crew-cubed-hq-poses.js'

describe('hqPoseFor', () => {
    it('gives every status a pose of the rig and, apart from idle and working, an icon', () => {
        for (const status of HQ_STATUSES) {
            const look = hqPoseFor(status)
            expect(HQ_POSES[look.pose]).toBeDefined()
            if (status !== 'idle' && status !== 'working') expect(look.mark).not.toBeNull()
        }
    })

    it('is funny and still for error and off', () => {
        expect(hqPoseFor('error')).toMatchObject({ pose: 'head-down', mark: 'warning', drawing: 'smoke-puff' })
        expect(hqPoseFor('offline')).toMatchObject({ pose: 'asleep', mark: 'zzz', drawing: 'zzz', lampOn: false, greyed: true })
    })

    it('lights the desk only for work', () => {
        expect(hqPoseFor('working')).toMatchObject({ pose: 'sit-typing', lampOn: true, screenLit: true })
        expect(hqPoseFor('waiting')).toMatchObject({ pose: 'hand-up', mark: 'hand', screenLit: false })
        expect(hqPoseFor('idle')).toMatchObject({ pose: 'sit-idle', mark: null, lampOn: false })
    })

    it('seats every desk pose and stands the rest', () => {
        for (const pose of ['sit-typing', 'sit-idle', 'hand-up', 'head-down', 'asleep'] as const) expect(HQ_POSES[pose].bodyDrop).toBeGreaterThan(0)
        expect(HQ_POSES.stand).toEqual({ leftArm: 0, rightArm: 0, leftLeg: 0, rightLeg: 0, bodyDrop: 0, bodyTilt: 0 })
        expect(HQ_POSES.walk.leftLeg).toBe(-HQ_POSES.walk.rightLeg)
    })
})
