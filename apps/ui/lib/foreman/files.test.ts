import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import type { WorkspaceContext } from '@/app/api/_auth/ownership'

import { FOREMAN_FILES_BUCKET, foremanFileKey } from './files'

const attacker = { workspace: { id: 999736 } as WorkspaceContext['workspace'], userId: 'attacker-user' }
const victim = { workspace: { id: 999636 } as WorkspaceContext['workspace'], userId: 'victim-user' }
const victimFolder = `${victim.workspace.id}/${victim.userId}/sess-v`

const normalPaths = ['notes/My report (final) é.txt', 'voice.webm', 'chat-uploads/mf3k2-a1b2-100% done.txt', 'chat-uploads/What next?.md']

// RER-1778: the key is handed to the service-role storage client inside a URL. Each payload below
// once left the caller's folder there, either through the URL parser of `fetch` or through the `//`
// that upload merges before it builds the URL.
const traversals = {
    'percent-encoded parent segments': `%2e%2e/%2e%2e/%2e%2e/${victimFolder}/secret.txt`,
    'plaintext parent segments': `../../../${victimFolder}/secret.txt`,
    'empty segments merged by upload': `%zz//////%2e%2e/%2e%2e/%2e%2e/%2e%2e/${victimFolder}/secret.txt`,
    'empty segments and tabs inside the dots': `a//////.\t./.\t./.\t./.\t./${victimFolder}/secret.txt`,
    'a malformed escape before the encoded dots': `%zz/%2e%2e/%2e%2e/%2e%2e/%2e%2e/${victimFolder}/secret.txt`,
    'encoded separators': `..%2f..%2f..%2f${victimFolder}/secret.txt`,
    'a last segment the URL trims to a parent': 'a/.. ',
    'a backslash': `..\\..\\..\\${victimFolder}\\secret.txt`,
}

describe('foremanFileKey', () => {
    it('keeps a normal attachment under the caller folder', () => {
        expect(foremanFileKey(attacker, 'sess-1', 'notes/My report (final) é.txt')).toBe('999736/attacker-user/sess-1/notes/My report (final) é.txt')
        expect(foremanFileKey(attacker, '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed', 'voice.webm')).toBe('999736/attacker-user/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed/voice.webm')
        for (const path of normalPaths) expect(() => foremanFileKey(attacker, 'sess-1', path)).not.toThrow()
    })

    for (const [label, path] of Object.entries(traversals)) {
        it(`refuses ${label}`, () => {
            expect(() => foremanFileKey(attacker, 'sess-1', path)).toThrow()
        })
    }

    it('refuses a session id that is not an identifier', () => {
        for (const sessionId of ['%2e%2e', '../../other', '.\t.', '.', '', 'a/b', 'a%2fb']) {
            expect(() => foremanFileKey(attacker, sessionId, `victim-user/sess-v/secret.txt`)).toThrow()
        }
    })
})

describe('foremanFileKey through the storage client', () => {
    const requested: string[] = []
    const recordingFetch: typeof fetch = async (input, init) => {
        requested.push(new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url).pathname)
        if ((init?.method ?? 'GET') === 'GET') return new Response('bytes')
        return Response.json({ Key: 'key', Id: 'id' })
    }
    const storage = createClient('http://storage.test', 'service-role-key', { global: { fetch: recordingFetch } }).storage.from(FOREMAN_FILES_BUCKET)
    const callerFolder = `/storage/v1/object/${FOREMAN_FILES_BUCKET}/${attacker.workspace.id}/${attacker.userId}/sess-1/`

    // Whatever storage-js does with a key on its way to the URL, a key the builder lets through must
    // still be requested under the caller's folder, for an upload as for a download.
    it('never requests a path outside the caller folder', async () => {
        for (const path of [...normalPaths, ...Object.values(traversals)]) {
            let key: string
            try {
                key = foremanFileKey(attacker, 'sess-1', path)
            } catch {
                continue
            }
            requested.length = 0
            await storage.upload(key, new Uint8Array([1]), { contentType: 'text/plain', upsert: true })
            await storage.download(key)
            expect(requested).toHaveLength(2)
            for (const pathname of requested) expect(pathname.startsWith(callerFolder), `${path} -> ${pathname}`).toBe(true)
        }
    })
})
