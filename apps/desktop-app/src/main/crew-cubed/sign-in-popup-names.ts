// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

// The names the web app gives its sign-in windows (apps/ui/components/services/sign-in-popup.ts,
// ComposioConnect.tsx, ManagedConnect.tsx, McpOAuthAuthorize.tsx). Composio's opens straight on the
// provider, so it must stay in the app instead of going to the system browser like other sites.
const SIGN_IN_POPUP_NAMES = new Set(['rerun-sign-in', 'composio-oauth', 'managed-oauth', 'mcp-oauth'])

export const isSignInPopup = (frameName: string): boolean => SIGN_IN_POPUP_NAMES.has(frameName)
