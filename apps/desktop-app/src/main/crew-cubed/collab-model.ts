// [CREW-CUBED] Crew Collab. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The rules of the Crew Collab view, without Electron.

import { collabOrigin } from '@rerun/contracts'
import { DEFAULT_SERVER_URL } from '../../shared/crew-cubed-brand'
import { decidePermission, type PermissionRequest } from '../permission-policy'

// The address a build carries goes with our own hub only: a person signed in to another server never has
// their token sent to Collab. `override` is a developer's, for a stand-in beside a local hub.
export function collabFor(hub: string | null, built: string, override: string | undefined): string | null {
    if (!hub) return null
    if (override) return collabOrigin(override)
    return hub === DEFAULT_SERVER_URL ? collabOrigin(built) : null
}

const GRANTED = new Set(['media', 'notifications', 'clipboard-sanitized-write'])

export function decideCollabPermission(request: PermissionRequest, origin: string): boolean {
    return GRANTED.has(request.permission) && decidePermission(request, origin)
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

// What the view says while it opens, or when it can't: a page without a script.
export function noticePage(text: string, button: { label: string; href: string } | null): string {
    const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Crew Collab</title><style>
:root{color-scheme:light dark}
body{margin:0;height:100vh;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;box-sizing:border-box;text-align:center;font:14px/1.5 system-ui,sans-serif;background:light-dark(#fafafa,#0a0a0a);color:light-dark(#525252,#a3a3a3)}
p{margin:0;max-width:360px}
a{padding:6px 16px;border-radius:8px;font-weight:500;text-decoration:none;background:light-dark(#0a0a0a,#fafafa);color:light-dark(#fafafa,#0a0a0a)}
a:focus-visible{outline:2px solid #6b7cff;outline-offset:2px}
</style><p role="status">${escape(text)}</p>${button ? `<a href="${escape(button.href)}" role="button">${escape(button.label)}</a>` : ''}</html>`
    return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
}
