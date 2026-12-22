// [CREW-CUBED] When the desktop looks for what Chief asked an admin, and when it shows it.
import type { CoworkerDockState } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'
import { answerCall, chiefWorks, isRequestId, isRequestsPage, listCall, nextLook, PACE, windowFor } from '../src/main/crew-cubed/chief-requests-model'

const ID = 'a'.repeat(32)
const dock = (mood: 'working' | 'idle', other: 'working' | 'idle' = 'idle') => ({ workspaceKey: '7', coworkers: [{ id: 'c', name: 'Chief', mood, pending: 0 }, { id: 'n', name: 'Nora', mood: other, pending: 0 }] }) as CoworkerDockState

describe("Chief's requests on the desktop", () => {
    it('asks and answers as the person, in the workspace on screen, sending nothing but the id', () => {
        expect(listCall('https://s.test', 'person', '7')).toMatchObject({ url: 'https://s.test/v1/chief/requests', init: { method: 'GET', headers: { authorization: 'Bearer person', 'x-workspace-id': '7' } } })
        expect(answerCall(ID, 'approve')('https://s.test', 'person', '7')).toMatchObject({ url: `https://s.test/v1/chief/requests/${ID}/approve`, init: { method: 'POST', body: '{}' } })
        for (const id of ['../depts', '', 'A'.repeat(32), 7, null]) expect(isRequestId(id)).toBe(false)
        expect(isRequestId(ID)).toBe(true)
    })

    it('answers only its own page', () => {
        expect(isRequestsPage('rerun-shell://app/crew-requests.html')).toBe(true)
        expect(isRequestsPage('https://app.crewcubed.com/crew-requests.html')).toBe(false)
        expect(isRequestsPage('rerun-shell://app/crew-upgrades.html')).toBe(false)
    })

    it('looks often only while Chief works, and hardly ever for a member', () => {
        expect(chiefWorks(dock('working'), null)).toBe(true)
        expect(chiefWorks(dock('idle', 'working'), null)).toBe(false)
        expect(chiefWorks(null, null)).toBe(false)
        expect([nextLook(true, true), nextLook(true, false), nextLook(false, true)]).toEqual([PACE.working, PACE.quiet, PACE.member])
    })

    it('opens for a request nobody put off, stays while one waits, closes when none does', () => {
        expect(windowFor([ID], new Set(), false)).toBe('open')
        expect(windowFor([ID], new Set([ID]), false)).toBe('leave')
        expect(windowFor([ID, 'b'], new Set([ID]), false)).toBe('open')
        expect(windowFor([ID], new Set(), true)).toBe('refresh')
        expect(windowFor([], new Set(), true)).toBe('close')
        expect(windowFor([], new Set(), false)).toBe('leave')
    })
})
