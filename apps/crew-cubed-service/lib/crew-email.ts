// [CREW-CUBED] The Brain page that tells every Crew Member its own email address (docs/crew-cubed/app-guide.md,
// decisions 8 to 12). Only a person's session can read an address, so the page is refreshed when someone
// opens an app (GET /v1/pins), after the answer, at most once an hour per workspace.
import { CREW_CUBED_SERVICE_HEADERS, mobileApi } from '@rerun/contracts'
import { z } from 'zod'

import type { OrgCall } from './hub.js'
import type { Caller } from './identity.js'
import type { KvCommand } from './kv.js'
import type { HubSession } from './sign-in.js'

export const EMAIL_PAGE_SLUG = 'crew-email-addresses'
export const EMAIL_PAGE_TITLE = 'Crew Member email addresses'
const STAMP_SECONDS = 60 * 60
const READ_TIMEOUT_MS = 8_000

const stampKey = (workspaceId: number) => `crew-email:v1:${workspaceId}`

const crewList = z.object({ agents: z.array(z.looseObject({ id: z.string(), name: z.string() })) })
const emailView = z.object({ address: z.string().nullable() })
const pageView = z.looseObject({ content: z.string(), hash: z.string() })

export type EmailLine = { id: string; name: string; address: string }

const LINE = /^- \*\*(.+)\*\*: (\S+@\S+) <!-- (\S+) -->$/

export function readLines(content: string): EmailLine[] {
    return content.split('\n').flatMap(line => {
        const match = line.match(LINE)
        return match ? [{ name: match[1], address: match[2], id: match[3] }] : []
    })
}

export function renderPage(lines: readonly EmailLine[]): string {
    const sorted = [...lines].sort((a, b) => a.name.localeCompare(b.name))
    return [
        `# ${EMAIL_PAGE_TITLE}`,
        '',
        "Every Crew Member's own email address. A mail to it reaches that Crew Member. Written by Crew Cubed when someone opens the app; do not edit.",
        '',
        ...sorted.map(line => `- **${line.name.replace(/\*/g, '')}**: ${line.address} <!-- ${line.id} -->`),
        '',
    ].join('\n')
}

// An admin reads every Crew Member, so their list replaces the page. Anyone else may reach only some Depts.:
// their lines are added or updated, and the others are kept.
export function mergeLines(existing: readonly EmailLine[], read: readonly EmailLine[], complete: boolean): EmailLine[] {
    if (complete) return [...read]
    const byId = new Map(existing.map(line => [line.id, line]))
    for (const line of read) byId.set(line.id, line)
    return [...byId.values()]
}

async function addressOf(hub: HubSession, workspaceId: number, crewMemberId: string): Promise<string | null> {
    const path = mobileApi.getAgentEmail.path.replace('{id}', encodeURIComponent(crewMemberId))
    const res = await hub.send(new URL(path, hub.origin), {
        headers: { authorization: `Bearer ${hub.token}`, [CREW_CUBED_SERVICE_HEADERS.workspace]: String(workspaceId) },
        signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    })
    if (!res.ok) return null
    const view = emailView.safeParse(await res.json().catch(() => null))
    return view.success ? view.data.address : null
}

export type EmailPageOutcome = 'recent' | 'unchanged' | 'written' | 'conflict' | 'noAddresses'

export async function refreshEmailPage(org: OrgCall, kv: KvCommand, caller: Caller, hub: HubSession): Promise<EmailPageOutcome> {
    if ((await kv(['SET', stampKey(caller.workspaceId), '1', 'NX', 'EX', STAMP_SECONDS])) !== 'OK') return 'recent'
    const workspaceId = caller.workspaceId
    const crew = crewList.parse(await org('listCoworkers', { params: { workspaceId } })).agents
    const read = (await Promise.all(crew.map(async member => ({ ...member, address: await addressOf(hub, workspaceId, member.id).catch(() => null) })))).flatMap(member =>
        member.address ? [{ id: member.id, name: member.name, address: member.address }] : [],
    )
    if (read.length === 0) return 'noAddresses'

    const tool = (name: string, body: unknown) => org('runWorkspaceTool', { params: { workspaceId, tool: name }, body })
    const page = await tool('get_brain_page', { slug: EMAIL_PAGE_SLUG })
        .then(answer => pageView.parse(answer))
        .catch(() => null)
    const content = renderPage(mergeLines(page ? readLines(page.content) : [], read, caller.admin))
    if (page?.content === content) return 'unchanged'
    try {
        await tool('write_brain_page', { slug: EMAIL_PAGE_SLUG, title: EMAIL_PAGE_TITLE, type: 'note', content, baseHash: page?.hash ?? null })
        return 'written'
    } catch {
        // Someone else wrote it since it was read: the next hour's open writes it again.
        return 'conflict'
    }
}
