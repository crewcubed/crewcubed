import { existsSync } from 'node:fs'
import { CUBE_NAMES, HOME_CUBE_NAMES } from '@rerun/contracts'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { forbiddenIn } from '../chief/words.js'
import { CORE_CUBES } from './core-cubes.js'
import { ADVICE_LINES, HOME_CANDIDATES, HOME_CREW, HOME_CREW_NAME, HOME_TEMPLATES, homeSoul } from './home-crew.js'
import { isPersonalTemplate, templateIsFor } from './workspace-kind.js'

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

const FIRST_TEN = ['Health & Fitness', 'Travel', 'Home Upkeep', 'Pets', 'Tutor', 'Job Hunt', 'Scam Guard', 'Letters & Paperwork', 'Kids & School', 'Gifts & Occasions']

describe('the Personal templates beside the Home Crew', () => {
    const members = HOME_TEMPLATES.flatMap(template => template.crew)
    const memberOf = (title: string) => HOME_TEMPLATES.find(template => template.name === `Home Crew · ${title}`)!.crew[0]!

    it('are seventeen, each under a name only a Personal workspace is offered', () => {
        expect(HOME_TEMPLATES.map(template => template.name)).toEqual(
            [...FIRST_TEN, 'Moving', 'New Baby', 'Wedding', 'Elder Care', 'Home Buying', 'Party & Hosting', 'Budget Book'].map(title => `Home Crew · ${title}`),
        )
        for (const template of HOME_TEMPLATES) {
            expect(isPersonalTemplate(template), template.name).toBe(true)
            expect(templateIsFor(template, 'work'), template.name).toBe(false)
            expect(template.crew, template.name).toHaveLength(1)
            expect(template.name).toBe(`Home Crew · ${template.crew[0]!.role}`)
            expect(template.description.length, template.name).toBeLessThanOrEqual(120)
        }
    })

    it('share no name and no Wing with the Home Crew or with each other, and wear the cube their name always wears', () => {
        // One template brings a Crew Member of the Home Crew again with a tool of her own: same name, cube and Wing.
        const again = members.filter(member => member.toolSkills?.length && HOME_CREW.some(one => one.name === member.name && one.cube === member.cube && one.dept === member.dept))
        expect(again.map(member => member.name)).toEqual(['Penny'])
        const all = [...HOME_CREW, ...members.filter(member => !again.includes(member))]
        expect(new Set(all.map(member => member.name)).size).toBe(all.length)
        expect(new Set(all.map(member => member.dept)).size).toBe(all.length)
        for (const skill of members.flatMap(member => member.toolSkills ?? [])) expect(existsSync(new URL(`../chief/skills/${skill}/SKILL.md`, import.meta.url)), skill).toBe(true)
        for (const member of members) {
            expect(CUBE_NAMES, member.name).toContain(member.cube)
            expect(CORE_CUBES[member.name], member.name).toBe(member.cube)
            expect(member.routine.time).toMatch(/^\d\d:\d\d$/)
            expect(['daily', 'weekly', 'monthly']).toContain(member.routine.cadence)
        }
    })

    it('report to Butler, in the words of a home and none we never say', () => {
        for (const template of HOME_TEMPLATES) {
            const [member] = template.crew as [(typeof members)[number]]
            const soul = homeSoul(member)
            expect(forbiddenIn(soul), member.name).toEqual([])
            expect(forbiddenIn(`${template.description} ${member.description} ${member.routine.job}`), member.name).toEqual([])
            expect(soul).toContain('call_agent with Butler')
            expect(soul, member.name).not.toMatch(/\bChief\b|Core Crew|Crew HQ|Dept\.|\bowner\b|\bbusiness\b|\bcustomers?\b/)
            expect(soul).toContain(`> ${member.description}`)
            expect(soul).toContain('Never ask for, type or repeat a password, a card number')
        }
    })

    it('end a tip on health or the law with its line, and nobody else gives such tips', () => {
        expect(homeSoul(memberOf('Health & Fitness'))).toContain(ADVICE_LINES.health)
        expect(homeSoul(memberOf('Letters & Paperwork'))).toContain(ADVICE_LINES.law)
        expect(members.filter(member => member.advice?.length).map(member => member.name)).toEqual(['Finn', 'Jules', 'June', 'Ada', 'Kip', 'Penny'])
    })

    it('book, buy or apply only on a yes to that one', () => {
        expect(homeSoul(memberOf('Travel'))).toContain('One yes is one booking.')
        expect(homeSoul(memberOf('Gifts & Occasions'))).toContain('One yes is one purchase.')
        expect(homeSoul(memberOf('Job Hunt'))).toContain('only when the person says yes to that one')
        expect(homeSoul(memberOf('Home Upkeep'))).toContain('You never hire anybody or agree to a price')
    })

    it('send people to the professional when it matters, and never make up a past', () => {
        expect(homeSoul(memberOf('Health & Fitness'))).toContain('help first: say what commonly causes it')
        expect(homeSoul(memberOf('Health & Fitness'))).toContain('never tell anybody to start, stop or change a prescribed medicine')
        expect(homeSoul(memberOf('Pets'))).toContain('call their vet or an emergency vet')
        expect(homeSoul(memberOf('Letters & Paperwork'))).toContain('a lawyer or a legal aid office should see it soon')
        expect(homeSoul(memberOf('Letters & Paperwork'))).toContain('You never promise how their own matter will come out.')
        expect(homeSoul(memberOf('Scam Guard'))).toContain('you never call something safe')
        expect(homeSoul(memberOf('Job Hunt'))).toContain('never add a job, a title, a degree, a skill or a number that is not theirs')
        expect(homeSoul(memberOf('Tutor'))).toContain('start helping right away and teach while you do it')
        expect(homeSoul(memberOf('Tutor'))).toContain('never do is hand over a finished piece with no teaching in it')
        expect(homeSoul(memberOf('Tutor'))).toContain('write one model paragraph in full')
        expect(homeSoul(memberOf('Tutor'))).toContain('work one example all the way through')
    })

    it('keep only what a job needs about a child', () => {
        const soul = homeSoul(memberOf('Kids & School'))
        expect(soul).toContain('a first name and an age are usually enough')
        expect(soul).toContain('call the emergency number now')
        expect(homeSoul(memberOf('Tutor'))).toContain('ask for nothing about them beyond what the lesson needs')
    })

    it('help first on health, money and the law, and only then name a professional', () => {
        const rules = readFileSync(new URL('../chief/butler-parts.md', import.meta.url), 'utf8')
        expect(rules).toContain('**Health, money and law: help first.**')
        const helped = [...HOME_CREW, ...members].filter(member => member.advice?.length)
        expect(helped.map(member => member.name)).toEqual(['Rosie', 'Penny', 'Finn', 'Jules', 'June', 'Ada', 'Kip', 'Penny'])
        for (const member of helped) {
            const soul = homeSoul(member)
            expect(soul, member.name).toContain('Give the fullest useful general answer before you mention a professional')
            expect(soul, member.name).toContain('never answer with only "see a doctor", "ask a lawyer" or "talk to an adviser"')
            expect(soul, member.name).toContain('setting a dose or telling somebody to start, stop or change a prescribed medicine')
        }
        for (const title of ['Pets', 'Kids & School']) expect(homeSoul(memberOf(title)), title).toContain('help first')
    })

    it('help first on everything, then point onward (Jason, 2026-12-27)', () => {
        const rules = readFileSync(new URL('../chief/butler-parts.md', import.meta.url), 'utf8')
        expect(rules).toContain('**Help first, then forward.**')
        expect(rules).toContain('teach while doing it')
        for (const member of [...HOME_CREW, ...members]) {
            expect(homeSoul(member), member.name).toContain('Help first, then point onward.')
            expect(homeSoul(member), member.name).toContain('Never answer with only a no or only a referral.')
        }
        expect(homeSoul(memberOf('Home Upkeep'))).toContain('Never assume which country they live in')
        expect(homeSoul(memberOf('Home Upkeep'))).toContain('Never give a pressure, temperature, size, voltage or price from memory')
        expect(homeSoul(memberOf('Home Upkeep'))).not.toMatch(/boiler|mains/)
        expect(homeSoul(memberOf('Home Upkeep'))).toContain('help first: say what is likely wrong, what they can safely check or do themselves')
        expect(homeSoul(memberOf('Job Hunt'))).toContain('show how to present what they really did at its strongest')
        expect(homeSoul(memberOf('Travel'))).toContain('still do everything short of it')
    })
})

describe('the templates with skills, picked or still candidates', () => {
    const members = HOME_CANDIDATES.flatMap(template => template.crew)
    const taken = [...HOME_CREW, ...HOME_TEMPLATES.flatMap(template => template.crew).filter(member => !member.toolSkills?.length)]
    const skilled = [...HOME_TEMPLATES.filter(template => !FIRST_TEN.includes(template.crew[0]!.role)), ...HOME_CANDIDATES]
    const soulOf = (title: string) => homeSoul(skilled.find(template => template.name === `Home Crew · ${title}`)!.crew[0]!)

    it('are Personal templates of one Crew Member, each with skills, its limits and a reason to exist', () => {
        for (const template of skilled) {
            expect(isPersonalTemplate(template), template.name).toBe(true)
            expect(templateIsFor(template, 'work'), template.name).toBe(false)
            expect(template.crew, template.name).toHaveLength(1)
            const [member] = template.crew as [(typeof members)[number]]
            expect(template.name).toBe(`Home Crew · ${member.role}`)
            expect(template.description.length, template.name).toBeLessThanOrEqual(120)
            expect(template.why?.length, template.name).toBeGreaterThan(40)
            expect(template.power?.length, template.name).toBeGreaterThan(40)
            expect(member.skills?.length, member.name).toBeGreaterThanOrEqual(4)
            for (const skill of member.skills ?? []) expect(skill.steps.length, `${member.name}: ${skill.name}`).toBeGreaterThanOrEqual(3)
            expect(member.never?.length, member.name).toBeGreaterThanOrEqual(3)
            expect(member.routine.time).toMatch(/^\d\d:\d\d$/)
        }
    })

    it('take no name, Wing or cube somebody already has while they are candidates', () => {
        const names = [...taken.map(member => member.name), ...members.map(member => member.name)]
        expect(new Set(names).size).toBe(names.length)
        for (const member of members) expect(CORE_CUBES[member.name], member.name).toBeUndefined()
        const wings = [...taken.map(member => member.dept), ...members.map(member => member.dept)]
        expect(new Set(wings).size).toBe(wings.length)
        const cubes = [...taken.map(member => member.cube), ...members.flatMap(member => member.cube ?? [])]
        expect(new Set(cubes).size).toBe(cubes.length)
        for (const member of members) if (member.cube) expect(HOME_CUBE_NAMES, member.name).toContain(member.cube)
    })

    it('carry their skills in their instructions, in the words of a home', () => {
        for (const template of skilled) {
            const [member] = template.crew as [(typeof members)[number]]
            const soul = homeSoul(member)
            expect(forbiddenIn(soul), member.name).toEqual([])
            expect(forbiddenIn(`${template.description} ${template.why} ${template.power} ${member.routine.job}`), member.name).toEqual([])
            expect(soul, member.name).not.toMatch(/\bChief\b|Core Crew|Crew HQ|Dept\.|\bowner\b|\bbusiness\b|\bcustomers?\b/)
            expect(soul).toContain('call_agent with Butler')
            expect(soul).toContain('## Your skills')
            expect(soul).toContain('## What you never do')
            for (const skill of member.skills ?? []) expect(soul, skill.name).toContain(`### ${skill.name}\n${skill.when}\n1. ${skill.steps[0]}`)
        }
    })

    it('end tips on health, money and the law with their lines, and buy or book only on a yes to that one', () => {
        expect(soulOf('Elder Care')).toContain(ADVICE_LINES.health)
        expect(soulOf('Elder Care')).toContain(ADVICE_LINES.law)
        expect(soulOf('Home Buying')).toContain(ADVICE_LINES.money)
        expect(soulOf('Renting')).toContain(ADVICE_LINES.law)
        expect(soulOf('Moving')).toContain('One yes is one booking.')
        expect(soulOf('Party & Hosting')).toContain('One yes is one purchase.')
        expect(soulOf('College Applications')).toContain('You never write or rewrite an essay')
        expect(soulOf('Elder Care')).toContain('call the doctor or the emergency number now')
    })

    it('leave the templates already built as they were', () => {
        for (const member of taken.filter(one => HOME_CREW.includes(one) || FIRST_TEN.includes(one.role))) expect(homeSoul(member)).not.toMatch(/## Your skills|## What you never do/)
    })
})
