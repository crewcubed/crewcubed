import { afterEach, describe, expect, it, vi } from 'vitest'

import { FIFTY_MB, OVERSIZED_CHUNK_BYTES, oversizedRequest } from '@/test/oversized-body'
import { forwardMeetingTranscription, readMeetingTranscriptionRequest } from './transcription'

// Twice the base64 of the longest window of audio the schema takes.
const REQUEST_CAP_BYTES = 8_000_000

const REQUEST = { input_audio: { data: 'UklGRg==', format: 'wav' as const }, language: 'fr' }

afterEach(() => vi.unstubAllGlobals())

describe('forwardMeetingTranscription', () => {
    it('asks for the segments on the route of the workspace, and reads what it cost', async () => {
        const fetch = vi.fn(async () => Response.json({ text: 'Bonjour', segments: [{ start: 0, end: 1, text: 'Bonjour' }], usage: { seconds: 1, cost: 0.0004 } }))
        vi.stubGlobal('fetch', fetch)
        const { response, costUsd } = await forwardMeetingTranscription('key', REQUEST, 'global')
        expect(costUsd).toBe(0.0004)
        expect(await response.json()).toMatchObject({ text: 'Bonjour' })
        const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
        expect(url).toContain('/audio/transcriptions')
        expect(JSON.parse(String(init.body))).toMatchObject({ response_format: 'verbose_json', language: 'fr', model: 'openai/whisper-large-v3-turbo' })
    })

    it('bills nothing when the provider refused', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        vi.stubGlobal('fetch', vi.fn(async () => new Response('busy', { status: 503 })))
        const { response, costUsd } = await forwardMeetingTranscription('key', REQUEST, 'eu')
        expect(costUsd).toBeNull()
        expect(response.status).toBe(502)
    })
})

describe('readMeetingTranscriptionRequest', () => {
    const posted = (body: unknown) => readMeetingTranscriptionRequest(new Request('http://hub/api/llm/audio/transcriptions', { method: 'POST', body: JSON.stringify(body) }))

    it('takes one window of audio and nothing that would pick the model', async () => {
        expect(await posted(REQUEST)).toEqual(REQUEST)
        expect(await posted({ input_audio: { data: '', format: 'wav' } })).toBeNull()
        expect(await posted({ ...REQUEST, model: 'openai/gpt-5' })).not.toHaveProperty('model')
    })

    it('stops reading a body past the largest window of audio', async () => {
        const { request, pulled } = oversizedRequest('http://hub/api/llm/audio/transcriptions', FIFTY_MB)
        expect(await readMeetingTranscriptionRequest(request)).toBeNull()
        expect(pulled()).toBeLessThanOrEqual(REQUEST_CAP_BYTES + 2 * OVERSIZED_CHUNK_BYTES)
    })
})
