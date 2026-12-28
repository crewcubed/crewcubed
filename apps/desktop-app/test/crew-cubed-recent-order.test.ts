// [CREW-CUBED] The Conversation list's Recent order (docs/crew-cubed/conversation-order.md).
import { COWORKER_DOCK_FOREMAN_ID, type AgentConversationsOverview, type CoworkerDockCoworker } from '@rerun/contracts'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isMainPage, recentOrder, shortAge } from '../src/main/crew-cubed/recent-order-model'

const cube = (id: string, name = id): CoworkerDockCoworker => ({ id, name, mood: 'idle', pending: 0 })

function row(agentId: string, updatedAt: string | null, pending = 0): AgentConversationsOverview[number] {
    const latest = updatedAt ? ({ updatedAt } as NonNullable<AgentConversationsOverview[number]['latest']>) : null
    return { agentId, latest, pending } as AgentConversationsOverview[number]
}

describe('recentOrder', () => {
    it('puts the newest conversation first', () => {
        const order = recentOrder([cube('a'), cube('b'), cube('c')], [row('a', '2026-12-10T10:00:00Z'), row('b', '2026-12-15T10:00:00Z'), row('c', '2026-12-12T10:00:00Z')])
        expect(order.map((entry) => entry.id)).toEqual(['b', 'c', 'a'])
    })

    it('puts Chief first, whatever its last conversation', () => {
        const order = recentOrder([cube('a'), cube('chief', 'Chief')], [row('a', '2026-12-15T10:00:00Z'), row('chief', '2026-01-01T10:00:00Z')])
        expect(order.map((entry) => entry.id)).toEqual(['chief', 'a'])
    })

    it('puts Butler first in a Personal workspace, whatever his last conversation', () => {
        const order = recentOrder([cube('a'), cube('b', 'Butler')], [row('a', '2026-12-15T10:00:00Z'), row('b', '2026-01-01T10:00:00Z')])
        expect(order.map((entry) => [entry.id, entry.chief])).toEqual([['b', true], ['a', false]])
    })

    it('keeps a renamed Chief first by the id the app learnt for him', () => {
        const order = recentOrder([cube('a'), cube('max', 'Max')], [row('a', '2026-12-15T10:00:00Z')], 'max')
        expect(order.map((entry) => [entry.id, entry.chief])).toEqual([['max', true], ['a', false]])
    })

    it('lists Crew Members with no conversation last, in the dock order', () => {
        const order = recentOrder([cube('x'), cube('a'), cube('y')], [row('a', '2026-12-15T10:00:00Z')])
        expect(order.map((entry) => entry.id)).toEqual(['a', 'x', 'y'])
    })

    it('keeps the dock order between equal times', () => {
        const when = '2026-12-15T10:00:00Z'
        const order = recentOrder([cube('b'), cube('a')], [row('a', when), row('b', when)])
        expect(order.map((entry) => entry.id)).toEqual(['b', 'a'])
    })

    it("leaves out Rerun's Chief of Staff, which keeps its own tile", () => {
        const order = recentOrder([cube(COWORKER_DOCK_FOREMAN_ID, 'Chief of Staff'), cube('a')], [])
        expect(order.map((entry) => entry.id)).toEqual(['a'])
    })

    it('carries the waiting count from the overview, never below zero', () => {
        const order = recentOrder([cube('a'), cube('b')], [row('a', null, 2), row('b', null, -1)])
        expect(order.map((entry) => entry.pending)).toEqual([2, 0])
    })
})

describe('shortAge', () => {
    const now = Date.parse('2026-12-15T12:00:00Z')

    it.each([
        ['2026-12-15T11:59:30Z', 'now'],
        ['2026-12-15T11:55:00Z', '5m'],
        ['2026-12-15T10:00:00Z', '2h'],
        ['2026-12-12T12:00:00Z', '3d'],
        ['2026-11-10T12:00:00Z', '5w'],
    ])('%s reads %s', (at, expected) => {
        expect(shortAge(at, now)).toBe(expected)
    })

    it('is empty with no conversation or an unreadable date', () => {
        expect(shortAge(null, now)).toBe('')
        expect(shortAge('soon', now)).toBe('')
    })
})

describe('isMainPage', () => {
    const page = (url: string) => ({ getURL: () => url })
    const main = page('https://app.crewcubed.com/c/1')

    it('answers the main window on the server', () => {
        expect(isMainPage(main, main, 'https://app.crewcubed.com')).toBe(true)
    })

    it('refuses another window, another site, or no server', () => {
        expect(isMainPage(page('https://app.crewcubed.com/c/1'), main, 'https://app.crewcubed.com')).toBe(false)
        const away = page('https://example.com/')
        expect(isMainPage(away, away, 'https://app.crewcubed.com')).toBe(false)
        expect(isMainPage(main, main, null)).toBe(false)
        expect(isMainPage(main, undefined, 'https://app.crewcubed.com')).toBe(false)
    })
})

// The page script finds the wide list by Rerun's markup (recent-list-script.ts, wideList). A Rerun sync
// that reshapes it hides the switch (the page's own list stays); this says so before a release does.
describe("Rerun's sidebar markup the Recent list relies on", () => {
    const source = (path: string) => readFileSync(join(__dirname, '../../ui/components/workspace-view', path), 'utf8')

    it('an aside holding the heading row, then a labelled nav', () => {
        const sidebar = source('SimpleSidebar.tsx')
        expect(sidebar).toMatch(/<aside[\s>]/)
        expect(sidebar).toMatch(/<h2[^>]*>\s*\{t\('label'\)\}[\s\S]*?<\/h2>[\s\S]*?<\/div>\s*<nav [^>]*aria-label=/)
    })

    it('a labelled Dept. section holds its fold button', () => {
        expect(source('SidebarBoxSection.tsx')).toMatch(/<section [^>]*aria-label=[\s\S]*?<button type="button" aria-expanded=/)
    })
})
