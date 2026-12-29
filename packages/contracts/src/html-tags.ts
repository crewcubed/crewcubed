// The `<name …>` tags of a page as `<name[^>]*>` reads them, each in one pass: from its opening to the
// first `>` after it, or to the end of the page when none follows. An opening met inside a tag is part
// of that tag's text, never read again: its own text would be a tail of the same tag.
export type HtmlTag = { start: number; attributes: string; end: number; closed: boolean }

export function* htmlTags(html: string, name: string, { from = 0, wholeWord = false } = {}): Generator<HtmlTag> {
    const opening = new RegExp(`<${name}${wholeWord ? '\\b' : ''}`, 'gi')
    opening.lastIndex = from
    for (let match = opening.exec(html); match; match = opening.exec(html)) {
        const attributesStart = match.index + match[0].length
        const close = html.indexOf('>', attributesStart)
        if (close === -1) {
            yield { start: match.index, attributes: html.slice(attributesStart), end: html.length, closed: false }
            return
        }
        yield { start: match.index, attributes: html.slice(attributesStart, close), end: close + 1, closed: true }
        opening.lastIndex = close + 1
    }
}

// What `<name[^>]*>` finds first: the first opening, when a `>` closes it.
export function firstClosedTag(html: string, name: string, options: { wholeWord?: boolean } = {}): HtmlTag | null {
    const first = htmlTags(html, name, options).next()
    return !first.done && first.value.closed ? first.value : null
}

// The first `<name …>` whose text, past its first character, holds `attribute`: what
// `<name[^>]+attribute[^>]*>` finds when `closed`, `<name[^>]+attribute` otherwise.
export function firstTagWith(html: string, name: string, attribute: RegExp, { closed = true, from = 0 } = {}): HtmlTag | null {
    for (const tag of htmlTags(html, name, { from })) {
        if ((tag.closed || !closed) && attribute.test(tag.attributes.slice(1))) return tag
    }
    return null
}

// The text between the end of `tag` and the first `</name>` after it, as `([\s\S]*?)<\/name>` reads it.
export function textUntilClosing(html: string, tag: HtmlTag, name: string): { text: string; end: number } | null {
    const closing = new RegExp(`</${name}>`, 'gi')
    closing.lastIndex = tag.end
    const found = closing.exec(html)
    return found ? { text: html.slice(tag.end, found.index), end: found.index + found[0].length } : null
}

// The trimmed `content` of the first `<meta name|property="key" …>`, as
// `<meta[^>]+(?:name|property)=["']key["'][^>]*>` then `content=["']([^"']*)["']` read it.
export function metaTagContent(html: string, key: string): string | null {
    const tag = firstTagWith(html, 'meta', new RegExp(`(?:name|property)=["']${key}["']`, 'i'))
    return (tag && /content=["']([^"']*)["']/i.exec(html.slice(tag.start, tag.end))?.[1]?.trim()) || null
}

// The inner HTML of each `<name …>…</name>` whose opening tag passes `opens`, in order, as
// `<name[^>]*>([\s\S]*?)<\/name>` reads them: past one that never closes, none after it does.
export function* elementBodies(html: string, name: string, { wholeWord = false, opens = () => true }: { wholeWord?: boolean; opens?: (tag: HtmlTag) => boolean } = {}): Generator<string> {
    let from = 0
    for (;;) {
        let body: { text: string; end: number } | null = null
        for (const tag of htmlTags(html, name, { from, wholeWord })) {
            if (!tag.closed) return
            if (!opens(tag)) continue
            body = textUntilClosing(html, tag, name)
            break
        }
        if (!body) return
        yield body.text
        from = body.end
    }
}

// Each element of one of `names`, from its opening to its closing tag, in order, as
// `<(a|b)\b[\s\S]*?<\/\1>` reads them: an element that never closes is passed over, and so is every later
// one of its name, whose closing would have to come after it too.
export function* outerElements(html: string, names: string[]): Generator<string> {
    const opening = new RegExp(`<(${names.join('|')})\\b`, 'gi')
    const closings = new Map<string, { pattern: RegExp; next?: RegExpExecArray | null }>()
    for (let open = opening.exec(html); open; open = opening.exec(html)) {
        const name = open[1]!.toLowerCase()
        const after = open.index + open[0].length
        let closing = closings.get(name)
        if (!closing) closings.set(name, (closing = { pattern: new RegExp(`</${name}>`, 'gi') }))
        if (closing.next === undefined || (closing.next && closing.next.index < after)) {
            closing.pattern.lastIndex = after
            closing.next = closing.pattern.exec(html)
        }
        if (!closing.next) continue
        const end = closing.next.index + closing.next[0].length
        yield html.slice(open.index, end)
        opening.lastIndex = end
    }
}
