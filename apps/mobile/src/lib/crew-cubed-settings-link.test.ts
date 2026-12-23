// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { openSettingsLink } from '@/lib/crew-cubed-settings-link'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ router: { push: (href: string) => mockPush(href) } }))

const SERVICE = 'https://service.test'
beforeEach(() => mockPush.mockClear())

it('opens the screens the phone has', () => {
    expect(openSettingsLink(`${SERVICE}/open/notifications`, SERVICE)).toBe(true)
    expect(openSettingsLink(`${SERVICE}/open/preferences`, SERVICE)).toBe(true)
    expect(mockPush.mock.calls).toEqual([['/settings/notifications'], ['/settings']])
})

it('leaves every other link to the browser', () => {
    for (const url of [`${SERVICE}/open/members`, `${SERVICE}/open/storage?x=1`, 'https://else.test/open/storage', `${SERVICE}/s/storage`]) expect(openSettingsLink(url, SERVICE)).toBe(false)
    expect(openSettingsLink(`${SERVICE}/open/storage`, null)).toBe(false)
    expect(mockPush).not.toHaveBeenCalled()
})
