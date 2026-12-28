// [CREW-CUBED] Pins that follow the person, the desktop's part (docs/crew-cubed/conversation-order.md).
import { applyPinChange, COWORKER_DOCK_FOREMAN_ID, type CoworkerDockCoworker } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'
import { accessTokenOf, pinnedRows, pinsServiceFor } from '../src/main/crew-cubed/pins-model'

const cube = (id: string, name = id): CoworkerDockCoworker => ({ id, name, mood: 'idle', pending: 0 })

describe('applyPinChange', () => {
    it('pins at the end, once', () => {
        expect(applyPinChange(['a'], { kind: 'pin', id: 'b' })).toEqual(['a', 'b'])
        expect(applyPinChange(['a', 'b'], { kind: 'pin', id: 'a' })).toEqual(['a', 'b'])
    })

    it('unpins', () => {
        expect(applyPinChange(['a', 'b'], { kind: 'unpin', id: 'a' })).toEqual(['b'])
    })

    it('orders the named pins and keeps the others after them', () => {
        expect(applyPinChange(['a', 'b', 'c'], { kind: 'order', ids: ['c', 'a'] })).toEqual(['c', 'a', 'b'])
        expect(applyPinChange(['a', 'b'], { kind: 'order', ids: ['z', 'b'] })).toEqual(['b', 'a'])
    })

    it('never pins the Chief of Staff', () => {
        expect(applyPinChange(['a'], { kind: 'pin', id: 'foreman' })).toEqual(['a'])
    })
})

describe('pinnedRows', () => {
    it('puts Chief first, then the pins this workspace lists, in their order', () => {
        const coworkers = [cube(COWORKER_DOCK_FOREMAN_ID, 'Chief of Staff'), cube('a', 'Ann'), cube('chief', 'Chief'), cube('b', 'Bo')]
        expect(pinnedRows(coworkers, ['b', 'gone', 'chief', 'a'])).toEqual([
            { id: 'chief', name: 'Chief', chief: true },
            { id: 'b', name: 'Bo', chief: false },
            { id: 'a', name: 'Ann', chief: false },
        ])
    })

    it('puts Butler first in a Personal workspace, with the star Chief has', () => {
        expect(pinnedRows([cube('h', 'Holly'), cube('b', 'Butler')], ['h', 'b'])).toEqual([
            { id: 'b', name: 'Butler', chief: true },
            { id: 'h', name: 'Holly', chief: false },
        ])
        expect(pinnedRows([cube('h', 'Holly'), cube('b', 'Jeeves')], ['h'], 'b')[0]).toEqual({ id: 'b', name: 'Jeeves', chief: true })
    })

    it('keeps a renamed Chief first by the id the app learnt for him', () => {
        const coworkers = [cube('a', 'Ann'), cube('max', 'Max')]
        expect(pinnedRows(coworkers, ['a'], 'max')).toEqual([
            { id: 'max', name: 'Max', chief: true },
            { id: 'a', name: 'Ann', chief: false },
        ])
    })
})

describe('accessTokenOf', () => {
    const session = (token: string) => 'base64-' + Buffer.from(JSON.stringify({ access_token: token, refresh_token: 'r' })).toString('base64url')

    it('joins the cookie parts in order and reads the access token', () => {
        const value = session('the-token')
        const cookies = [
            { name: 'sb-abc-auth-token.1', value: value.slice(20) },
            { name: 'rerun-theme', value: 'dark' },
            { name: 'sb-abc-auth-token.0', value: value.slice(0, 20) },
        ]
        expect(accessTokenOf(cookies)).toBe('the-token')
    })

    it('reads an unsplit cookie, and gives null when there is none or it is unreadable', () => {
        expect(accessTokenOf([{ name: 'sb-abc-auth-token', value: session('t') }])).toBe('t')
        expect(accessTokenOf([{ name: 'rerun-theme', value: 'dark' }])).toBeNull()
        expect(accessTokenOf([{ name: 'sb-abc-auth-token', value: 'base64-%%%' }])).toBeNull()
    })
})

describe('pinsServiceFor', () => {
    it("answers Crew Cubed's hub, or the one named", () => {
        expect(pinsServiceFor('https://app.crewcubed.com', undefined)).toBe('https://service.crewcubed.com')
        expect(pinsServiceFor('https://app.rerun.build', undefined)).toBeNull()
        expect(pinsServiceFor('http://localhost:3000', 'http://localhost:4000/')).toBe('http://localhost:4000')
    })
})
