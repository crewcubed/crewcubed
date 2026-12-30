// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { act, renderHook, waitFor } from '@testing-library/react-native'

import type { Connector } from './connectors-model'
import { useConnectFlow } from './useConnectFlow'

const mockAdd = jest.fn()
const mockKey = jest.fn()
const mockConnect = jest.fn()
const mockVault = jest.fn()
jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }))
jest.mock('@/api/services', () => ({ readService: jest.fn() }))
jest.mock('@/api/vault', () => ({ addToVault: (...args: unknown[]) => mockAdd(...args), keyVaultEntry: (...args: unknown[]) => mockKey(...args), removeVaultEntry: jest.fn(), readWorkspaceVault: (...args: unknown[]) => mockVault(...args) }))
jest.mock('@/lib/add-service', () => ({ addService: jest.fn() }))
jest.mock('@/lib/oauth-connect', () => ({ runVaultConnect: (...args: unknown[]) => mockConnect(...args) }))

const signIn = { id: 'oauth', label: 'Sign in', kind: 'oauth' as const, recommended: true, inputs: [], requiresSecrets: false }
const apiKey = { id: 'api-key', label: 'API key', kind: 'key' as const, recommended: false, inputs: [], requiresSecrets: true }
const agentmail = { slug: 'agentmail', name: 'AgentMail', category: 'productivity', summary: '', can: '', icon: null, featuredRank: null, requiresSecrets: false, authMethods: [signIn, apiKey], installStatus: null, usagePrice: null } as Connector
const caller = { workspaceId: 7 }

async function connect(entries: object[], ends: 'success' | 'name' = 'success') {
    const door = { caller, entriesOf: () => entries, vault: { isAdmin: true }, reload: jest.fn() }
    const flow = await renderHook(() => useConnectFlow({ door: door as never, connector: agentmail, agentId: null, lending: {} as never }))
    await act(async () => flow.result.current.start())
    await waitFor(() => expect(flow.result.current.phase).toBe(ends))
}

describe('connecting an app from the Vault whose entry already waits', () => {
    beforeEach(() => {
        jest.clearAllMocks()
        mockConnect.mockResolvedValue({ status: 'connected' })
        mockVault.mockResolvedValue({ canRename: false, entries: [] })
        mockKey.mockResolvedValue({ status: 'needs_auth', itemId: 'v1', account: null })
    })

    it('switches an entry waiting for a key to the sign-in, then signs that same entry in', async () => {
        await connect([{ id: 'v1', state: 'toConnect', signsIn: false, account: null }])
        expect(mockKey).toHaveBeenCalledWith(caller, 'v1', {}, 'oauth')
        expect(mockConnect).toHaveBeenCalledWith(caller, 'v1')
        expect(mockAdd).not.toHaveBeenCalled()
    })

    it('signs in an entry that waits for its sign-in as it is', async () => {
        await connect([{ id: 'v1', state: 'toConnect', signsIn: true, account: null }])
        expect(mockKey).not.toHaveBeenCalled()
        expect(mockConnect).toHaveBeenCalledWith(caller, 'v1')
    })

    it('asks for the name of the account it switched and signed in, when the box keeps one', async () => {
        mockVault.mockResolvedValue({ canRename: true, entries: [{ id: 'v1', kind: 'service', slug: 'agentmail', name: 'AgentMail', account: 'crew@agentmail.to', state: 'connected' }] })
        await connect([{ id: 'v1', state: 'toConnect', signsIn: false, account: null }], 'name')
        expect(mockConnect).toHaveBeenCalledWith(caller, 'v1')
    })

    it('never replaces the key of an entry that worked and was lost', async () => {
        await connect([{ id: 'v1', state: 'signedOut', signsIn: false, account: null }])
        expect(mockKey).not.toHaveBeenCalled()
    })
})
