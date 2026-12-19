// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Connecting an app signs in in the default browser, the way Rerun's own app does (Jason, 2026-12-19). The hub
// closes that route on white-label addresses (`RERUN_ONLY_PATHS`, apps/ui/lib/brand/host-paths.ts), so the
// browser opens it on Rerun's address, which runs the same servers and takes the same signed ticket. The
// browser comes back through `rerun-desktop://oauth/callback`, which the app registers (channelSchemes), and
// the app claims the sign-in on app.crewcubed.com as Rerun's does.
export const RERUN_SIGN_IN_ORIGIN = 'https://app.rerun.build'
const APP_SIGN_IN_PATH = '/api/oauth/mobile/'

export function throughRerunSignIn(url: string, hubOrigin: string | null): string {
    let parsed: URL
    try {
        parsed = new URL(url)
    } catch {
        return url
    }
    if (!hubOrigin || parsed.origin !== new URL(hubOrigin).origin || !parsed.pathname.startsWith(APP_SIGN_IN_PATH)) return url
    return `${RERUN_SIGN_IN_ORIGIN}${parsed.pathname}${parsed.search}`
}
