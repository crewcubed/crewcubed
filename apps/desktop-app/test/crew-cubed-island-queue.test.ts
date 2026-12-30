// [CREW-CUBED] What opens the island, and what a switch of workspace leaves behind.
import type { CoworkerDockNote } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'

import { currentNote, emptyQueue, takeNotes, titleOf, without } from '../src/renderer/src/crew-shell/island-queue'

const NOW = Date.parse('2026-12-30T18:00:00Z')
const at = (seconds: number) => new Date(NOW + seconds * 1000).toISOString()
const note = (id: string, agentId: string, more: Partial<CoworkerDockNote> = {}): CoworkerDockNote => ({ id, agentId, status: 'done', title: id, text: null, updatedAt: at(1), sessionId: null, engineSessionId: null, ...more })
const WORK = new Map([['chief', 'Chief']])
const HOME = new Map([['butler', 'Butler']])

describe('the island', () => {
    it('opens for what came since the workspace was opened, never for what waited', () => {
        const state = takeNotes(emptyQueue('work', NOW), 'work', [note('old', 'chief', { updatedAt: at(-60) }), note('new', 'chief')], NOW)
        expect(state.queue.map((entry) => entry.id)).toEqual(['new'])
        expect(takeNotes(without(state, 'new'), 'work', [note('new', 'chief')], NOW).queue).toEqual([])
    })

    it('leaves the notes of a workspace behind on a switch, and those already waiting in the new one', () => {
        const work = takeNotes(emptyQueue('work', NOW), 'work', [note('report', 'chief')], NOW)
        const later = NOW + 60_000
        const home = takeNotes(work, 'home', [], later)
        expect(home.queue).toEqual([])
        const loaded = takeNotes(home, 'home', [note('waited', 'butler')], later + 2000)
        expect(currentNote(loaded, [], HOME)).toBeNull()
        const said = note('dinner', 'butler', { updatedAt: at(65) })
        expect(currentNote(takeNotes(loaded, 'home', [said], later + 6000), [said], HOME)?.id).toBe('dinner')
    })

    it('never shows somebody who is not in the crew', () => {
        const state = takeNotes(emptyQueue('home', NOW), 'home', [note('report', 'chief'), note('dinner', 'butler')], NOW)
        expect(currentNote(state, [], HOME)?.id).toBe('dinner')
        expect(currentNote(state, [], WORK)?.id).toBe('report')
    })

    it('puts a request first, for as long as it waits', () => {
        const ask = note('ask', 'chief', { status: 'awaiting_approval' })
        const state = takeNotes(emptyQueue('work', NOW), 'work', [note('report', 'chief'), ask], NOW)
        expect(currentNote(state, [ask], WORK)?.id).toBe('ask')
        expect(currentNote(state, [], WORK)?.id).toBe('report')
    })

    it('stays closed for an answer to a Crew Collab room, and never shows its tag', () => {
        const title = '[room 32d2e818-d3e4-4c41-a111-000000000000] Plan the launch'
        const asked = note('b', 'chief', { status: 'awaiting_question', title })
        expect(takeNotes(emptyQueue('work', NOW), 'work', [note('a', 'chief', { title }), asked], NOW).queue).toEqual([asked])
        expect(titleOf(asked)).toBe('Plan the launch')
        expect(titleOf(note('c', 'chief', { title: '[room 32d2e818-d3e4-4c41-a…' }))).toBe('Crew Collab')
    })
})
