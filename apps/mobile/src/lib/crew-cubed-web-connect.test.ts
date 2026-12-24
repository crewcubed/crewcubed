import { cookieAssignments, cookieValues, popupOnly, startOf, startScript, startsOf, webConnectAvailable } from './crew-cubed-web-connect'

jest.mock('@/auth/supabase', () => ({ supabase: { auth: {} } }))
jest.mock('react-native-webview', () => ({ WebView: () => null }))

const decode = (value: string) => new TextDecoder().decode(Uint8Array.from(atob(value.replace(/^base64-/, '').replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))

describe('the web session cookie', () => {
    it('carries the session as base64url, the way the hub reads it', () => {
        const json = JSON.stringify({ access_token: 'a.b.c', refresh_token: '', user: { email: 'ü@x' } })
        expect(decode(cookieValues(json).join(''))).toBe(json)
    })

    it('splits a long session into numbered chunks', () => {
        const assignments = cookieAssignments(JSON.stringify({ access_token: 'x'.repeat(5000) }))
        expect(assignments).toHaveLength(3)
        expect(assignments[0]).toMatch(/^sb-[a-z0-9]+-auth-token\.0=base64-/)
        expect(assignments[2]).toMatch(/-auth-token\.2=/)
    })

    it('keeps a short session in one cookie', () => {
        expect(cookieAssignments('{}')[0]).toMatch(/^sb-[a-z0-9]+-auth-token=base64-/)
    })
})

describe('webConnectAvailable', () => {
    it('runs only the sign-ins the web route can finish', () => {
        expect(webConnectAvailable('composio')).toBe(true)
        expect(webConnectAvailable('managed')).toBe(true)
        expect(webConnectAvailable('oauth')).toBe(false)
        expect(webConnectAvailable('mcp')).toBe(false)
        expect(webConnectAvailable('app')).toBe(false)
        expect(webConnectAvailable(null)).toBe(false)
    })
})

describe('startOf', () => {
    const base = { agentId: 'c1', workspaceId: 7, title: 'Notion' }

    it("starts an app's own server on the web's MCP sign-in, with the server the service named", () => {
        expect(startOf({ ...base, kind: 'mcp', serverName: 'notion-k3x9ab', mcpUrl: 'https://mcp.notion.com/mcp' })).toEqual({ path: '/api/mcp/oauth/start', body: JSON.stringify({ agentId: 'c1', serverName: 'notion-k3x9ab', mcpUrl: 'https://mcp.notion.com/mcp' }) })
    })

    it('starts Composio and managed sign-ins by the app, as before', () => {
        expect(startOf({ ...base, kind: 'composio', key: 'gmail@k3x9ab' })).toEqual({ path: '/api/oauth/composio/start', body: JSON.stringify({ agentId: 'c1', key: 'gmail@k3x9ab' }) })
        expect(startOf({ ...base, kind: 'managed', key: 'facebook' }).path).toBe('/api/oauth/managed/facebook/start')
    })
})

describe('startsOf a Vault entry', () => {
    it('tries each sign-in the hub has for a Vault entry, the entry named, never a Crew Member', () => {
        const starts = startsOf({ kind: 'vault', vaultItemId: 'v1', slug: 'linear', workspaceId: 7, title: 'Linear' })
        expect(starts.map(start => start.path)).toEqual(['/api/oauth/composio/start', '/api/oauth/managed/linear/start', '/api/mcp/oauth/start'])
        expect(starts.map(start => JSON.parse(start.body))).toEqual([{ vaultItemId: 'v1' }, { vaultItemId: 'v1' }, { vaultItemId: 'v1', serverName: 'linear', mcpUrl: '' }])
    })

    it('tries Composio alone for an entry with no catalogue slug', () => {
        expect(startsOf({ kind: 'vault', vaultItemId: 'v1', slug: null, workspaceId: 7, title: 'Mine' })).toHaveLength(1)
    })
})

// The script as the web view runs it, against a hub that answers each start route in turn.
describe('the start script', () => {
    type Answer = { status: number; body: object }
    const vault = { kind: 'vault' as const, vaultItemId: 'v1', slug: 'agentmail', workspaceId: 7, title: 'AgentMail' }
    const noComposio: Answer = { status: 400, body: { code: 'noProviderConnectionToSetUp', error: 'AgentMail has no Composio connection to set up.' } }
    const noProvider: Answer = { status: 404, body: { code: 'unknownOAuthProvider', error: 'Unknown provider: agentmail' } }
    const otherServer: Answer = { status: 400, body: { code: 'vaultEntryOtherServer', error: 'Another server.' } }

    const run = async (answers: Answer[], request: Parameters<typeof startScript>[0] = vault) => {
        const posted: unknown[] = []
        const page = { location: { href: '' }, ReactNativeWebView: { postMessage: (text: string) => posted.push(JSON.parse(text)) } }
        let call = 0
        const hub = () => {
            const { status, body } = answers[call++]
            return Promise.resolve({ ok: status < 400, json: () => Promise.resolve(body) })
        }
        new Function('window', 'document', 'fetch', startScript(request, {}))(page, { cookie: '' }, hub)
        await new Promise(resolve => setTimeout(resolve, 0))
        return { posted, href: page.location.href, calls: call }
    }

    it("goes to an MCP app's own sign-in past the routes of other kinds", async () => {
        expect(await run([noComposio, noProvider, { status: 200, body: { authorizationUrl: 'https://clerk.example/authorize' } }])).toEqual({ posted: [], href: 'https://clerk.example/authorize', calls: 3 })
    })

    it("shows the app's own reason, never that it has no Composio connection", async () => {
        const refused = { status: 400, body: { code: 'clientRegistrationRefused', error: 'The server refused.' } }
        expect((await run([noComposio, noProvider, refused])).posted).toEqual([{ error: 'The server refused.' }])
    })

    it('hands an entry every route refuses as another kind to the browser (a second account)', async () => {
        expect((await run([noComposio, noProvider, otherServer])).posted).toEqual([{ otherKind: true }])
    })

    it("keeps a Crew Member's own refusal, whatever its code", async () => {
        expect((await run([noComposio], { kind: 'composio', agentId: 'c1', key: 'gmail', workspaceId: 7, title: 'Gmail' })).posted).toEqual([{ error: 'AgentMail has no Composio connection to set up.' }])
    })
})

describe('endOf', () => {
    it("reads the hub's answer on the result page", () => {
        const { endOf } = jest.requireActual('./crew-cubed-web-connect')
        expect(endOf({ type: 'composio-oauth-success' })).toEqual({ status: 'finished', hubSaid: 'success' })
        expect(endOf({ type: 'composio-oauth-error', error: 'The sign-in expired.' })).toEqual({ status: 'error', message: 'The sign-in expired.' })
    })

    it("takes an MCP success only for the server it asked", () => {
        const { endOf } = jest.requireActual('./crew-cubed-web-connect')
        expect(endOf({ type: 'mcp-oauth-success', serverName: 'notion' }, 'notion')).toEqual({ status: 'finished', hubSaid: 'success' })
        expect(endOf({ type: 'mcp-oauth-success', serverName: 'linear' }, 'notion').status).toBe('error')
        expect(endOf({ type: 'mcp-oauth-error', error: 'Denied' }, 'notion')).toEqual({ status: 'error', message: 'Denied' })
    })
})

describe('a sign-in that only finishes in a popup', () => {
    it("knows Google's popup page of a provider, and nothing else", () => {
        expect(popupOnly('https://elevenlabs.io/__/auth/handler?apiKey=x&authType=signInViaPopup')).toBe(true)
        expect(popupOnly('https://elevenlabs.io/app/sign-in')).toBe(false)
        expect(popupOnly('https://accounts.google.com/o/oauth2/auth')).toBe(false)
        expect(popupOnly('not a url')).toBe(false)
    })
})
