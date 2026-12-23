// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Chief's settings links (docs/crew-cubed/designs/chief-setup-and-coach.md): the screens the phone has open here, the
// others stay a page with the steps on the desktop.
import type { SettingsScreen } from '@rerun/contracts'
import { router, type Href } from 'expo-router'

import { SERVICE_ORIGIN } from '@/config/crew-cubed-service'

const SCREENS: Partial<Record<SettingsScreen, Href>> = { notifications: '/settings/notifications', storage: '/settings/storage', preferences: '/settings', profile: '/settings' }

export function openSettingsLink(url: string, service: string | null | undefined = SERVICE_ORIGIN): boolean {
    if (!service) return false
    const screen = (Object.keys(SCREENS) as SettingsScreen[]).find(name => url === `${service}/open/${name}`)
    const href = screen && SCREENS[screen]
    if (!href) return false
    router.push(href)
    return true
}
