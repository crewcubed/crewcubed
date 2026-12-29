// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs of the repo's scripts, without types
import { compareVersions, planFollow } from '../../../scripts/crew-cubed-follow-plan.mjs'

const at = (version: string, carries: string | null = version) => ({ version, carries })

describe('what the hourly job does next', () => {
    it('follows a Rerun version our release does not carry, even when ours is numbered higher', () => {
        expect(planFollow({ theirs: '0.19.2', released: at('0.19.6', '0.19.0'), tagged: at('0.19.6', '0.19.0'), building: false })).toMatchObject({ action: 'sync', version: '0.19.7' })
    })

    it("takes Rerun's own number once it is ahead of ours", () => {
        expect(planFollow({ theirs: '0.20.0', released: at('0.19.7', '0.19.2'), tagged: at('0.19.7', '0.19.2'), building: false })).toMatchObject({ action: 'sync', version: '0.20.0' })
        expect(planFollow({ theirs: '0.19.2', released: null, tagged: null, building: false })).toMatchObject({ action: 'sync', version: '0.19.2' })
    })

    it('does nothing once a release carries it, whatever its number', () => {
        expect(planFollow({ theirs: '0.19.2', released: at('0.19.7', '0.19.2'), tagged: at('0.19.7', '0.19.2'), building: false })).toMatchObject({ action: 'none' })
    })

    it('waits for a release being built, and starts it again when it failed', () => {
        const state = { theirs: '0.19.2', released: at('0.19.6', '0.19.0'), tagged: at('0.19.7', '0.19.2') }
        expect(planFollow({ ...state, building: true })).toMatchObject({ action: 'none', version: '0.19.7' })
        expect(planFollow({ ...state, building: false })).toMatchObject({ action: 'release', version: '0.19.7' })
    })

    it('never reuses the number of a tag that did not carry it', () => {
        expect(planFollow({ theirs: '0.19.2', released: at('0.19.6', '0.19.0'), tagged: at('0.19.7', '0.19.0'), building: false })).toMatchObject({ action: 'sync', version: '0.19.8' })
    })

    it('orders versions by number', () => {
        expect(['0.19.10', '0.9.0', '0.19.9'].sort(compareVersions)).toEqual(['0.9.0', '0.19.9', '0.19.10'])
    })
})
