// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { render } from '@testing-library/react-native'

import { limbTransform, torsoTransform } from './Character'
import { Hat, HatContext, hatFor } from './season'

const body = { l: 14, r: 18, t: 3 }

describe('Crew HQ seasonal hats on the phone', () => {
    it('wears the season of the day only while Seasonal themes is on', () => {
        expect(hatFor(true, new Date(2026, 11, 25), null)).toBe('winter')
        expect(hatFor(false, new Date(2026, 11, 25), null)).toBeNull()
        expect(hatFor(true, new Date(2026, 6, 4), null)).toBeNull()
        expect(hatFor(false, new Date(2026, 6, 4), 'st-patricks')).toBe('st-patricks')
        expect(hatFor(true, new Date(2026, 11, 25), 'none')).toBeNull()
    })

    it('draws the hat only inside a season', async () => {
        expect((await render(<Hat body={body} upload={false} size={50} />)).queryByTestId(/hq-hat/)).toBeNull()
        const dressed = await render(
            <HatContext value="new-year">
                <Hat body={body} upload={false} size={50} />
            </HatContext>,
        )
        expect(dressed.getByTestId('hq-hat-new-year')).toBeTruthy()
        expect(dressed.getByTestId('hq-hat-new-year')).toHaveStyle({ zIndex: 1 })
    })

    it('leans a seated torso without a 3D turn, so iOS keeps the hat in front of the head', () => {
        const transform = torsoTransform(10, 20)
        expect(transform.some(step => 'rotateX' in step)).toBe(false)
        expect(transform).toContainEqual({ scaleY: Math.cos((20 * Math.PI) / 180) })
    })

    it('turns arms and legs flat too: one 3D part made iOS draw the hat behind the head', () => {
        for (const angle of [0, 10, 75, 90, 170]) {
            const transform = limbTransform(5, angle)
            expect(transform.some(step => 'rotateX' in step)).toBe(false)
            expect(transform).toContainEqual({ scaleY: Math.cos((angle * Math.PI) / 180) })
        }
    })
})
