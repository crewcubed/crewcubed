import { CUBE_NAMES } from '@rerun/contracts'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { forbiddenIn } from '../chief/words.js'
import { CORE_CUBES } from './core-cubes.js'
import { ADVICE_LINES, HOME_CREW, HOME_CREW_NAME, homeSoul } from './home-crew.js'
import { isPersonalTemplate } from './workspace-kind.js'

describe('the Home Crew', () => {
    it('is the five Jason named, under a name only a Personal workspace is offered', () => {
        expect(HOME_CREW.map(member => member.role)).toEqual(['Calendar & Reminders', 'Meals, Groceries & Recipes', 'Bills & Money', 'Shopping & Deals', 'Entertainment'])
        expect(isPersonalTemplate({ name: HOME_CREW_NAME })).toBe(true)
        expect(new Set(HOME_CREW.map(member => member.name)).size).toBe(5)
        expect(new Set(HOME_CREW.map(member => member.cube)).size).toBe(5)
    })

    it('wears the cube its name always wears', () => {
        for (const member of HOME_CREW) {
            expect(CUBE_NAMES, member.name).toContain(member.cube)
            expect(CORE_CUBES[member.name], member.name).toBe(member.cube)
        }
    })

    it('reports to Butler, in the words of a home and none we never say', () => {
        for (const member of HOME_CREW) {
            const soul = homeSoul(member)
            expect(forbiddenIn(soul), member.name).toEqual([])
            expect(forbiddenIn(`${member.description} ${member.routine.job}`), member.name).toEqual([])
            expect(soul).toContain('call_agent with Butler')
            expect(soul, member.name).not.toMatch(/\bChief\b|Core Crew|Crew HQ|\bowner\b|\bbusiness\b|\bcustomers?\b/)
            expect(soul).toContain(`> ${member.description}`)
        }
    })

    it('ends a tip on health or money with its line, the one Butler uses', () => {
        const rules = readFileSync(new URL('../chief/butler-parts.md', import.meta.url), 'utf8')
        for (const line of Object.values(ADVICE_LINES)) expect(rules).toContain(`"${line}"`)
        const soulOf = (name: string) => homeSoul(HOME_CREW.find(member => member.name === name)!)
        expect(soulOf('Rosie')).toContain(ADVICE_LINES.health)
        expect(soulOf('Penny')).toContain(ADVICE_LINES.money)
        expect(soulOf('Roxy')).not.toContain('advice')
    })

    it('buys or pays only on a yes to that one purchase', () => {
        expect(homeSoul(HOME_CREW.find(member => member.name === 'Penny')!)).toContain('only when the person says yes to that one')
        expect(homeSoul(HOME_CREW.find(member => member.name === 'Shay')!)).toContain('One yes is one purchase.')
        for (const member of HOME_CREW) expect(homeSoul(member)).toContain('Never ask for, type or repeat a password, a card number')
    })
})
