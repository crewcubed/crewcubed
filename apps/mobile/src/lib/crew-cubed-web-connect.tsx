// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Connecting an app from the phone in our own window first; its link hands the sign-in to the browser
// (docs/crew-cubed/connect-apps.md). The web app's own route needs a web session, so a sheet holds a web
// view that carries the phone's session as the hub's cookie, starts the sign-in there, goes to the provider
// and back, and closes on the callback page.
//
// - The cookie gets no refresh token: a refresh from the web view would rotate the phone's own.
// - The web view never loads a page of the hub outside `/api/`: the hub's pages can sign a session out.
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { WebView, type WebViewNavigation } from 'react-native-webview'
import { useTranslations } from 'use-intl'
import { CREW_CUBED_SIGN_IN_STARTS, HUB_API_PREFIX, parseServiceRegistryKey } from '@rerun/contracts'

import { AppText } from '@/components/ui/AppText'
import { environment } from '@/config/environment'

const HUB_ORIGIN = new URL(environment.apiUrl).origin
// Read when used, not at import: the chat imports this file, and its tests run with no server set.
const cookieName = () => `sb-${new URL(environment.supabaseUrl).hostname.split('.')[0]}-auth-token`
const COOKIE_CHUNK = 3180
const COOKIE_MAX_AGE_S = 600
const MIN_TOKEN_LIFE_S = 15 * 60
// Google refuses a sign-in in a web view that says it is one. Each system says the browser it really has.
// ElevenLabs's page crashed in the Android web view while it called itself an iPhone (2026-12-21, cause not proven).
const SAFARI_USER_AGENT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const CHROME_USER_AGENT = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
const WEB_VIEW_USER_AGENT = Platform.OS === 'android' ? CHROME_USER_AGENT : SAFARI_USER_AGENT

// Managed sign-ins (Facebook, Typeform) are named after the app: the provider is the app's slug. The hub
// refuses them on an organization's workspace (docs/crew-cubed/connect-apps.md, known gap 2); the sheet shows why.
const START_PATHS = CREW_CUBED_SIGN_IN_STARTS
// A provider's Google sign-in that opens a popup (Firebase's handler page, ElevenLabs 2026-12-19) cannot finish here:
// the web view loads the popup in place of the page that waits for it, and the page is blank for good. The sign-in
// goes to the browser instead, as the sheet's own link does.
const POPUP_ONLY_PATHS = [/\/__\/auth\/handler$/]
const END_PATHS = [/^\/api\/oauth\/composio\/callback$/, /^\/api\/oauth\/claim$/, /^\/api\/oauth\/managed\/[^/]+\/callback$/, /^\/api\/mcp\/oauth\/callback$/]

export type WebConnectKind = keyof typeof START_PATHS
type ConnectBase = { agentId: string; workspaceId: number; title: string }
// `mcp` signs in to one MCP server of the app, named by the Crew Cubed service; the others to the app by its key.
// `vault` signs in an app of the workspace's Vault (the phone's Apps screen): the phone cannot read which
// kind of sign-in the entry uses, so the sheet asks each start route the hub has for a Vault entry in turn,
// and each refuses an entry of another kind (OTHER_KIND_CODES). A catalogue app's MCP server is named after its
// slug, except on a second account of the app (`agentmail-k3x9ab`), a name the phone cannot read: when every route
// refuses the entry as another kind, the sign-in goes on in the browser, on the route that reads the name itself.
export type WebConnectRequest =
    | (ConnectBase & { kind: Exclude<WebConnectKind, 'mcp'>; key: string })
    | (ConnectBase & { kind: 'mcp'; serverName: string; mcpUrl: string })
    | (Omit<ConnectBase, 'agentId'> & { kind: 'vault'; vaultItemId: string; slug: string | null })
// `browser`: the person asked to sign in in the browser instead, on Rerun's route (oauth-connect.ts), which
// returns through `rerun://oauth/callback`. iOS's auth session catches it itself; Android builds from APK 52 answer it
// (the intent filter in app.config.ts), and an older build has no link because its update never carries this code.
export type WebConnectEnd = { status: 'finished'; hubSaid: 'success' | 'unknown' } | { status: 'cancelled' } | { status: 'browser' } | { status: 'error'; message: string }

// The systems whose app answers the browser's `rerun://oauth/callback` return.
export const browserSignInAvailable = (): boolean => Platform.OS === 'ios' || Platform.OS === 'android'

type Pending = WebConnectRequest & { script: string; resolve: (end: WebConnectEnd) => void }

// iOS presents a modal only from the screen in front: under the app's own connect sheet (a native form sheet),
// the root's host shows nothing and the connect waits for ever (2026-12-19). That sheet mounts a host of its own,
// and the host mounted last shows the sign-in.
const hosts: ((pending: Pending) => void)[] = []
const show = (pending: Pending): boolean => {
    const host = hosts.at(-1)
    host?.(pending)
    return host !== undefined
}

export const webConnectAvailable = (kind: string | null | undefined): kind is Exclude<WebConnectKind, 'mcp'> => kind === 'composio' || kind === 'managed'

export async function runWebConnect(request: WebConnectRequest): Promise<WebConnectEnd> {
    if (hosts.length === 0) return { status: 'error', message: 'The sign-in could not open.' }
    const script = startScript(request, await freshSession())
    return new Promise(resolve => {
        if (!show({ ...request, script, resolve })) resolve({ status: 'error', message: 'The sign-in could not open.' })
    })
}

async function freshSession() {
    const { supabase } = await import('@/auth/supabase')
    const { data } = await supabase.auth.getSession()
    let session = data.session
    if (!session) throw new Error('Not signed in.')
    if ((session.expires_at ?? 0) - Date.now() / 1000 < MIN_TOKEN_LIFE_S) {
        const refreshed = await supabase.auth.refreshSession()
        if (refreshed.error || !refreshed.data.session) throw refreshed.error ?? new Error('Not signed in.')
        session = refreshed.data.session
    }
    return { access_token: session.access_token, refresh_token: '', expires_at: session.expires_at, expires_in: session.expires_in, token_type: session.token_type, user: session.user }
}

export function cookieValues(sessionJson: string): string[] {
    const encoded = `base64-${toBase64Url(sessionJson)}`
    const chunks: string[] = []
    for (let at = 0; at < encoded.length; at += COOKIE_CHUNK) chunks.push(encoded.slice(at, at + COOKIE_CHUNK))
    return chunks
}

export function cookieAssignments(sessionJson: string): string[] {
    const chunks = cookieValues(sessionJson)
    const attributes = `; path=/; max-age=${COOKIE_MAX_AGE_S}; samesite=lax; secure`
    const names = chunks.length === 1 ? [cookieName()] : chunks.map((_, index) => `${cookieName()}.${index}`)
    return names.map((name, index) => `${name}=${chunks[index]}${attributes}`)
}

function toBase64Url(text: string): string {
    const bytes = new TextEncoder().encode(text)
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
    let out = ''
    for (let i = 0; i < bytes.length; i += 3) {
        const [a, b = 0, c = 0] = [bytes[i], bytes[i + 1], bytes[i + 2]]
        const n = (a << 16) | (b << 8) | c
        out += alphabet[(n >> 18) & 63] + alphabet[(n >> 12) & 63]
        if (i + 1 < bytes.length) out += alphabet[(n >> 6) & 63]
        if (i + 2 < bytes.length) out += alphabet[n & 63]
    }
    return out
}

// How the hub's start routes say "not my kind of entry": no Composio connection, no such managed provider, another
// server. None is a reason to show: AgentMail, an MCP app, failed as "no Composio connection" (2026-12-24).
const OTHER_KIND_CODES = ['vaultEntryOtherServer', 'noProviderConnectionToSetUp', 'unknownOAuthProvider']

type Start = { path: string; body: string }

export function startsOf(request: WebConnectRequest): Start[] {
    if (request.kind !== 'vault') return [startOf(request)]
    const vaultItemId = request.vaultItemId
    const starts = [{ path: START_PATHS.composio(), body: JSON.stringify({ vaultItemId }) }]
    if (request.slug) {
        starts.push({ path: START_PATHS.managed(request.slug), body: JSON.stringify({ vaultItemId }) })
        starts.push({ path: START_PATHS.mcp(), body: JSON.stringify({ vaultItemId, serverName: request.slug, mcpUrl: '' }) })
    }
    return starts
}

export function startOf(request: Exclude<WebConnectRequest, { kind: 'vault' }>): Start {
    if (request.kind === 'mcp') return { path: START_PATHS.mcp(), body: JSON.stringify({ agentId: request.agentId, serverName: request.serverName, mcpUrl: request.mcpUrl }) }
    return { path: START_PATHS[request.kind](parseServiceRegistryKey(request.key).slug), body: JSON.stringify({ agentId: request.agentId, key: request.key }) }
}

export function startScript(request: WebConnectRequest, session: object): string {
    const cookies = cookieAssignments(JSON.stringify(session))
    return `(function () {
  var report = function (m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)) };
  var starts = ${JSON.stringify(startsOf(request))};
  var otherKind = ${JSON.stringify(request.kind === 'vault' ? OTHER_KIND_CODES : [])};
  var reason = null;
  var refusedAsOther = 0;
  var next = function (i) {
    if (i >= starts.length) return report(refusedAsOther === starts.length ? { otherKind: true } : { error: reason || 'The sign-in could not start.' });
    fetch(starts[i].path, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-workspace-id': ${JSON.stringify(String(request.workspaceId))} }, body: starts[i].body })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j } }) })
      .then(function (res) {
        if (res.ok && res.j && res.j.authorizationUrl) return (window.location.href = res.j.authorizationUrl);
        if (res.j && otherKind.indexOf(res.j.code) !== -1) refusedAsOther++;
        else if (res.j) reason = reason || res.j.error || res.j.message || null;
        next(i + 1);
      })
      .catch(function () { next(i + 1) });
  };
  try {
    ${JSON.stringify(cookies)}.forEach(function (c) { document.cookie = c });
    next(0);
  } catch (e) { report({ error: 'The sign-in could not start.' }) }
})(); true;`
}

const RESULT_WAIT_MS = 1500
const READ_RESULT = `window.ReactNativeWebView.postMessage(JSON.stringify({ result: typeof msg === 'undefined' ? null : msg })); true;`

type HubResult = { type?: string; error?: string; message?: string; serverName?: string }

// An MCP sign-in's answer names its server: a success for another server is not this one.
export function endOf(result: HubResult, serverName?: string): WebConnectEnd {
    if (result.type?.endsWith('-success') && (serverName === undefined || result.serverName === undefined || result.serverName === serverName)) return { status: 'finished', hubSaid: 'success' }
    if (result.type?.endsWith('-success')) return { status: 'error', message: 'The sign-in finished for another app.' }
    return { status: 'error', message: result.error || result.message || 'The sign-in could not finish.' }
}

export const popupOnly = (url: string) => {
    try {
        return POPUP_ONLY_PATHS.some(path => path.test(new URL(url).pathname))
    } catch {
        return false
    }
}

const onHub = (url: string) => url.startsWith(`${HUB_ORIGIN}/`) || url === HUB_ORIGIN
const hubPath = (url: string) => (onHub(url) ? new URL(url).pathname : null)

// Inside a native form sheet, mount this after the sheet's scroll view. react-native-screens (4.30) takes a view before
// it for a header and moves the scroll view down by that view's height: while the sign-in is open that is this modal,
// a full screen, and nothing moves the content back when it closes, so the sheet stays blank (AgentMail, 2026-12-24).
export function WebConnectHost() {
    const [pending, setPending] = useState<Pending | null>(null)
    const insets = useSafeAreaInsets()
    const tc = useTranslations('mobileCommon.actions')
    const tp = useTranslations('mobileProviders.oauth')
    const started = useRef(false)
    const ended = useRef(false)
    const webView = useRef<WebView<object>>(null)

    useEffect(() => {
        const host = (next: Pending) => {
            started.current = false
            ended.current = false
            setPending(next)
        }
        hosts.push(host)
        return () => {
            hosts.splice(hosts.indexOf(host), 1)
        }
    }, [])

    const finish = (end: WebConnectEnd) => {
        if (!pending) return
        pending.resolve(end)
        setPending(null)
    }

    const allowLoad = ({ url }: { url: string }) => {
        const path = hubPath(url)
        return path === null || path.startsWith(HUB_API_PREFIX) || path === '/favicon.ico'
    }

    // The result page holds the hub's answer in `msg` (apps/ui/lib/oauth/popup-result.ts): a success, or
    // the reason it refused. A page that says nothing within a moment ends as unknown.
    const onNavigation = (state: WebViewNavigation) => {
        if (browserSignInAvailable() && popupOnly(state.url)) return finish({ status: 'browser' })
        const path = hubPath(state.url)
        if (!path || !END_PATHS.some(end => end.test(path)) || state.loading || ended.current) return
        ended.current = true
        webView.current?.injectJavaScript(READ_RESULT)
        setTimeout(() => finish({ status: 'finished', hubSaid: 'unknown' }), RESULT_WAIT_MS)
    }

    return (
        <Modal visible={pending !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => finish({ status: 'cancelled' })}>
            {pending && (
                <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
                    <View style={styles.bar}>
                        <AppText variant="headline" numberOfLines={1} style={styles.title}>
                            {pending.title}
                        </AppText>
                        <Pressable accessibilityRole="button" hitSlop={12} onPress={() => finish({ status: 'cancelled' })}>
                            <AppText variant="body">{tc('cancel')}</AppText>
                        </Pressable>
                    </View>
                    <WebView
                        source={{ html: '<!doctype html><meta name="viewport" content="width=device-width"><body></body>', baseUrl: `${HUB_ORIGIN}/favicon.ico` }}
                        userAgent={WEB_VIEW_USER_AGENT}
                        incognito
                        sharedCookiesEnabled={false}
                        thirdPartyCookiesEnabled
                        setSupportMultipleWindows={false}
                        startInLoadingState
                        renderLoading={() => <ActivityIndicator style={styles.loading} />}
                        onShouldStartLoadWithRequest={allowLoad}
                        onNavigationStateChange={onNavigation}
                        ref={webView}
                        onLoadEnd={() => {
                            if (started.current) return
                            started.current = true
                            webView.current?.injectJavaScript(pending.script)
                        }}
                        onMessage={event => {
                            try {
                                const message = JSON.parse(event.nativeEvent.data) as { error?: string; otherKind?: boolean; result?: HubResult | null }
                                if (message.otherKind) finish(browserSignInAvailable() ? { status: 'browser' } : { status: 'error', message: 'The sign-in could not start.' })
                                if (message.error) finish({ status: 'error', message: message.error })
                                if (message.result) finish(endOf(message.result, pending.kind === 'mcp' ? pending.serverName : undefined))
                            } catch {}
                        }}
                    />
                    {browserSignInAvailable() && (
                        <Pressable accessibilityRole="button" hitSlop={8} style={styles.browser} onPress={() => finish({ status: 'browser' })}>
                            <AppText variant="footnote" tone="muted">
                                {tp('useBrowser')}
                            </AppText>
                        </Pressable>
                    )}
                </View>
            )}
        </Modal>
    )
}

const styles = StyleSheet.create({
    sheet: { flex: 1 },
    bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
    title: { flex: 1 },
    loading: { position: 'absolute', top: '45%', alignSelf: 'center' },
    browser: { alignSelf: 'center', paddingVertical: 12 },
})
