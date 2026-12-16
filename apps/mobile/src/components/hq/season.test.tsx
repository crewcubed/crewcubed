// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { render } from '@testing-library/react-native'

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
})
