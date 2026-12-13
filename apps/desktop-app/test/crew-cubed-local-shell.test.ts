// [CREW-CUBED] The local Quick Ask, notch island and coworker dock (docs/crew-cubed/local-shell-pages.md).
import { COWORKER_DOCK_FOREMAN_ID, type CoworkerDockState, type PendingHitl } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'
import { askCoworker, readRequest, sendReply } from '../src/main/crew-cubed/local-shell/hub-calls'
import { chiefOf, conversationPath, crewShellPageUrl, isCrewShellUrl, replyBodyOf, requestOf, wantsLocalShell, workspaceIdOf, pictureAddressesOf } from '../src/main/crew-cubed/local-shell/model'
import type { HubFetch } from '../src/main/crew-cubed/hub-session'
import { crewShellPageOf } from '../src/shared/crew-shell/channels'

const SESSION = '3f2b8a1e-6c4d-4f1a-9b7e-2d5c8e9f0a1b'

function state(names: string[], workspaceKey?: string): CoworkerDockState {
    return { coworkers: names.map((name, index) => ({ id: `a${index}`, name, mood: 'idle', pending: 0 })), workspaceKey }
}

function pending(kind: PendingHitl['kind'], input: Record<string, unknown>): PendingHitl {
    return { kind, toolCallId: 'call-1', input, output: undefined }
}

type Call = { url: string; init: Parameters<HubFetch>[1] }

function fakeHub(response: () => Response): { fetch: HubFetch; calls: Call[] } {
    const calls: Call[] = []
    return {
        calls,
        fetch: async (url, init) => {
            calls.push({ url, init })
            return response()
        },
    }
}

describe('which server gets the local pages', () => {
    it('follows the brand, then Crew Cubed’s domain, then the override', () => {
        expect(wantsLocalShell('https://hub.example.org', true, undefined)).toBe(true)
        expect(wantsLocalShell('https://app.crewcubed.com', false, undefined)).toBe(true)
        expect(wantsLocalShell('https://crewcubed.com', false, undefined)).toBe(true)
        expect(wantsLocalShell('https://evilcrewcubed.com', false, undefined)).toBe(false)
        expect(wantsLocalShell('https://app.rerun.build', false, undefined)).toBe(false)
        expect(wantsLocalShell('http://localhost:3000', false, undefined)).toBe(false)
        expect(wantsLocalShell('https://app.rerun.build', false, '1')).toBe(true)
        expect(wantsLocalShell('https://app.crewcubed.com', true, '0')).toBe(false)
    })
})

describe('the pages', () => {
    it('are known by their exact path on the shell’s origin only', () => {
        expect(isCrewShellUrl(crewShellPageUrl('dock'), 'dock')).toBe(true)
        expect(isCrewShellUrl(crewShellPageUrl('dock'), 'island')).toBe(false)
        expect(isCrewShellUrl('rerun-shell://app/offline.html', 'dock')).toBe(false)
        expect(isCrewShellUrl('https://app.crewcubed.com/coworker-dock.html', 'dock')).toBe(false)
        expect(crewShellPageOf('/quick-ask.html')).toBe('quickAsk')
        expect(crewShellPageOf('/server.html')).toBeNull()
    })
})

describe('Chief', () => {
    it('is the first coworker named Chief, never the Chief of Staff entry', () => {
        expect(chiefOf(state(['Ava', ' chief ', 'Chief']))).toEqual({ id: 'a1', name: ' chief ' })
        expect(chiefOf(state(['Ava']))).toBeNull()
        expect(chiefOf(null)).toBeNull()
        expect(chiefOf({ coworkers: [{ id: COWORKER_DOCK_FOREMAN_ID, name: 'Chief', mood: 'idle', pending: 0 }] })).toBeNull()
    })

    it('is asked in the workspace the dock shows, when its key is a workspace id', () => {
        expect(workspaceIdOf(state([], '42'))).toBe('42')
        expect(workspaceIdOf(state([], 'acme'))).toBeNull()
        expect(workspaceIdOf(null)).toBeNull()
    })
})

describe('a conversation path', () => {
    it('takes a UUID only', () => {
        expect(conversationPath(SESSION, 'reply')).toBe(`/api/v1/conversations/${SESSION}/reply`)
        expect(conversationPath('../../agents', 'reply')).toBeNull()
        expect(conversationPath(`${SESSION}/../x`, 'messages')).toBeNull()
        expect(conversationPath('', 'messages')).toBeNull()
    })
})

describe('what the island may answer', () => {
    it('reads an approval and a single question with a few options', () => {
        expect(requestOf(pending('approval', { approvals: [{ action: 'Send the invoice' }] })).ask).toEqual({ kind: 'approval', text: 'Send the invoice' })
        expect(requestOf(pending('question', { question: 'Which one?', options: ['A', 'B'] })).ask).toEqual({ kind: 'question', text: 'Which one?', options: ['A', 'B'] })
    })

    it('sends anything else to the app', () => {
        expect(requestOf(null).ask).toEqual({ kind: 'open' })
        expect(requestOf(pending('question', { questions: [{ question: 'One?', options: ['A'] }, { question: 'Two?', options: ['B'] }] })).ask).toEqual({ kind: 'open' })
        expect(requestOf(pending('question', { question: 'Many?', options: ['A', 'B', 'C', 'D', 'E'] })).ask).toEqual({ kind: 'open' })
        expect(requestOf(pending('question', { question: 'Both?', options: ['A', 'B'], multiple: true })).ask).toEqual({ kind: 'open' })
        expect(requestOf(pending('secret', { name: 'API key' })).ask).toEqual({ kind: 'open' })
    })

    it('answers only with what was read', () => {
        const approval = requestOf(pending('approval', { approvals: [{ action: 'Pay' }] }))
        expect(replyBodyOf(approval, 'allow')).toEqual({ action: 'approve', toolCallId: 'call-1' })
        expect(replyBodyOf(approval, 'deny')).toEqual({ action: 'deny', toolCallId: 'call-1' })
        expect(replyBodyOf(approval, 'yes please')).toBeNull()
        const question = requestOf(pending('question', { question: 'Which?', options: ['A', 'B'] }))
        expect(replyBodyOf(question, 'B')).toEqual({ action: 'reply', toolCallId: 'call-1', text: 'B' })
        expect(replyBodyOf(question, 'C')).toBeNull()
        expect(replyBodyOf(requestOf(null), 'allow')).toBeNull()
    })
})

describe('the hub calls', () => {
    it('ask Chief in a new conversation and name it', async () => {
        const hub = fakeHub(() => new Response('stream', { headers: { 'x-session-id': SESSION } }))
        expect(await askCoworker(hub.fetch, 'https://app.crewcubed.com', '42', 'a1', '  hello ')).toEqual({ status: 'sent', sessionId: SESSION })
        expect(hub.calls[0].url).toBe('https://app.crewcubed.com/api/chat')
        expect(hub.calls[0].init.method).toBe('POST')
        expect(hub.calls[0].init.headers['x-workspace-id']).toBe('42')
        expect(JSON.parse(String(hub.calls[0].init.body))).toEqual({ agentId: 'a1', text: 'hello' })
    })

    it('say why a question did not leave', async () => {
        expect(await askCoworker(fakeHub(() => new Response(null, { status: 401 })).fetch, 'https://h', null, 'a1', 'hi')).toEqual({ status: 'signed-out' })
        expect(await askCoworker(fakeHub(() => new Response(null, { status: 409 })).fetch, 'https://h', null, 'a1', 'hi')).toEqual({ status: 'busy' })
        expect(await askCoworker(fakeHub(() => new Response('ok')).fetch, 'https://h', null, 'a1', 'hi')).toEqual({ status: 'failed' })
        expect(await askCoworker(fakeHub(() => new Response('ok')).fetch, 'https://h', null, 'a1', '   ')).toEqual({ status: 'empty' })
    })

    it('read the pending request of a conversation', async () => {
        const messages = [{ id: 'm1', role: 'assistant', parts: [{ type: 'tool-request_approval', toolCallId: 'call-9', state: 'input-available', input: { approvals: [{ action: 'Ship it' }] } }] }]
        const hub = fakeHub(() => Response.json(messages))
        const read = await readRequest(hub.fetch, 'https://h', null, SESSION)
        expect(hub.calls[0].url).toBe(`https://h/api/v1/conversations/${SESSION}/messages`)
        expect(read).toEqual({ ask: { kind: 'approval', text: 'Ship it' }, toolCallId: 'call-9', options: [] })
        expect(await readRequest(hub.fetch, 'https://h', null, 'not-an-id')).toBe('failed')
        expect(hub.calls).toHaveLength(1)
    })

    it('send an answer and tell an answer already given', async () => {
        const body = { action: 'approve', toolCallId: 'call-1' } as const
        const sent = fakeHub(() => Response.json({ runId: 'r' }))
        expect(await sendReply(sent.fetch, 'https://h', '7', SESSION, body)).toBe('sent')
        expect(sent.calls[0].url).toBe(`https://h/api/v1/conversations/${SESSION}/reply`)
        expect(await sendReply(fakeHub(() => new Response(null, { status: 409 })).fetch, 'https://h', null, SESSION, body)).toBe('answered')
        expect(await sendReply(sent.fetch, 'https://h', null, '..%2f', body)).toBe('failed')
    })
})

describe('pictureAddressesOf', () => {
    const look = (url: string) => ({ eyes: 'round', mouth: 'smile', color: 'blue', image: { id: 'img-1', url } })
    it('makes hub paths absolute and keeps https pictures, by coworker', () => {
        const state = {
            coworkers: [
                { id: 'a', name: 'Chief', mood: 'idle', pending: 0, look: look('/coworker-images/chief.webp') },
                { id: 'b', name: 'Max', mood: 'idle', pending: 0, look: look('https://cdn.example.com/max.png') },
                { id: 'c', name: 'Ava', mood: 'idle', pending: 0 },
            ],
        } as unknown as CoworkerDockState
        expect([...pictureAddressesOf(state, 'https://app.crewcubed.com')]).toEqual([
            ['a', 'https://app.crewcubed.com/coworker-images/chief.webp'],
            ['b', 'https://cdn.example.com/max.png'],
        ])
    })
    it('leaves out an address the hub could not have given', () => {
        const state = { coworkers: [{ id: 'a', name: 'Chief', mood: 'idle', pending: 0, look: look('http://evil.example.com/x.png') }] } as unknown as CoworkerDockState
        expect(pictureAddressesOf(state, 'https://app.crewcubed.com').size).toBe(0)
        expect(pictureAddressesOf(null, 'https://app.crewcubed.com').size).toBe(0)
    })
})
