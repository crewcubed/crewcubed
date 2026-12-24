import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import versions from './rules-versions.json' with { type: 'json' }
import { RULES_BLOCK_TEXT, RULES_VERSION } from './rules-block.generated'
import { rulesBlocks } from './rules'
import { matchTrades, renderTradesSkill, TRADES } from './trades'
import { ALLOW_MARKER, forbiddenIn, readable, REQUIRED } from './words'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
const soul = read('./soul.md')
const skills = ['crew-cubed-app-guide', 'crew-cubed-tools', 'crew-cubed-trades'].map(name => ({ name, text: read(`./skills/${name}.md`) }))

describe("Chief's soul", () => {
    it('holds our rules block once, as a version we shipped', () => {
        const blocks = rulesBlocks(soul)
        expect(blocks).toHaveLength(1)
        const [block] = blocks
        expect((versions as Record<string, string>)[String(block.version)]).toBe(block.sha256)
        expect(Math.max(...Object.keys(versions).map(Number))).toBe(block.version)
    })

    it('says no forbidden word, outside its three marked lines', () => {
        expect(forbiddenIn(rulesBlocks(soul)[0].text)).toEqual([])
        expect(soul.split('\n').filter(line => line.includes(ALLOW_MARKER))).toHaveLength(3)
    })

    it('ships its block to the reconcile of live Chiefs (pnpm chief:guide)', () => {
        expect(RULES_BLOCK_TEXT).toBe(rulesBlocks(soul)[0].text)
        expect(RULES_VERSION).toBe(rulesBlocks(soul)[0].version)
    })

    it('uses every required word', () => {
        const plain = readable(rulesBlocks(soul)[0].text)
        for (const word of REQUIRED) expect(plain, word).toContain(word.toLowerCase())
    })
})

describe("Chief's skills", () => {
    it.each(skills)('$name starts with the frontmatter a skill needs', ({ name, text }) => {
        expect(text).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription: .+\\n---\\n`))
    })

    it.each(skills)('$name says no forbidden word', ({ name, text }) => {
        expect(text).not.toContain(ALLOW_MARKER)
        expect(forbiddenIn(text, name === 'crew-cubed-trades' ? 'all' : 'names')).toEqual([])
    })

    it('reads every line of the trades skill but its quoted names', () => {
        expect(renderTradesSkill().split('\n').filter(line => line.startsWith('- ')).every(line => line.replace(/`[^`]*`/g, '').replace(/[\s,:()\[\]→-]/g, '') === '')).toBe(true)
    })

    it('ships the trades skill the map writes', () => {
        expect(read('./skills/crew-cubed-trades.md')).toBe(renderTradesSkill())
    })
})

describe('the word check', () => {
    it('catches plurals, possessives and phrases broken over lines', () => {
        expect(forbiddenIn('Two Coworkers and the agent’s Boxes')).toEqual(['coworker', 'agent', 'Box'])
        expect(forbiddenIn("Rerun's docs, the Chief of\nStaff, in the\nbrowser")).toEqual(['Rerun', 'Chief of Staff', 'in the browser'])
        expect(forbiddenIn('open app.crewcubed.com or a web app; your spaces')).toEqual(['space', 'app.crewcubed.com', 'web app'])
    })

    it('leaves tool names, words inside words and marked lines alone', () => {
        expect(forbiddenIn('Call `create_agent` and `list_spaces` in this workspace, Chief.')).toEqual([])
        expect(forbiddenIn(`Never say agent. ${ALLOW_MARKER}\nA Crew Member.`)).toEqual([])
    })

    it('reads other code spans and HTML comments', () => {
        expect(forbiddenIn('Open `the Box` now')).toEqual(['Box'])
        expect(forbiddenIn('<!-- ask the coworker -->')).toEqual(['coworker'])
    })
})

describe('the trade map', () => {
    it('gives every trade a Core Crew and a crew', () => {
        expect(TRADES.length).toBeGreaterThan(90)
        for (const trade of TRADES) {
            expect(trade.templateName, trade.key).toMatch(/^Core Crew( · .+)?$/)
            expect(trade.crew.length, trade.key).toBeGreaterThan(0)
        }
    })

    it('keeps names and aliases unique across trades', () => {
        const seen = new Map<string, string>()
        for (const trade of TRADES) {
            for (const term of new Set([trade.name, ...trade.aliases].map(word => word.toLowerCase()))) {
                expect(seen.get(term), `${term} in ${trade.key} and ${seen.get(term)}`).toBeUndefined()
                seen.set(term, trade.key)
            }
        }
    })

    it('finds the trade in what a person says', () => {
        expect(matchTrades('I run a barbershop')[0]?.templateName).toBe('Core Crew · Barbershops')
        expect(matchTrades('Accountants')[0]?.key).toBe('accountants')
        expect(matchTrades('   ')).toEqual([])
        expect(matchTrades('something nobody sells')).toEqual([])
    })
})

describe('the app guide', () => {
    const markdown = read('./skills/crew-cubed-app-guide.md')

    it('ships as the generated module, under a version for its exact text', async () => {
        const { APP_GUIDE_MARKDOWN } = await import('./app-guide.generated')
        expect(APP_GUIDE_MARKDOWN, 'run pnpm chief:guide').toBe(markdown)
        const guideVersions = JSON.parse(read('./guide-versions.json')) as Record<string, string>
        const latest = Math.max(...Object.keys(guideVersions).map(Number))
        expect(guideVersions[String(latest)], 'run pnpm chief:guide').toBe(createHash('sha256').update(markdown).digest('hex'))
    })

    it('tells a Crew Member where its address is', () => {
        expect(markdown).toContain('`crew-email-addresses`')
    })
})
