import { BRAIN_SLUG_RE } from '@rerun/contracts'

// Code is quoted, not prose: a Mermaid diagram's `A[[step]]` or a `[[slug]]` shown as an example
// links nowhere, as the page's editor already reads it.
const CODE = /^ {0,3}(`{3,}(?!`)|~{3,}(?!~))[^\n]*\n[\s\S]*?(?:^ {0,3}\1[^\n]*$|(?![\s\S]))|`[^`\n]+`/gm

// Obsidian syntax: [[slug]], [[slug|label]] and [[slug#heading]] all point at the page `slug`.
// A target that is not a valid slug is someone's prose in brackets, not a link.
export function parseLinks(content: string, self?: string): string[] {
    const found = new Set<string>()
    for (const raw of wikilinkTargets(content.replace(CODE, ''))) {
        const target = raw.trim().toLowerCase()
        if (target !== self && BRAIN_SLUG_RE.test(target)) found.add(target)
    }
    return [...found]
}

function runEnd(text: string, from: number, stops: string): number {
    let at = from
    while (at < text.length && !stops.includes(text[at]!)) at++
    return at
}

// The targets `/(?<!\[)\[\[([^\]|#\n]+)(?:#[^\]|\n]*)?(?:\|[^\]\n]*)?\]\]/g` captures, in one pass. Each
// part runs to the first character that ends it, so every opening met before an opening's reading
// stops reaches the same place and fails or succeeds with it: the search resumes from there.
function wikilinkTargets(text: string): string[] {
    const targets: string[] = []
    let at = text.indexOf('[[')
    while (at !== -1) {
        if (at > 0 && text[at - 1] === '[') {
            at = text.indexOf('[[', at + 1)
            continue
        }
        const targetEnd = runEnd(text, at + 2, ']|#\n')
        let end = targetEnd
        if (end > at + 2) {
            if (text[end] === '#') end = runEnd(text, end + 1, ']|\n')
            if (text[end] === '|') end = runEnd(text, end + 1, ']\n')
            if (text.startsWith(']]', end)) {
                targets.push(text.slice(at + 2, targetEnd))
                end += 2
            }
        }
        at = text.indexOf('[[', end)
    }
    return targets
}
