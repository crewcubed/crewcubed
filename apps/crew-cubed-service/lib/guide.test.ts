import { describe, expect, it } from 'vitest'

import { BUTLER_DESCRIPTION } from '@rerun/contracts'

import { BUTLER_GUIDE_VERSION } from '../chief/butler-guide.generated'
import { bringGuideUpToDate, GUIDE_NAME, HOME_GUIDE_NAME, GUIDE_NAME_PREFIX, GUIDE_VERSION, guideParts, needsVisit, sweepGuides } from './guide'
import { RULES_BLOCK_TEXT, RULES_VERSION } from '../chief/rules-block.generated'
import { RULES_MARK } from './chief-rules'
import type { OrgCall } from './hub'
import type { KvCommand } from './kv'

type Skill = { slug: string; name: string; audience: { wholeWorkspace: boolean } }

function fakeKv(): KvCommand & { data: Map<string, string> } {
    const data = new Map<string, string>()
    const kv = (async (command: (string | number)[]) => {
        const [name, key, value, ...rest] = command.map(String)
        if (name === 'GET') return data.get(key) ?? null
        if (name === 'DEL') return data.delete(key) ? 1 : 0
        if (name === 'SET') {
            if (rest.includes('NX') && data.has(key)) return null
            data.set(key, value)
            return 'OK'
        }
        throw new Error(`unexpected ${name}`)
    }) as KvCommand & { data: Map<string, string> }
    kv.data = data
    return kv
}

function fakeHub(skills: Skill[], crew: { id: string; name: string; description?: string }[] = [{ id: 'c1', name: 'Nora' }, { id: 'chief', name: 'Chief' }]) {
    const calls: string[] = []
    const written: Record<string, unknown>[] = []
    const org = (async (operation: string, input?: { params?: { workspaceId?: number; tool?: string }; body?: Record<string, unknown> }) => {
        if (operation === 'listWorkspaces') return { data: [1, 2].map(id => ({ id, name: null, externalId: null, locale: 'en', status: 'active', machine: id === 2 ? 'none' : 'running', createdAt: '2026-12-17T00:00:00Z' })), nextCursor: null }
        if (operation === 'listCoworkers') return { agents: crew }
        if (operation === 'getCoworker') return { soul: RULES_BLOCK_TEXT }
        const tool = input?.params?.tool
        const body = input?.body ?? {}
        calls.push(`${tool}${body.slug ? ` ${body.slug}` : ''}${body.agentId ? ` on ${body.agentId}` : ''}`)
        if (tool === 'list_brain_skills') return { skills }
        if (tool === 'upsert_skill') {
            written.push(body)
            return { slug: 'crew-cubed-app-guide-new' }
        }
        if (tool === 'share_skill_to_brain') {
            skills.push({ slug: String(body.slug), name: GUIDE_NAME, audience: { wholeWorkspace: true } })
            return { shared: true }
        }
        if (tool === 'delete_brain_skill' || tool === 'set_brain_skill_audience') return {}
        throw new Error(`unexpected ${operation} ${tool}`)
    }) as unknown as OrgCall
    return { org, calls, written }
}

describe('the guide in a workspace', () => {
    it('reads its description and body from the skill file', () => {
        const { description, body } = guideParts()
        expect(description).toMatch(/^Crew Cubed's own help/)
        expect(body.startsWith('# Crew Cubed App Guide')).toBe(true)
    })

    it('shares the new version on Chief before deleting the old one', async () => {
        const { org, calls } = fakeHub([{ slug: 'old', name: `${GUIDE_NAME_PREFIX}0`, audience: { wholeWorkspace: true } }])
        const kv = fakeKv()
        expect(await bringGuideUpToDate(org, kv, 1, 100)).toBe('shared')
        expect(calls).toEqual(['list_brain_skills', 'upsert_skill on chief', 'share_skill_to_brain crew-cubed-app-guide-new on chief', 'delete_brain_skill old'])
        expect(JSON.parse(kv.data.get('guide:v1:1') as string)).toEqual({ version: GUIDE_VERSION, checkedAt: 100 })
        expect(kv.data.has('guide:v1:lock:1')).toBe(false)
    })

    it("gives Butler's workspace the guide in the words of a home, in place of Chief's", async () => {
        const { org, calls, written } = fakeHub([{ slug: 'work', name: GUIDE_NAME, audience: { wholeWorkspace: true } }], [{ id: 'h', name: 'Holly' }, { id: 'b', name: 'Jeeves', description: BUTLER_DESCRIPTION }])
        const kv = fakeKv()
        expect(await bringGuideUpToDate(org, kv, 1, 100)).toBe('shared')
        expect(calls).toEqual(['list_brain_skills', 'upsert_skill on b', 'share_skill_to_brain crew-cubed-app-guide-new on b', 'delete_brain_skill work'])
        expect(written[0]).toMatchObject({ name: HOME_GUIDE_NAME })
        expect(written[0]?.body).toContain('## Crew Members and Butler')
        expect(written[0]?.body).not.toMatch(/\bChief\b|Crew HQ|Core Crew|\bDepts?\./)
        expect(JSON.parse(kv.data.get('guide:v1:1') as string)).toEqual({ version: GUIDE_VERSION, home: BUTLER_GUIDE_VERSION, checkedAt: 100 })
        expect(needsVisit({ version: GUIDE_VERSION, home: BUTLER_GUIDE_VERSION - 1, checkedAt: 100, rules: RULES_MARK }, 160)).toBe(true)
    })

    it('gives an admin-narrowed guide back to everyone and writes nothing else', async () => {
        const { org, calls } = fakeHub([{ slug: 'g', name: GUIDE_NAME, audience: { wholeWorkspace: false } }])
        expect(await bringGuideUpToDate(org, fakeKv(), 1, 100)).toBe('widened')
        expect(calls).toEqual(['list_brain_skills', 'set_brain_skill_audience g'])
    })

    it('waits for a workspace with no Crew Member, and for one already being written', async () => {
        expect(await bringGuideUpToDate(fakeHub([], []).org, fakeKv(), 1, 100)).toBe('noCrew')
        const kv = fakeKv()
        kv.data.set('guide:v1:lock:1', '1')
        expect(await bringGuideUpToDate(fakeHub([]).org, kv, 1, 100)).toBe('locked')
    })

    it('visits a workspace once a version or a day has passed', () => {
        expect(needsVisit(null, 0)).toBe(true)
        expect(needsVisit({ version: GUIDE_VERSION, checkedAt: 0, rules: RULES_MARK }, 60)).toBe(false)
        expect(needsVisit({ version: GUIDE_VERSION - 1, checkedAt: 0, rules: RULES_MARK }, 60)).toBe(true)
        expect(needsVisit({ version: GUIDE_VERSION, checkedAt: 0, rules: RULES_VERSION }, 60)).toBe(true)
        expect(needsVisit({ version: GUIDE_VERSION, checkedAt: 0 }, 60)).toBe(true)
        expect(needsVisit({ version: GUIDE_VERSION, checkedAt: 0, rules: RULES_MARK }, 24 * 60 * 60)).toBe(true)
    })

    it('sweeps only running workspaces that are due', async () => {
        const { org } = fakeHub([])
        const kv = fakeKv()
        expect(await sweepGuides(org, kv, 100)).toEqual({ visited: 1, outcomes: { shared: 1 }, rules: { current: 1 }, more: false })
        expect(JSON.parse(kv.data.get('guide:v1:1') as string)).toEqual({ version: GUIDE_VERSION, checkedAt: 100, rules: RULES_MARK })
        expect(await sweepGuides(org, kv, 200)).toEqual({ visited: 0, outcomes: {}, rules: {}, more: false })
        expect(await sweepGuides(org, fakeKv(), 100, new Set([3]))).toEqual({ visited: 0, outcomes: {}, rules: {}, more: false })
    })

    it('leaves the rules alone outside the rollout, without visiting every hour, and catches up when it opens', async () => {
        const { org } = fakeHub([])
        const kv = fakeKv()
        expect(await sweepGuides(org, kv, 100, null, new Set([99]))).toEqual({ visited: 1, outcomes: { shared: 1 }, rules: {}, more: false })
        expect(await sweepGuides(org, kv, 200, null, new Set([99]))).toEqual({ visited: 0, outcomes: {}, rules: {}, more: false })
        expect((await sweepGuides(org, kv, 300, null, 'all')).visited).toBe(1)
    })
})
