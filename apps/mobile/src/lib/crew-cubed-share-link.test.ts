import { act, renderHook, waitFor } from '@testing-library/react-native'
import { Alert, Platform, Share } from 'react-native'

import { ServiceCallError, shareCrewMember } from '@/data/crew-cubed-service'

import { useShareCopyLink } from './crew-cubed-share-link'

jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 't' }, me: { workspace: { id: 7 } } }) }))
jest.mock('use-intl', () => ({ useTranslations: () => (key: string) => key }))
jest.mock('@/data/crew-cubed-service', () => ({ ...jest.requireActual('@/data/crew-cubed-service'), shareCrewMember: jest.fn() }))

const copyLink = jest.mocked(shareCrewMember)
const LINK = 'https://crewcubed.com/s/AbCdEfGhIjKlMnOpQrStUvWxYz012345'

beforeEach(() => {
    jest.restoreAllMocks()
    copyLink.mockReset()
    jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined })
    jest.spyOn(Alert, 'alert').mockImplementation(() => {})
})

describe("a Crew Member's Share", () => {
    it('shares our own link the service made, with the person and workspace signed in', async () => {
        copyLink.mockResolvedValue({ url: LINK, code: 'AbCdEfGhIjKlMnOpQrStUvWxYz012345' })
        const { result } = await renderHook(() => useShareCopyLink())
        await act(async () => result.current.share('scott'))
        await waitFor(() => expect(result.current.busy).toBe(false))
        expect(copyLink).toHaveBeenCalledWith({ accessToken: 't', workspaceId: 7 }, 'scott')
        expect(Share.share).toHaveBeenCalledWith(Platform.OS === 'ios' ? { url: LINK } : { message: LINK })
    })

    it("says why when the link can't be made, and shares nothing", async () => {
        copyLink.mockRejectedValue(new ServiceCallError('You can’t share this Crew Member.', 'noBoxAccess'))
        const { result } = await renderHook(() => useShareCopyLink())
        await act(async () => result.current.share('scott'))
        await waitFor(() => expect(result.current.busy).toBe(false))
        expect(Alert.alert).toHaveBeenCalledWith('failed', 'You can’t share this Crew Member.')
        expect(Share.share).not.toHaveBeenCalled()
    })
})
