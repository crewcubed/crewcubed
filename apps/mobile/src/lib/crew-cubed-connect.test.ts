import { Platform } from 'react-native'
import { ServiceCallError } from '@/data/crew-cubed-service'


import { connectOnCrewCubedHub, connectVaultOnCrewCubedHub, throughRerunSignIn } from './crew-cubed-connect'

const mockReadService = jest.fn()
const mockRunWebConnect = jest.fn()
const mockCallService = jest.fn()
const mockReadVault = jest.fn()
jest.mock('@/api/vault', () => ({ readWorkspaceVault: (...args: unknown[]) => mockReadVault(...args) }))

jest.mock('@/api/services', () => ({ readService: (...args: unknown[]) => mockReadService(...args) }))
jest.mock('@/config/crew-cubed-service', () => ({ SERVICE_ORIGIN: 'https://service.test' }))
const mockShowActionSheet = jest.fn()
jest.mock('@/components/ui/system-dialogs', () => ({ showActionSheet: (request: unknown, onSelect: (index: number) => void) => mockShowActionSheet(request, onSelect) }))
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: null, me: null }) }))
jest.mock('@/data/crew-cubed-service', () => ({ ...jest.requireActual('@/data/crew-cubed-service'), callService: (...args: unknown[]) => mockCallService(...args) }))
jest.mock('@/lib/crew-cubed-web-connect', () => ({
    runWebConnect: (request: unknown) => mockRunWebConnect(request),
    webConnectAvailable: (kind: string | null) => kind === 'composio' || kind === 'managed',
    browserSignInAvailable: () => ['ios', 'android'].includes(jest.requireActual('react-native').Platform.OS),
}))

// iOS signs in through Rerun's address; Android keeps the sheet until a build of it answers rerun://.

const caller = { accessToken: 't', workspaceId: 7 }
const waiting = (pendingAuth: string | null) => ({ name: 'Notion', pendingAuth, installStatus: pendingAuth ? 'needs_auth' : null })

beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] })
    mockReadService.mockReset()
    mockRunWebConnect.mockReset()
    mockCallService.mockReset()
    mockShowActionSheet.mockReset()
    mockReadVault.mockReset()
})
afterEach(() => jest.useRealTimers())

const run = async (slug = 'notion') => {
    const outcome = connectOnCrewCubedHub(caller, 'c1', slug)
    await jest.runAllTimersAsync()
    return outcome
}

describe('connecting an OAuth app from the phone', () => {
    it('asks the service for the server, signs in to it in the sheet, has the service mark it, and reads it back', async () => {
        mockReadService.mockResolvedValueOnce(waiting('oauth')).mockResolvedValueOnce({ ...waiting('oauth'), installStatus: 'active' })
        mockCallService.mockResolvedValueOnce({ kind: 'oauth', serverName: 'notion', mcpUrl: 'https://mcp.notion.com/mcp' }).mockResolvedValueOnce(undefined)
        mockRunWebConnect.mockResolvedValue({ status: 'finished', hubSaid: 'success' })
        expect(await run()).toEqual({ status: 'connected' })
        expect(mockCallService.mock.calls[0][2]).toBe('/v1/crew-members/c1/sign-in/notion')
        expect(mockRunWebConnect).toHaveBeenCalledWith({ kind: 'mcp', agentId: 'c1', serverName: 'notion', mcpUrl: 'https://mcp.notion.com/mcp', workspaceId: 7, title: 'Notion' })
        expect(mockCallService.mock.calls[1].slice(2)).toEqual(['/v1/crew-members/c1/sign-in/notion', null, { method: 'POST' }])
    })

    it("shows the service's word when it cannot mark the app connected, and marks nothing after a cancel", async () => {
        mockReadService.mockResolvedValue(waiting('oauth'))
        mockCallService.mockResolvedValueOnce({ kind: 'oauth', serverName: 'notion', mcpUrl: 'https://x.test' }).mockRejectedValueOnce(new ServiceCallError('Crew Cubed needs an update to finish connecting this app. Tell Crew Cubed support.', 'hubChanged'))
        mockRunWebConnect.mockResolvedValue({ status: 'finished', hubSaid: 'success' })
        expect(await run()).toEqual({ status: 'error', message: 'Crew Cubed needs an update to finish connecting this app. Tell Crew Cubed support.' })

        mockCallService.mockReset().mockResolvedValueOnce({ kind: 'oauth', serverName: 'notion', mcpUrl: 'https://x.test' })
        mockRunWebConnect.mockResolvedValue({ status: 'cancelled' })
        await run()
        expect(mockCallService).toHaveBeenCalledTimes(1)
    })

    it('encodes a second account key', async () => {
        mockReadService.mockResolvedValue(waiting('oauth'))
        mockCallService.mockRejectedValue(new Error('down'))
        await run('notion@k3x9ab')
        expect(mockCallService.mock.calls[0][2]).toBe('/v1/crew-members/c1/sign-in/notion%40k3x9ab')
    })

    it('never says connected while the hub still reads the app as waiting', async () => {
        mockReadService.mockResolvedValue(waiting('oauth'))
        mockCallService.mockResolvedValue({ kind: 'oauth', serverName: 'notion', mcpUrl: 'https://mcp.notion.com/mcp' })
        mockRunWebConnect.mockResolvedValue({ status: 'finished', hubSaid: 'success' })
        const outcome = await run()
        expect(outcome?.status).toBe('error')
        expect(outcome).toMatchObject({ message: expect.stringContaining('Notion') })
        expect(JSON.stringify(outcome)).not.toMatch(/desktop/i)
    })

    it("shows the service's refusal, and hands a server it cannot name to Rerun's route", async () => {
        mockReadService.mockResolvedValue(waiting('oauth'))
        mockCallService.mockRejectedValueOnce(new ServiceCallError('You can’t change the apps of this Crew Member.', 'noBoxAccess'))
        expect(await run()).toEqual({ status: 'error', message: 'You can’t change the apps of this Crew Member.' })
        // iOS and Android (APK 52 on) take the browser's `rerun://` return; any other platform keeps the plain line.
        const unnamed = Platform.OS === 'ios' || Platform.OS === 'android' ? null : { status: 'error' }
        mockCallService.mockRejectedValueOnce(new ServiceCallError('Crew Cubed answered 502.', null))
        expect(await run()).toEqual(unnamed && expect.objectContaining(unnamed))
        mockCallService.mockRejectedValueOnce(new ServiceCallError("ElevenLabs can't be connected from the app yet. Tell Crew Cubed support.", 'signInUnknown'))
        expect(await run()).toEqual(unnamed && expect.objectContaining(unnamed))
        mockCallService.mockResolvedValueOnce({ kind: 'app', accounts: [] })
        expect(await run()).toEqual(unnamed && expect.objectContaining(unnamed))
        expect(mockRunWebConnect).not.toHaveBeenCalled()
    })

    it('keeps reading back a sign-in that reached its end page without a word from the hub', async () => {
        mockReadService
            .mockResolvedValueOnce(waiting('oauth'))
            .mockResolvedValueOnce(waiting('oauth'))
            .mockResolvedValueOnce(waiting('oauth'))
            .mockResolvedValueOnce(waiting('oauth'))
            .mockResolvedValueOnce(waiting('oauth'))
            .mockResolvedValue({ ...waiting('oauth'), installStatus: 'active' })
        mockCallService.mockResolvedValue({ kind: 'oauth', serverName: 'notion', mcpUrl: 'https://x.test' })
        mockRunWebConnect.mockResolvedValue({ status: 'finished', hubSaid: 'unknown' })
        expect(await run()).toEqual({ status: 'connected' })
    })

    it('reads a cancelled sign-in back once', async () => {
        mockReadService.mockResolvedValueOnce(waiting('oauth')).mockResolvedValueOnce({ ...waiting('oauth'), installStatus: 'active' })
        mockCallService.mockResolvedValue({ kind: 'oauth', serverName: 'notion', mcpUrl: 'https://x.test' })
        mockRunWebConnect.mockResolvedValue({ status: 'cancelled' })
        expect(await run()).toEqual({ status: 'connected' })

        mockReadService.mockReset().mockResolvedValue(waiting('oauth'))
        expect(await run()).toEqual({ status: 'cancelled' })
    })
})

describe('the other kinds of sign-in', () => {
    it('keeps Composio on the sheet, and takes the hub at its word', async () => {
        mockReadService.mockResolvedValue({ ...waiting('composio'), name: 'Gmail' })
        mockRunWebConnect.mockResolvedValue({ status: 'finished', hubSaid: 'success' })
        expect(await run('gmail')).toEqual({ status: 'connected' })
        expect(mockRunWebConnect).toHaveBeenCalledWith({ kind: 'composio', agentId: 'c1', key: 'gmail', workspaceId: 7, title: 'Gmail' })
        expect(mockCallService).not.toHaveBeenCalled()
    })

    it('hands an app with nothing to sign in to back to Rerun', async () => {
        mockReadService.mockResolvedValue(waiting(null))
        expect(await run()).toBeNull()
    })

    it('never points a paid app to the desktop', async () => {
        mockReadService.mockResolvedValue({ ...waiting('app'), name: 'LinkedIn Pro' })
        mockCallService.mockResolvedValue({ kind: 'app', accounts: [] })
        const outcome = await run('linkedin-pro')
        expect(outcome).toMatchObject({ status: 'error', message: expect.stringContaining('No LinkedIn Pro account') })
        expect(JSON.stringify(outcome)).not.toMatch(/desktop|web app/i)
    })
})

describe("picking a paid app's account", () => {
    const accounts = [{ id: 'conn-1', name: 'LinkedIn', account: 'Ann Smith' }, { id: 'conn-2', name: 'LinkedIn' }]

    it('lends the picked account and reads the app back', async () => {
        mockReadService.mockResolvedValueOnce({ ...waiting('app'), name: 'LinkedIn Pro' }).mockResolvedValueOnce({ installStatus: 'active' })
        mockCallService.mockResolvedValueOnce({ kind: 'app', accounts }).mockResolvedValueOnce(undefined)
        mockShowActionSheet.mockImplementation((_request, onSelect) => onSelect(1))
        expect(await run('linkedin-pro')).toEqual({ status: 'connected' })
        expect(mockShowActionSheet.mock.calls[0][0]).toMatchObject({ options: ['LinkedIn · Ann Smith', 'LinkedIn', expect.any(String)], cancelButtonIndex: 2 })
        expect(mockCallService.mock.calls[1].slice(2)).toEqual(['/v1/crew-members/c1/accounts', null, { method: 'POST', body: { entryId: 'conn-2' } }])
    })

    it('lends nothing when the picker is cancelled', async () => {
        mockReadService.mockResolvedValue({ ...waiting('app'), name: 'LinkedIn Pro' })
        mockCallService.mockResolvedValueOnce({ kind: 'app', accounts })
        mockShowActionSheet.mockImplementation((_request, onSelect) => onSelect(2))
        expect(await run('linkedin-pro')).toEqual({ status: 'cancelled' })
        expect(mockCallService).toHaveBeenCalledTimes(1)
    })

    it("shows the service's refusal to lend", async () => {
        mockReadService.mockResolvedValue({ ...waiting('app'), name: 'LinkedIn Pro' })
        mockCallService.mockResolvedValueOnce({ kind: 'app', accounts }).mockRejectedValueOnce(new ServiceCallError('You can’t change the apps of this Crew Member.', 'noBoxAccess'))
        mockShowActionSheet.mockImplementation((_request, onSelect) => onSelect(0))
        expect(await run('linkedin-pro')).toEqual({ status: 'error', message: 'You can’t change the apps of this Crew Member.' })
    })
})

describe("connecting an app of the workspace's Vault from the Apps screen", () => {
    const vault = (state: string) => ({ entries: [{ id: 'v1', slug: 'linear', name: 'Linear', state }] })
    const connectVault = async () => {
        const outcome = connectVaultOnCrewCubedHub(caller, 'v1')
        await jest.runAllTimersAsync()
        return outcome
    }

    it('signs the entry in through the sheet, has the service turn it active, and reads it back', async () => {
        mockReadVault.mockResolvedValueOnce(vault('toConnect')).mockResolvedValueOnce(vault('connected'))
        mockRunWebConnect.mockResolvedValue({ status: 'finished', hubSaid: 'success' })
        mockCallService.mockResolvedValue(undefined)
        expect(await connectVault()).toEqual({ status: 'connected' })
        expect(mockRunWebConnect).toHaveBeenCalledWith({ kind: 'vault', vaultItemId: 'v1', slug: 'linear', workspaceId: 7, title: 'Linear' })
        expect(mockCallService.mock.calls[0].slice(2)).toEqual(['/v1/vault/v1/signed-in', null, { method: 'POST' }])
    })

    it("shows the sheet's error, marks nothing after a cancel, and never says connected while the entry still waits", async () => {
        mockReadVault.mockResolvedValue(vault('toConnect'))
        mockRunWebConnect.mockResolvedValueOnce({ status: 'error', message: 'Refused.' })
        expect(await connectVault()).toEqual({ status: 'error', message: 'Refused.' })
        mockRunWebConnect.mockResolvedValueOnce({ status: 'cancelled' })
        expect(await connectVault()).toEqual({ status: 'cancelled' })
        expect(mockCallService).not.toHaveBeenCalled()
        mockRunWebConnect.mockResolvedValueOnce({ status: 'finished', hubSaid: 'unknown' })
        mockCallService.mockResolvedValue(undefined)
        expect((await connectVault())?.status).toBe('error')
    })
})

describe("the sheet's \"Use your browser\" link", () => {
    it("hands the sign-in back to Rerun's route, marking nothing", async () => {
        mockRunWebConnect.mockResolvedValue({ status: 'browser' })
        mockReadService.mockResolvedValue(waiting('composio'))
        expect(await run()).toBeNull()
        mockReadService.mockResolvedValue(waiting('oauth'))
        mockCallService.mockResolvedValueOnce({ kind: 'oauth', serverName: 'notion', mcpUrl: 'https://mcp.notion.com/mcp' })
        expect(await run()).toBeNull()
        mockReadVault.mockResolvedValue({ entries: [{ id: 'v1', slug: 'linear', name: 'Linear', state: 'toConnect' }] })
        const vaultOutcome = connectVaultOnCrewCubedHub(caller, 'v1')
        await jest.runAllTimersAsync()
        expect(await vaultOutcome).toBeNull()
        expect(mockCallService).toHaveBeenCalledTimes(1)
    })
})

describe("opening Rerun's sign-in route on Rerun's address", () => {
    it("moves our hub's sign-in link to Rerun's address, keeping its ticket", () => {
        expect(throughRerunSignIn('https://app.crewcubed.com/api/oauth/mobile/start?t=abc.def')).toBe('https://app.rerun.build/api/oauth/mobile/start?t=abc.def')
        expect(throughRerunSignIn('https://evil.test/api/oauth/mobile/start?t=x')).toBe('https://evil.test/api/oauth/mobile/start?t=x')
        expect(throughRerunSignIn('not a url')).toBe('not a url')
    })
})
