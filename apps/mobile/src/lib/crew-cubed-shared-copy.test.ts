import { act, renderHook } from '@testing-library/react-native'

import { holdSharedCopy, useSharedCopyTarget } from './crew-cubed-shared-copy'

const CODE = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345'

describe('a share link opening the app', () => {
    it('waits for the person to be in, then opens the shared Crew Member once', async () => {
        const { result } = await renderHook(() => useSharedCopyTarget())
        expect(result.current.href).toBeNull()
        await act(async () => expect(holdSharedCopy(`crewcubed://share/${CODE}`)).toBe(true))
        expect(result.current.href).toEqual({ pathname: '/share/[code]', params: { code: CODE } })
        await act(async () => result.current.opened())
        expect(result.current.href).toBeNull()
    })

    it('takes the path the router hands over, and leaves every other link to the router', () => {
        expect(holdSharedCopy(`/share/${CODE}`)).toBe(true)
        expect(holdSharedCopy('/share/short')).toBe(false)
        expect(holdSharedCopy(`/share/${CODE}/x`)).toBe(false)
        expect(holdSharedCopy('/chat/general?workspace=7')).toBe(false)
    })
})
