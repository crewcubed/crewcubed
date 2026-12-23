// The settings screens Chief can open for somebody (docs/crew-cubed/designs/chief-setup-and-coach.md): a link the desktop app
// turns into that screen (apps/desktop-app/src/main/crew-cubed/open-settings.ts), and anywhere else a page with the steps.
import { SETTINGS_SCREENS, type SettingsScreen } from '@rerun/contracts'

import { page } from './share-page.js'

export const SCREEN_NAMES: Record<SettingsScreen, { name: string; what: string }> = {
    general: { name: 'General', what: 'the name, the logo, the language and the time zone of the workspace' },
    privacy: { name: 'Privacy', what: 'where AI runs and what it reads' },
    members: { name: 'Members', what: 'who is in the workspace, and their role' },
    roles: { name: 'Roles', what: 'what each role can do' },
    usage: { name: 'Usage', what: 'what the crew used, day by day' },
    storage: { name: 'Storage', what: 'what takes up the disk' },
    audit_log: { name: 'Audit Log', what: 'who changed what, and when' },
    notifications: { name: 'Notifications', what: 'what reaches you, and where' },
    profile: { name: 'Profile', what: 'your photo and your name' },
    security: { name: 'Security', what: 'two-step verification, passkeys and sessions' },
    preferences: { name: 'Preferences', what: 'the language, the theme and the text size' },
}

const MY_ACCOUNT: readonly SettingsScreen[] = ['profile', 'security', 'preferences']

export const stepsTo = (screen: SettingsScreen) =>
    MY_ACCOUNT.includes(screen) ? `In the Crew Cubed desktop app, click your name at the bottom left, then ${SCREEN_NAMES[screen].name}.` : `In the Crew Cubed desktop app, click your workspace's name at the top left, then Settings, then ${SCREEN_NAMES[screen].name}.`

export function screenPage(asked: string): Response {
    const screen = SETTINGS_SCREENS.find(name => name === asked)
    if (!screen) return page('Settings', '', `<h1>This screen does not exist</h1><p class="lead">Open the Crew Cubed desktop app, click your workspace's name at the top left, then Settings.</p>`, 404)
    const { name, what } = SCREEN_NAMES[screen]
    return page(name, '', `<h1>${name}</h1><p class="lead">Here you see ${what}.</p><div class="card"><h2>How to get there</h2><p>${stepsTo(screen)}</p><p>In an up-to-date desktop app, the link in Chief's chat opens it for you.</p></div><p class="note">Some screens need an admin.</p>`)
}
