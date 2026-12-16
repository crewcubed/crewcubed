// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { renderHook, waitFor } from '@testing-library/react-native'

import { usePictureNames } from './crew-cubed-service'

const mockFiles = new Map<string, string>()

jest.mock('expo-file-system', () => {
    class Directory {
        name: string
        constructor(_base: string, name: string) {
            this.name = name
        }
        create() {}
    }
    class File {
        readonly path: string
        constructor(dir: Directory, name: string) {
            this.path = `${dir.name}/${name}`
        }
        get exists() {
            return mockFiles.has(this.path)
        }
        textSync() {
            return mockFiles.get(this.path) ?? ''
        }
        write(text: string) {
            mockFiles.set(this.path, text)
        }
    }
    return { Directory, File, Paths: { document: 'documents' } }
})
jest.mock('@/config/crew-cubed-service', () => ({ SERVICE_ORIGIN: 'https://s.test' }))
let mockWorkspace = 7
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: { access_token: 'token' }, me: { workspace: { id: mockWorkspace } } }) }))

const answer = (names: Record<string, string>) => new Response(JSON.stringify({ names }), { status: 200, headers: { 'content-type': 'application/json' } })

describe('library picture names on the phone', () => {
    const realFetch = globalThis.fetch
    afterEach(() => {
        globalThis.fetch = realFetch
    })

    it('keeps the names the service gives', async () => {
        mockWorkspace = 7
        globalThis.fetch = jest.fn(async () => answer({ 'img-chief': 'Chief' })) as unknown as typeof fetch
        const { result } = await renderHook(() => usePictureNames())
        await waitFor(() => expect(result.current).toEqual({ 'img-chief': 'Chief' }))
        expect(JSON.parse(mockFiles.get('crew-cubed-picture-names/7.json') ?? '{}')).toEqual({ 'img-chief': 'Chief' })
    })

    it('shows the kept names from the first frame, before the service answers', async () => {
        mockWorkspace = 8
        mockFiles.set('crew-cubed-picture-names/8.json', JSON.stringify({ 'img-chief': 'Chief' }))
        globalThis.fetch = jest.fn(() => new Promise<Response>(() => {})) as unknown as typeof fetch
        const { result } = await renderHook(() => usePictureNames())
        expect(result.current).toEqual({ 'img-chief': 'Chief' })
    })
})
