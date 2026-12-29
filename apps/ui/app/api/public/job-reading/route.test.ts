import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_READING } from '@rerun/ui/new-agent/reading'

import { endlessBody, streamedRequest } from '@/test/endless-body'

const mocks = vi.hoisted(() => ({ readAgentJob: vi.fn() }))

vi.mock('@/lib/ai/read-agent-job', () => ({ readAgentJob: mocks.readAgentJob }))
vi.mock('@/lib/new-agent/reader-catalog', () => ({ readerCatalog: async () => [] }))
vi.mock('@/lib/new-agent/public-reading-limit', () => ({ createReadingLimiter: () => () => true }))

const { POST } = await import('./route')

const URL = 'http://localhost:3000/api/public/job-reading'
const ORIGIN = { origin: 'http://localhost:3001', 'content-type': 'text/plain' }

describe('POST /api/public/job-reading', () => {
    beforeEach(() => {
        mocks.readAgentJob.mockReset()
        mocks.readAgentJob.mockResolvedValue({ name: 'Sales scout', apps: ['hubspot'], schedule: null })
    })

    it('answers an empty reading to a description that never ends, without reading it', async () => {
        const body = endlessBody(4 * 1024, 0x61)

        const res = await POST(streamedRequest(URL, body.stream, ORIGIN))

        expect(await res.json()).toEqual(EMPTY_READING)
        expect(body.pulled()).toBeLessThanOrEqual(64 * 1024)
        expect(mocks.readAgentJob).not.toHaveBeenCalled()
    })

    it('reads the job a visitor describes', async () => {
        const description = 'Every Monday, find ten companies hiring sales people in Lyon and add them to HubSpot with a short note on each.'

        const res = await POST(new Request(URL, { method: 'POST', headers: ORIGIN, body: description }))

        expect(await res.json()).toEqual({ name: 'Sales scout', apps: ['hubspot'], schedule: null })
        expect(mocks.readAgentJob).toHaveBeenCalledWith(description, [])
    })

    it('refuses a caller from another origin', async () => {
        const res = await POST(new Request(URL, { method: 'POST', headers: { origin: 'https://evil.example' }, body: 'hello there, a job' }))
        expect(res.status).toBe(403)
    })
})
