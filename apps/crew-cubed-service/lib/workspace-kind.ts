// [CREW-CUBED] Work or Personal (docs/crew-cubed/crew-home-plan.md): each is a workspace of its own, and a payer has at most one
// of each. The hub does not know which is which: it is kept here, set when we make the workspace and never by the customer.
// A workspace made before this has no record and is a Work one.
export type WorkspaceKind = 'work' | 'personal'

type Command = (command: (string | number)[]) => Promise<unknown>

// Not under `upgrades:v1:`: both doors read it, with and without Stripe's mode (lib/kv.ts).
const KINDS = 'workspace-kinds:v1'
// What one payer has, by the Checkout that pays for it.
const PAIRS = 'workspace-pairs:v1'

// The Checkout names the first workspace; the Personal one made beside a Work one carries it with this ending.
export const SECOND_ENDING = ':personal'

export const otherKind = (kind: WorkspaceKind): WorkspaceKind => (kind === 'work' ? 'personal' : 'work')

export async function kindOf(kv: Command, workspaceId: number): Promise<WorkspaceKind> {
    return (await kv(['HGET', KINDS, String(workspaceId)])) === 'personal' ? 'personal' : 'work'
}

export type Pair = Partial<Record<WorkspaceKind, number>>

export async function pairOf(kv: Command, checkoutId: string): Promise<Pair> {
    const raw = await kv(['HGET', PAIRS, checkoutId])
    if (typeof raw !== 'string') return {}
    try {
        const { work, personal } = JSON.parse(raw) as Pair
        return { ...(Number.isInteger(work) ? { work } : {}), ...(Number.isInteger(personal) ? { personal } : {}) }
    } catch {
        return {}
    }
}

// Written before the customer is let in: a Personal workspace is never taken for a Work one.
export async function noteWorkspace(kv: Command, checkoutId: string, kind: WorkspaceKind, workspaceId: number): Promise<void> {
    if (kind === 'personal') await kv(['HSET', KINDS, String(workspaceId), 'personal'])
    await kv(['HSET', PAIRS, checkoutId, JSON.stringify({ ...(await pairOf(kv, checkoutId)), [kind]: workspaceId })])
}

// The Home Crew and every "Home Crew · …" are the Personal templates; everything else is for Work.
export const isPersonalTemplate = (template: { name: string }): boolean => /^home crew(\s*·|$)/i.test(template.name.trim())
export const templateIsFor = (template: { name: string }, kind: WorkspaceKind): boolean => isPersonalTemplate(template) === (kind === 'personal')
