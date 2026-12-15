import { Alert } from 'react-native'

import { showActionSheet } from '@/components/ui/system-dialogs'

import { showAppMenu } from './crew-cubed-app-menu'

jest.mock('@/components/ui/system-dialogs', () => ({ showActionSheet: jest.fn() }))

const texts = { disconnect: 'Disconnect account', remove: 'Remove app', cancel: 'Cancel', disconnectTitle: 'Disconnect Gmail?', disconnectBody: 'b', removeTitle: 'Remove Gmail?', removeBody: 'b' }

describe('showAppMenu', () => {
    beforeEach(() => jest.clearAllMocks())

    it('offers both actions for a connected app, and asks before disconnecting', () => {
        const onDisconnect = jest.fn()
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
        showAppMenu({ connected: true, texts, onDisconnect, onRemove: jest.fn() })
        const [request, select] = (showActionSheet as jest.Mock).mock.calls[0]
        expect(request.options).toEqual(['Disconnect account', 'Remove app', 'Cancel'])
        select(0)
        expect(onDisconnect).not.toHaveBeenCalled()
        const buttons = alert.mock.calls[0][2] as { onPress?: () => void }[]
        buttons[1].onPress?.()
        expect(onDisconnect).toHaveBeenCalled()
    })

    it('offers only removal for an app waiting on a sign-in', () => {
        showAppMenu({ connected: false, texts, onDisconnect: jest.fn(), onRemove: jest.fn() })
        expect((showActionSheet as jest.Mock).mock.calls[0][0].options).toEqual(['Remove app', 'Cancel'])
    })
})
