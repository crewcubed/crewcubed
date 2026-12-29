import { describe, expect, it } from 'vitest'

import { samplesOf } from '../test/samples'
import { LINEAR_BUDGET_MS, elapsedWarmMs } from '../test/time-budget'
import { chatErrorTitle, type ChatErrorCopy } from './chat-error-copy.js'
import { isOpencodePrivacyMessage } from './chat-error.js'

describe('isOpencodePrivacyMessage', () => {
    it('knows the refusal the pattern knew', () => {
        const pattern = /(?:this opencode go model|every provider serving this model) (?:is hosted outside|trains on request data)|opencode\.ai\/\S*\/settings\/privacy#(?:training|regions)\b/i
        const alphabet = ['opencode.ai/', 'OpenCode.ai/', '/settings/privacy#', 'training', 'regions', 'x', '/', ' ', '\n', 'This OpenCode Go model is hosted outside']
        for (const message of samplesOf(alphabet, 20_000, 8)) expect(isOpencodePrivacyMessage(message), message).toBe(pattern.test(message))
    })

    it('reads a long message once', () => {
        for (const message of ['opencode.ai/'.repeat(10_000), `${'opencode.ai/x '.repeat(8_000)}/settings/privacy#training`]) {
            expect(elapsedWarmMs(() => isOpencodePrivacyMessage(message), () => isOpencodePrivacyMessage('See https://opencode.ai/console/org_X/settings/privacy#regions'))).toBeLessThan(LINEAR_BUDGET_MS)
        }
    })
})

describe('chatErrorTitle of a provider error', () => {
    const keyOf: ChatErrorCopy = key => key

    it('names the OpenCode privacy setting', () => {
        expect(chatErrorTitle('provider_error', 'See https://opencode.ai/console/org_X/settings/privacy#regions', keyOf)).toBe('opencodePrivacy.title')
    })

    it('reads a long message once', () => {
        const message = 'opencode.ai/'.repeat(20_000)
        expect(elapsedWarmMs(() => chatErrorTitle('provider_error', message, keyOf), () => chatErrorTitle('provider_error', 'opencode.ai/x/settings/privacy#training', keyOf))).toBeLessThan(LINEAR_BUDGET_MS)
    })
})
