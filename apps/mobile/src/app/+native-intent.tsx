import { hangUpFromLink } from '@/call/call-control'
import { holdInvite } from '@/invites/invite-link'
import { isAuthCallback } from '@/lib/auth-callbacks'
import { holdSharedCopy } from '@/lib/crew-cubed-shared-copy'
import { holdShortcut } from '@/notifications/shortcut-link'

// On Android the browser hands an OAuth redirect back to the app as a deep link: the router must not
// open it as a screen. Nor a coworker's shortcut, which opens once the phone is in its workspace, nor
// the End button of a call, which hangs up the call on screen, nor an invitation, accepted once signed in.
// [CREW-CUBED] Nor a share link, which waits for the person to be signed in.
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string | null {
    return isAuthCallback(path) || holdShortcut(path) || hangUpFromLink(path) || holdInvite(path) || holdSharedCopy(path) ? null : path
}
