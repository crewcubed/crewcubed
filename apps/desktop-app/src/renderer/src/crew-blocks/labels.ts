// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The main app's own words for each action, in the person's language: read from Rerun's language
// packs, so a menu here says exactly what the main app's menu says.

import { matchLocale } from '@rerun/i18n'
import { crewWords, rewrittenText, type BuildingRewrites } from '@rerun/contracts'
import { ACTIONS, type Action, type ActionId } from '../../../shared/crew-blocks/actions'
import { live } from '../../../shared/crew-words'

type Messages = Record<string, unknown>

const OTHER_LABELS = {
    boxMore: { file: 'workspaceView', path: 'list.boxMore', english: 'Actions for {name}' },
    boxList: { file: 'workspaceView', path: 'list.label', english: 'Coworkers' },
    card: { file: 'workspaceView', path: 'tile.card', english: 'Coworker card' },
} satisfies Record<string, Action['label']>

export type Labels = Record<ActionId | keyof typeof OTHER_LABELS, string>
type Files = { builder?: Messages; workspaceView?: Messages }

const PACKS = import.meta.glob<Messages>('../../../../../../packages/i18n/messages/*/{builder,workspaceView}.json', { import: 'default' })

function read(messages: Messages | undefined, path: string): string | null {
    let at: unknown = messages
    for (const part of path.split('.')) at = at && typeof at === 'object' ? (at as Messages)[part] : undefined
    return typeof at === 'string' && at.trim() ? at : null
}

// Keyed by locale: the bundler rewrites the paths it was given.
const REWRITES = Object.fromEntries(
    Object.entries(import.meta.glob<BuildingRewrites>('../../../../../../apps/mobile/crew-cubed/building-texts/*.json', { import: 'default' })).map(([file, load]) => [file.split('/').pop()!.slice(0, -'.json'.length), load]),
)

// In a Personal workspace these say Wing where the main app's say Dept. (shared/crew-words.ts): read through live().
export function labelsFrom(files: Files, rewrites?: BuildingRewrites): Labels {
    return live(rawLabels(files, rewrites))
}

function rawLabels(files: Files, rewrites?: BuildingRewrites): Labels {
    const all: [string, Action['label']][] = [...ACTIONS.map((action): [string, Action['label']] => [action.id, action.label]), ...Object.entries(OTHER_LABELS)]
    return Object.fromEntries(
        all.map(([id, label]) => {
            const own = read(files[label.file], label.path)
            return [id, own === null ? crewWords(label.english) : (rewrittenText(rewrites, `${label.file}.${label.path}`, own) ?? own)]
        }),
    ) as Labels
}

// The main app's labels say Building (building-rename.md, building-languages.md), so the steps that name them do too.
const inEnglish = (labels: Labels): Labels => Object.fromEntries(Object.entries(labels).map(([id, label]) => [id, crewWords(label)])) as Labels

export async function loadLabels(locale: string): Promise<Labels> {
    const pack = matchLocale(locale)
    if (!pack) return live(inEnglish(rawLabels({})))
    const load = (file: keyof Files) => PACKS[`../../../../../../packages/i18n/messages/${pack}/${file}.json`]?.().catch(() => undefined)
    const rewrites = REWRITES[pack]?.().catch(() => undefined)
    const [builder, workspaceView, own] = await Promise.all([load('builder'), load('workspaceView'), rewrites])
    const labels = rawLabels({ builder, workspaceView }, own)
    return live(pack === 'en' ? inEnglish(labels) : labels)
}
