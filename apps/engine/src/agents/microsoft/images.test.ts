import { afterEach, describe, expect, it, vi } from 'vitest'
import { LINEAR_BUDGET_MS } from '../../../../../packages/contracts/test/time-budget.js'
import { uploadCopilotImage } from './images.js'

afterEach(() => vi.unstubAllGlobals())

const uploaded = () => vi.stubGlobal('fetch', vi.fn(async () => Response.json({ docId: 'doc-1' })))

describe('uploadCopilotImage', () => {
    it('names the file after the type of the image, without its suffix', async () => {
        uploaded()
        const annotation = await uploadCopilotImage('token', 'conversation-1', { mediaType: 'image/svg+xml', base64: 'PHN2Zy8+' })
        expect(annotation.messageAnnotationMetadata).toMatchObject({ fileType: 'svg', fileName: expect.stringMatching(/^image-\w{8}\.svg$/) })
    })

    it('reads a long media type in one pass', async () => {
        uploaded()
        const started = performance.now()
        await uploadCopilotImage('token', 'conversation-1', { mediaType: `image/${'+'.repeat(100_000)}\nx`, base64: 'AAAA' })
        expect(performance.now() - started).toBeLessThan(LINEAR_BUDGET_MS)
    })
})
