// [CREW-CUBED] Billing (card, invoices, cancelling) shows in the system's browser sheet over the app, and closes back
// to it, a card from the bottom on the iPhone as Upgrades is (Jason, 2026-12-27). Paying for something new still goes to the phone's own browser.
import * as WebBrowser from 'expo-web-browser'

import { isWebUrl, openInPhoneBrowser } from '@/lib/url'

export async function openBillingPage(url: string): Promise<void> {
    if (!isWebUrl(url)) return
    try {
        await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET })
    } catch {
        // An Android phone with no browser that can show a page over an app.
        await openInPhoneBrowser(url)
    }
}
