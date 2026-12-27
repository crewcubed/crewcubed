import * as WebBrowser from 'expo-web-browser'
import { Linking } from 'react-native'

import { openBillingPage } from '@/lib/crew-cubed-billing'

const PAGE = 'https://billing.stripe.com/p/session/x'

describe('the billing page', () => {
    const sheet = jest.spyOn(WebBrowser, 'openBrowserAsync')
    const browser = jest.spyOn(Linking, 'openURL')
    beforeEach(() => {
        sheet.mockReset().mockResolvedValue({ type: WebBrowser.WebBrowserResultType.CANCEL })
        browser.mockReset().mockResolvedValue(undefined)
    })

    it('opens over the app, as a card', async () => {
        await openBillingPage(PAGE)
        expect(sheet).toHaveBeenCalledWith(PAGE, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET })
        expect(browser).not.toHaveBeenCalled()
    })

    it("goes to the phone's browser when it cannot open over the app", async () => {
        sheet.mockRejectedValue(new Error('no browser'))
        await openBillingPage(PAGE)
        expect(browser).toHaveBeenCalledWith(PAGE)
    })

    it('opens nothing but a web page', async () => {
        await openBillingPage('javascript:alert(1)')
        expect(sheet).not.toHaveBeenCalled()
        expect(browser).not.toHaveBeenCalled()
    })
})
