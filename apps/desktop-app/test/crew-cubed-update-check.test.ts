// [CREW-CUBED] "App up to date" beside Check for updates (Jason, 2026-12-17).
// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'

import { UP_TO_DATE_ATTRIBUTE, updateCheckScript } from '../src/main/crew-cubed/update-check-script'

function setUp() {
    let listener: (state: { status: string }) => void = () => {}
    ;(window as unknown as { rerunShell: unknown }).rerunShell = { update: { onState: (callback: typeof listener) => (listener = callback) } }
    document.body.innerHTML = '<div><button id="check">Check for updates</button><button id="other">Other</button></div>'
    const run = new Function(`${updateCheckScript()}; return watchUpdateChecks`)() as () => void
    run()
    return (status: string) => listener({ status })
}

describe('update check note', () => {
    it('shows "App up to date" beside the button when a check the person started finds nothing', () => {
        vi.useFakeTimers()
        const emit = setUp()
        document.getElementById('check')!.click()
        emit('checking')
        emit('idle')
        const note = document.querySelector(`[${UP_TO_DATE_ATTRIBUTE}]`)
        expect(note?.textContent).toContain('App up to date')
        expect(note?.nextElementSibling?.id).toBe('check')
        vi.advanceTimersByTime(7000)
        expect(document.querySelector(`[${UP_TO_DATE_ATTRIBUTE}]`)).toBeNull()
        vi.useRealTimers()
    })

    it('stays quiet when an update is found, or when a check ran by itself', () => {
        const emit = setUp()
        document.getElementById('check')!.click()
        emit('checking')
        emit('downloading')
        expect(document.querySelector(`[${UP_TO_DATE_ATTRIBUTE}]`)).toBeNull()
        emit('idle')
        emit('checking')
        emit('idle')
        expect(document.querySelector(`[${UP_TO_DATE_ATTRIBUTE}]`)).toBeNull()
    })
})
