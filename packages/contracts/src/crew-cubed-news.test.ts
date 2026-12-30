import { describe, expect, it } from 'vitest'
import { CUBE_NAMES } from './crew-cubed-cubes'
import { newsCubes, newsWords } from './crew-cubed-news'

// [CREW-CUBED] docs/crew-cubed/whats-new.md. The titles and sentences are the announcements of December 2026.
describe('newsWords', () => {
    it.each([
        ['Coworkers can now create other coworkers', 'Crew Members can now create other Crew Members'],
        ['Name each account, give it to a whole Box', 'Name each account, give it to a whole Dept.'],
        ['with a name, a role and instructions, in any Box of your workspace. A coworker it creates', 'with a name, a role and instructions, in any Dept. of your workspace. A Crew Member it creates'],
        ['Give an account to a whole Box. The rest', 'Give an account to a whole Dept. The rest'],
        ['"Give it to a Box." (Or a Box.)', '"Give it to a Dept." (Or a Dept.)'],
        ['or only to the Boxes, members and coworkers you pick', 'or only to the Depts., members and Crew Members you pick'],
        ['Ask the Chief of Staff, or your Chief of Staff', 'Ask Chief, or Chief'],
        ['Rerun now speaks Polish', 'Crew Cubed now speaks Polish'],
        ['Type it in the text box', 'Type it in the text box'],
    ])('%s', (from, to) => {
        expect(newsWords(from)).toBe(to)
        expect(newsWords(to)).toBe(to)
    })

    it('changes only our name in another language', () => {
        expect(newsWords('Donnez un compte à toute une Box de Rerun', false)).toBe('Donnez un compte à toute une Box de Crew Cubed')
    })
})

describe('newsCubes', () => {
    it.each([
        ['Talk to your coworkers on Telegram', 'Faye'],
        ['Answer Facebook comments in a private Messenger message', 'Faye'],
        ['Calls on your computer', 'Chase'],
        ['Reserve a Brain page for chosen readers', 'Page'],
        ['Diagrams in the Brain, drawn by your agents', 'Page'],
        ['Give each teammate the right access', 'Haven'],
        ['Name each account, give it to a whole Dept.', 'Haven'],
        ["See what fills your machine's disk, and free it", 'Gizmo'],
        ['Crew Members can now create other Crew Members', 'Chief'],
        ['Six more languages', 'Atlas'],
    ])('%s: %s in front', (title, front) => {
        expect(newsCubes(title, '')[0]).toBe(front)
        expect(newsCubes(newsWords(title), '')[0]).toBe(front)
    })

    it('reads the text when the title says nothing, and always finds somebody', () => {
        expect(newsCubes('A small change', 'Your invoices show each credit')[0]).toBe('Penny')
        expect(newsCubes('A small change', '')).toEqual(['Chief', 'Sunny', 'Stella'])
    })

    it('only casts cubes we have, three different ones', () => {
        const titles = ['slack', 'voice', 'email', 'brain', 'language', 'access', 'vault', 'disk', 'schedule', 'video', 'billing', 'desktop', 'team', '']
        for (const title of titles) {
            const cast = newsCubes(title, '')
            expect(new Set(cast).size).toBe(3)
            for (const name of cast) expect(CUBE_NAMES).toContain(name)
        }
    })
})
