// [CREW-CUBED] The Crew Cubed App Guide in every workspace (docs/crew-cubed/app-guide.md): a Brain skill shared
// with the whole workspace, one skill per version, brought up to date by its own hourly sweep. The same visit keeps
// Chief's rules block current (chief-rules.ts).
import { chiefIdOf, leadOf } from '@rerun/contracts'
import { z } from 'zod'

import { APP_GUIDE_MARKDOWN } from '../chief/app-guide.generated.js'
import { BUTLER_GUIDE_MARKDOWN, BUTLER_GUIDE_VERSION } from '../chief/butler-guide.generated.js'
import versions from '../chief/guide-versions.json' with { type: 'json' }
import { bringChiefRulesUpToDate, RULES_MARK, type RulesOutcome } from './chief-rules.js'
import type { LinkRollout } from './chief-link.js'
import type { OrgCall } from './hub.js'
import type { KvCommand } from './kv.js'

export const GUIDE_NAME_PREFIX = 'Crew Cubed App Guide v'
export const GUIDE_VERSION = Math.max(...Object.keys(versions).map(Number))
export const GUIDE_NAME = `${GUIDE_NAME_PREFIX}${GUIDE_VERSION}`
// Where Butler leads, the same guide in the words of a home.
export const HOME_GUIDE_NAME = `${GUIDE_NAME} Home ${BUTLER_GUIDE_VERSION}`

const DAY_SECONDS = 24 * 60 * 60
const LOCK_SECONDS = 120
// Each write is four or five hub calls of up to 20 seconds; a run stays inside the function's time.
const WRITES_PER_RUN = 8

const recordKey = (workspaceId: number) => `guide:v1:${workspaceId}`
const lockKey = (workspaceId: number) => `guide:v1:lock:${workspaceId}`

export function guideParts(markdown: string = APP_GUIDE_MARKDOWN): { description: string; body: string } {
    const match = markdown.match(/^---\n[\s\S]*?^description: (.+)$[\s\S]*?^---\n/m)
    if (!match) throw new Error('The app guide has no frontmatter description')
    return { description: match[1].trim(), body: markdown.slice(match[0].length).trimStart() }
}

const workspacePage = z.object({ data: z.array(z.looseObject({ id: z.number(), status: z.string(), machine: z.string() })), nextCursor: z.string().nullable() })
const brainSkills = z.object({ skills: z.array(z.looseObject({ slug: z.string(), name: z.string(), audience: z.looseObject({ wholeWorkspace: z.boolean() }) })) })
const crewList = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string(), description: z.string().nullish() })) })
const upserted = z.looseObject({ slug: z.string() })
// `home`: the version of Butler's guide, in a workspace he leads.
const stored = z.object({ version: z.number(), home: z.number().optional(), checkedAt: z.number(), rules: z.union([z.number(), z.string()]).optional() })

type GuideRecord = z.infer<typeof stored>

async function readRecord(kv: KvCommand, workspaceId: number): Promise<GuideRecord | null> {
    const raw = await kv(['GET', recordKey(workspaceId)])
    if (typeof raw !== 'string') return null
    try {
        const parsed = stored.safeParse(JSON.parse(raw))
        return parsed.success ? parsed.data : null
    } catch {
        return null
    }
}

async function markRules(kv: KvCommand, workspaceId: number): Promise<void> {
    const record = await readRecord(kv, workspaceId)
    if (record) await kv(['SET', recordKey(workspaceId), JSON.stringify({ ...record, rules: RULES_MARK } satisfies GuideRecord)])
}

export function needsVisit(record: GuideRecord | null, nowSeconds: number, withRules = true): boolean {
    return !record || record.version !== GUIDE_VERSION || (record.home !== undefined && record.home !== BUTLER_GUIDE_VERSION) || (withRules && record.rules !== RULES_MARK) || nowSeconds - record.checkedAt >= DAY_SECONDS
}

export type GuideOutcome = 'current' | 'shared' | 'widened' | 'noCrew' | 'locked'

// Leaves exactly one guide in the Brain, this version, shared with the whole workspace. The new version is
// shared before the older ones are deleted, so the workspace is never without one.
export async function bringGuideUpToDate(org: OrgCall, kv: KvCommand, workspaceId: number, nowSeconds: number): Promise<GuideOutcome> {
    if ((await kv(['SET', lockKey(workspaceId), '1', 'NX', 'EX', LOCK_SECONDS])) !== 'OK') return 'locked'
    try {
        const tool = (name: string, body: unknown) => org('runWorkspaceTool', { params: { workspaceId, tool: name }, body })
        const guides = brainSkills.parse(await tool('list_brain_skills', {})).skills.filter(skill => skill.name.startsWith(GUIDE_NAME_PREFIX))
        const crew = crewList.parse(await org('listCoworkers', { params: { workspaceId } })).agents
        const home = leadOf(crew)?.kind === 'butler'
        const guideName = home ? HOME_GUIDE_NAME : GUIDE_NAME
        const current = guides.find(skill => skill.name === guideName)
        let outcome: GuideOutcome = 'current'
        if (current && !current.audience.wholeWorkspace) {
            await tool('set_brain_skill_audience', { slug: current.slug, wholeWorkspace: true })
            outcome = 'widened'
        }
        if (!current) {
            const owner = chiefIdOf(crew) ?? crew[0]?.id
            if (!owner) return 'noCrew'
            const { slug } = upserted.parse(await tool('upsert_skill', { agentId: owner, name: guideName, ...guideParts(home ? BUTLER_GUIDE_MARKDOWN : undefined) }))
            await tool('share_skill_to_brain', { agentId: owner, slug, wholeWorkspace: true })
            outcome = 'shared'
        }
        for (const older of guides.filter(skill => skill.name !== guideName)) await tool('delete_brain_skill', { slug: older.slug, confirm: true })
        await kv(['SET', recordKey(workspaceId), JSON.stringify({ version: GUIDE_VERSION, ...(home ? { home: BUTLER_GUIDE_VERSION } : {}), checkedAt: nowSeconds } satisfies GuideRecord)])
        return outcome
    } finally {
        await kv(['DEL', lockKey(workspaceId)])
    }
}

export type GuideSweep = { visited: number; outcomes: Partial<{ [key in GuideOutcome | 'failed']: number }>; rules: Partial<{ [key in RulesOutcome | 'failed']: number }>; more: boolean; skipped?: { workspaceId: number; reason: string }[] }

// `rulesFor` holds the rules back to the workspaces whose Chief has the newest tools (CHIEF_NEXT_ROLLOUT): the rules teach them.
// One page walk of the organization's workspaces; only those due a visit cost hub calls, at most
// WRITES_PER_RUN of them, and the next hourly run picks up the rest.
export async function sweepGuides(org: OrgCall, kv: KvCommand, nowSeconds: number, only: ReadonlySet<number> | null = null, rulesFor: LinkRollout = 'all'): Promise<GuideSweep> {
    const sweep: GuideSweep = { visited: 0, outcomes: {}, rules: {}, more: false }
    let cursor: string | null = null
    do {
        const page = workspacePage.parse(await org('listWorkspaces', { query: cursor ? { cursor } : {} }))
        for (const workspace of page.data) {
            if (only && !only.has(workspace.id)) continue
            const withRules = rulesFor === 'all' || rulesFor.has(workspace.id)
            const reason = workspace.status !== 'active' ? `status ${workspace.status}` : workspace.machine !== 'running' ? `machine ${workspace.machine}` : null
            const due = reason === null && needsVisit(await readRecord(kv, workspace.id), nowSeconds, withRules)
            // A rollout limited to a few workspaces says why it left one of them alone.
            if (only && !due) (sweep.skipped ??= []).push({ workspaceId: workspace.id, reason: reason ?? 'up to date' })
            if (!due) continue
            if (sweep.visited >= WRITES_PER_RUN) {
                sweep.more = true
                return sweep
            }
            sweep.visited += 1
            const outcome = await bringGuideUpToDate(org, kv, workspace.id, nowSeconds).catch(err => {
                console.error('[crew-cubed-service] guide: workspace not brought up to date', workspace.id, err instanceof Error ? `${err.name} ${err.message}` : err)
                return 'failed' as const
            })
            sweep.outcomes[outcome] = (sweep.outcomes[outcome] ?? 0) + 1
            if (outcome === 'locked' || outcome === 'failed' || !withRules) continue
            const rules = await bringChiefRulesUpToDate(org, workspace.id).catch(err => {
                console.error('[crew-cubed-service] chief rules: workspace not brought up to date', workspace.id, err instanceof Error ? `${err.name} ${err.message}` : err)
                return 'failed' as const
            })
            sweep.rules[rules] = (sweep.rules[rules] ?? 0) + 1
            if (rules !== 'failed') await markRules(kv, workspace.id)
        }
        cursor = page.nextCursor
    } while (cursor)
    return sweep
}
