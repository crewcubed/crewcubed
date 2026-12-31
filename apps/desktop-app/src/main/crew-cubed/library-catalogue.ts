// [CREW-CUBED] Our own library in the desktop's template library (docs/crew-cubed/own-library.md). The hub
// lists Rerun's original of every template we copied beside our copy, and files every organization template
// under "other": the library's categories then hold only originals, and every count holds both. The
// list is set right as it arrives, so the categories, the counts, the search and the use cases all read
// the same templates. These functions are injected into the page as text: no import, no closure.

type CatalogueTemplate = { id: string; slug: string; title: string; category: string }

// `home`: a Personal workspace, where only the Home Crews are listed, as on the phone; a Work
// workspace lists no Home Crew (docs/crew-cubed/crew-home-plan.md).
export function ownLibraryTemplates<T extends CatalogueTemplate>(templates: T[], copies: Record<string, string>, unlistedCategories: Record<string, string>, home = false): T[] {
    const copied = new Set(Object.values(copies))
    const originalCategory = new Map(templates.filter((template) => copied.has(template.slug)).map((template) => [template.slug, template.category]))
    const crewOf = (title: string) => (/^core crew(\s*·|$)/i.test(title) ? 'work' : /^home crew(\s*·|$)/i.test(title) ? 'home' : null)
    return templates
        .filter((template) => !copied.has(template.slug) && (home ? crewOf(template.title) === 'home' : crewOf(template.title) !== 'home'))
        .map((template) => {
            // The Core Crews have a tab of their own: a category the library does not know keeps them off every
            // shelf, "Other" included (Jason, 2026-12-16), and the tab's search still finds them.
            // A Personal template of one Crew Member is a Specialist (Jason, 2026-12-31): on the shelves, under its own title.
            if (/^home crew\s*·/i.test(template.title)) return { ...template, title: template.title.slice(template.title.indexOf('·') + 1).trim(), category: 'other' }
            if (crewOf(template.title)) return { ...template, category: 'core-crew' }
            const original = copies[template.id]
            const category = original ? (originalCategory.get(original) ?? unlistedCategories[original]) : undefined
            return category ? { ...template, category } : template
        })
}

// A server action's answer is a stream of rows `<id>:<json>\n`, and of text rows `<id>:T<hex byte length>,<text>`
// with no line end. The row that is a list of templates is rewritten; every other byte is kept.
export function rewriteTemplateRows(bytes: Uint8Array, rewrite: (templates: CatalogueTemplate[]) => CatalogueTemplate[]): Uint8Array | null {
    const decoder = new TextDecoder()
    const encoder = new TextEncoder()
    const parts: Uint8Array[] = []
    let changed = false
    let at = 0
    while (at < bytes.length) {
        const colon = bytes.indexOf(58, at)
        if (colon < 0) return null
        if (bytes[colon + 1] === 84) {
            const comma = bytes.indexOf(44, colon)
            const length = parseInt(decoder.decode(bytes.subarray(colon + 2, comma)), 16)
            if (comma < 0 || !Number.isFinite(length)) return null
            parts.push(bytes.subarray(at, comma + 1 + length))
            at = comma + 1 + length
            continue
        }
        const newline = bytes.indexOf(10, colon)
        const end = newline < 0 ? bytes.length : newline
        const next = newline < 0 ? bytes.length : newline + 1
        let value: unknown = null
        if (bytes[colon + 1] === 91) {
            try {
                value = JSON.parse(decoder.decode(bytes.subarray(colon + 1, end)))
            } catch {
                value = null
            }
        }
        const isTemplates = Array.isArray(value) && value.length > 0 && value.every((item) => item && typeof item.slug === 'string' && typeof item.category === 'string' && Array.isArray(item.agents))
        if (isTemplates) {
            changed = true
            parts.push(bytes.subarray(at, colon + 1), encoder.encode(JSON.stringify(rewrite(value as CatalogueTemplate[]))), bytes.subarray(end, next))
        } else {
            parts.push(bytes.subarray(at, next))
        }
        at = next
    }
    if (!changed) return null
    const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
    let offset = 0
    for (const part of parts) {
        out.set(part, offset)
        offset += part.length
    }
    return out
}

const LIST_ACTION = 'listLibraryTemplatesAction'
const ACTION_REFERENCE = 'createServerReference\\)?\\("([0-9a-f]{40,})"[^)]{0,200}?"' + LIST_ACTION + '"'

// Runs inside hostedPageScript's function, before the page asks for anything. Only the library's own
// request is read (its action id is found in the page's scripts the first time a call without arguments
// goes out), so no other answer, streamed or not, waits on this.
export function libraryCatalogueScript(copies: Record<string, string>, unlistedCategories: Record<string, string>): string {
    return `
    const ownLibraryTemplates = ${ownLibraryTemplates.toString()}
    const rewriteTemplateRows = ${rewriteTemplateRows.toString()}
    const LIBRARY_COPY_SLUGS = ${JSON.stringify(copies)}
    const UNLISTED_CATEGORIES = ${JSON.stringify(unlistedCategories)}
    const ACTION_REFERENCE = new RegExp(${JSON.stringify(ACTION_REFERENCE)})
    let libraryActionId = null
    async function findLibraryAction() {
        if (libraryActionId) return libraryActionId
        const sources = new Set([...document.querySelectorAll('script[src]')].map((node) => node.src))
        for (const entry of performance.getEntriesByType('resource')) if (entry.name.endsWith('.js')) sources.add(entry.name)
        for (const source of sources) {
            const text = await window.__crewCubedPageFetch(source).then((answer) => answer.text()).catch(() => '')
            const found = text.match(ACTION_REFERENCE)
            if (found) return (libraryActionId = found[1])
        }
        return null
    }
    window.__crewCubedPageFetch = window.fetch.bind(window)
    window.fetch = async function (input, init) {
        const answer = await window.__crewCubedPageFetch(input, init)
        const action = init?.headers ? new Headers(init.headers).get('Next-Action') : null
        if (!action || init.body !== '[]' || action !== (await findLibraryAction())) return answer
        try {
            const bytes = new Uint8Array(await answer.clone().arrayBuffer())
            const rewritten = rewriteTemplateRows(bytes, (templates) => ownLibraryTemplates(templates, LIBRARY_COPY_SLUGS, UNLISTED_CATEGORIES, window.__crewCubedLeadKind === 'butler'))
            return rewritten ? new Response(rewritten, { status: answer.status, statusText: answer.statusText, headers: answer.headers }) : answer
        } catch {
            return answer
        }
    }
`
}
