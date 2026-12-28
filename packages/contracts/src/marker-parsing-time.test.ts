import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedWarmMs } from '../test/time-budget'
import { buildAttachmentsRef, appendAttachmentsRef, parseAttachments, stripAttachmentsRef } from './chat-attachments.js'
import { describeSubscriptionLimit } from './chat-error-copy.js'
import { quickReplyDraft } from './chat-quick-replies.js'
import { parseTriggerPayload } from './chat-run-origin.js'
import { buildVoiceMarker, parseVoiceMessage, stripVoiceMarker } from './voice.js'

const SIZE = 100_000
const rep = (pattern: string, length: number) => pattern.repeat(Math.ceil(length / pattern.length)).slice(0, length)

// The text a person, a coworker or a provider writes reaches these parsers whole: each one reads it in
// a single pass, whatever it holds.
describe('marker parsers read long text in one pass', () => {
    const cases: [string, (size: number) => unknown][] = [
        ['stripAttachmentsRef on a run of newlines', size => stripAttachmentsRef(rep('\n', size) + 'x')],
        ['parseAttachments on a run of newlines', size => parseAttachments(rep('\n', size) + 'x')],
        ['stripVoiceMarker on a run of newlines', size => stripVoiceMarker(rep('\n', size) + 'x')],
        ['stripVoiceMarker on unclosed voice tags', size => stripVoiceMarker(rep('<voice ', size))],
        ['describeSubscriptionLimit on a long word before the credits sentence', size => describeSubscriptionLimit(rep('a', size) + '! requires usage credits')],
        ['parseTriggerPayload on a run of newlines', size => parseTriggerPayload(rep('\n', size) + 'x')],
        ['parseTriggerPayload on unclosed payload tags', size => parseTriggerPayload(rep('<trigger_payload ', size))],
        ['quickReplyDraft on a run of spaces', size => quickReplyDraft('a' + rep(' ', size) + 'b')],
    ]
    for (const [name, run] of cases) {
        it(name, () => {
            expect(elapsedWarmMs(() => run(SIZE), () => run(40))).toBeLessThan(LINEAR_BUDGET_MS)
        })
    }
})

describe('the markers still read as before', () => {
    it('finds the attachments at the end of a message and leaves the text', () => {
        const text = appendAttachmentsRef('Here is the deck\n\nand the notes', buildAttachmentsRef(['chat-uploads/a.pdf', 'chat-uploads/b.png']))
        expect(parseAttachments(text)).toEqual({ text: 'Here is the deck\n\nand the notes', paths: ['chat-uploads/a.pdf', 'chat-uploads/b.png'] })
        expect(stripAttachmentsRef(text)).toBe('Here is the deck\n\nand the notes')
    })

    it('keeps a message that only quotes the marker words', () => {
        const text = 'I wrote [Attachments added to your workspace: in my notes, then more text'
        expect(parseAttachments(text)).toBeNull()
        expect(stripAttachmentsRef(text)).toBe(text)
    })

    it('reads the voice marker at the end of a message', () => {
        const text = `Listen to this\n\n${buildVoiceMarker({ src: 'voice/a "b".m4a', durationMs: 1200, levels: [0.2, 0.8] })}`
        expect(stripVoiceMarker(text)).toBe('Listen to this')
        expect(parseVoiceMessage(text)?.src).toBe('voice/a "b".m4a')
    })

    it('names the model a Claude plan does not include', () => {
        expect(describeSubscriptionLimit('Fable 5.1 requires usage credits')).toMatchObject({ plan: 'claude', scope: 'not_in_plan', modelName: 'Fable 5.1' })
        expect(describeSubscriptionLimit('Error: claude-opus-5 requires usage credits · resets 6:50pm')).toMatchObject({ scope: 'not_in_plan', modelName: 'claude-opus-5' })
    })

    it('drafts a quick reply that waits for a value', () => {
        expect(quickReplyDraft('Send it to…')).toBe('Send it to: ')
        expect(quickReplyDraft('My budget is ...')).toBe('My budget is: ')
        expect(quickReplyDraft('  Name :  ')).toBe('Name: ')
        expect(quickReplyDraft("Here's the repo URL")).toBe("Here's the repo URL: ")
        expect(quickReplyDraft('…')).toBeNull()
        expect(quickReplyDraft('Yes, go ahead')).toBeNull()
    })
})
