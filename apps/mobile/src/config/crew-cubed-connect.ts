// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The hub builds the phone's sign-in link for a tool (`/api/oauth/mobile/start`) on the address the app
// called, app.crewcubed.com, but serves that path only on Rerun's own host: on an organization's
// address it answers "Not found" (apps/ui/lib/brand/host-paths.ts, RERUN_ONLY_PATHS). The desktop and
// the web start the same sign-in on Rerun's host; the phone does too. The ticket is signed and names the
// workspace, so the host it is opened on changes nothing else.
export const RERUN_SIGN_IN_ORIGIN = 'https://app.rerun.build'

const RERUN_ONLY_SIGN_IN_PATH = '/api/oauth/mobile/'

export function signInUrlOnRerunHost(url: string): string {
    const parsed = new URL(url)
    if (!parsed.pathname.startsWith(RERUN_ONLY_SIGN_IN_PATH) || parsed.origin === RERUN_SIGN_IN_ORIGIN) return url
    return `${RERUN_SIGN_IN_ORIGIN}${parsed.pathname}${parsed.search}`
}
