import { escapeMarkerAttribute, unescapeMarkerAttribute } from './marker-attribute.js'
import { firstAtOrAfter } from './sorted-positions.js'

// A reply that quotes a passage of an earlier message. The engine only stores the message text, so
// the quote rides in it as a block at the head, before the words of the person (the voice marker and
// the attachments reference stay at the end). The coworker reads it as is: the passage, who wrote it
// and the message it comes from, then the question.
export type MessageQuote = {
    /** Who wrote the passage: the coworker's name, or QUOTE_FROM_USER for a passage of the person. */
    from: string
    /** The message the passage comes from, as the conversation's history names it. */
    messageId: string
    text: string
}

// Written in English on purpose: the coworker reads it, the screen shows its own word for it.
export const QUOTE_FROM_USER = 'You'

const BLOCK = /^<quote from="([^"]*)" message="([^"]*)">\n([\s\S]*?)\n<\/quote>(?:\n+|$)/
const CLOSING_TAG = '</quote>'
const ESCAPED_CLOSING_TAG = '<\\/quote>'

export function buildQuoteBlock(quote: MessageQuote): string {
    const passage = quote.text.trim().replaceAll(CLOSING_TAG, ESCAPED_CLOSING_TAG)
    return `<quote from="${escapeMarkerAttribute(quote.from)}" message="${escapeMarkerAttribute(quote.messageId)}">\n${passage}\n${CLOSING_TAG}`
}

export function prependQuote(text: string, quote: MessageQuote | null | undefined): string {
    if (!quote) return text
    const body = text.trim()
    return body ? `${buildQuoteBlock(quote)}\n\n${body}` : buildQuoteBlock(quote)
}

export function parseQuote(text: string): { quote: MessageQuote; text: string } | null {
    const match = BLOCK.exec(text)
    if (!match) return null
    return {
        quote: { from: unescapeMarkerAttribute(match[1]), messageId: unescapeMarkerAttribute(match[2]), text: match[3].replaceAll(ESCAPED_CLOSING_TAG, CLOSING_TAG) },
        text: text.slice(match[0].length),
    }
}

/** The words of the person without the passage they quoted, for anything showing a preview. */
export function stripQuote(text: string): string {
    return parseQuote(text)?.text ?? text
}

// A reply as a build of the app from before quotes reads it: the passage as a markdown quote on one
// line, its author named unless it is the person's own, then their words.
export function quoteAsMarkdown(text: string): string {
    const parsed = parseQuote(text)
    if (!parsed) return text
    const author = parsed.quote.from === QUOTE_FROM_USER ? '' : `**${parsed.quote.from}** · `
    const block = `> ${author}${quotePreview(parsed.quote.text)}`
    return parsed.text ? `${block}\n\n${parsed.text}` : block
}

/** The passage on one line: the lines of a quoted list read one after the other. */
export function quotePreview(text: string): string {
    return text
        .split(/\n+/)
        .map(line => line.trim())
        .filter(Boolean)
        .join(' · ')
}

// Each `[label](address)` as its label alone; an empty label is a link only with `emptyLabels`. Read
// from each bracket to the first one that closes it: the brackets between are never read again.
export function markdownLinksAsLabels(text: string, { emptyLabels = false }: { emptyLabels?: boolean } = {}): string {
    let read = ''
    let from = 0
    let open = text.indexOf('[')
    while (open !== -1) {
        const close = text.indexOf(']', open + 1)
        if (close === -1) break
        const isLink = text[close + 1] === '(' && (emptyLabels || close > open + 1)
        const end = isLink ? text.indexOf(')', close + 2) : -1
        if (isLink && end === -1) break
        if (end === -1) {
            open = text.indexOf('[', close + 1)
            continue
        }
        read += text.slice(from, open) + text.slice(open + 1, close)
        from = end + 1
        open = text.indexOf('[', from)
    }
    return read + text.slice(from)
}

// `![alt](src)` as its alt text. An image needs a `]` then a `(` then a `)`: once one is missing after a
// `![`, it is missing after every later one too, so the text is read once.
export function markdownImagesAsAlt(text: string): string {
    let read = ''
    let from = 0
    let open = text.indexOf('![')
    while (open !== -1) {
        const close = text.indexOf(']', open + 2)
        if (close === -1) break
        if (text[close + 1] !== '(') {
            open = text.indexOf('![', close + 1)
            continue
        }
        const end = text.indexOf(')', close + 2)
        if (end === -1) break
        read += text.slice(from, open) + text.slice(open + 2, close)
        from = end + 1
        open = text.indexOf('![', from)
    }
    return read + text.slice(from)
}

const EMPHASIS_MARKS = ['**', '__', '~~']
const isBlank = (char: string | undefined) => char === undefined || /\s/.test(char)
const isLineBreak = (char: string) => char === '\n' || char === '\r' || char === '\u2028' || char === '\u2029'

// `**bold**`, `__bold__` and `~~struck~~` as their words, on one line, the way a lazy match reads them:
// from a mark, the first same mark of the line that follows a non-blank, two characters on at least,
// else the mark right after a single character. Each mark's closings are listed once.
export function markdownEmphasisAsText(text: string): string {
    const closings = new Map(EMPHASIS_MARKS.map(mark => [mark, [] as number[]]))
    const lineBreaks: number[] = []
    for (let index = 0; index < text.length; index++) {
        if (isLineBreak(text[index]!)) lineBreaks.push(index)
        if (isBlank(text[index - 1])) continue
        for (const mark of EMPHASIS_MARKS) if (text.startsWith(mark, index)) closings.get(mark)!.push(index)
    }
    let read = ''
    let from = 0
    for (let index = 0; index < text.length; index++) {
        const mark = EMPHASIS_MARKS.find(candidate => text.startsWith(candidate, index))
        if (!mark || isBlank(text[index + 2])) continue
        const lineEnd = firstAtOrAfter(lineBreaks, index + 2)
        const longClose = firstAtOrAfter(closings.get(mark)!, index + 4)
        const close = longClose !== -1 && (lineEnd === -1 || longClose <= lineEnd) ? longClose : text.startsWith(mark, index + 3) ? index + 3 : -1
        if (close === -1) continue
        read += text.slice(from, index) + text.slice(index + 2, close)
        from = close + 2
        index = from - 1
    }
    return read + text.slice(from)
}

// A bubble's markdown as the passage the app quotes when the whole bubble is swiped: the text a person
// reads on screen, one line per paragraph or list item, as the web reads it from the page.
export function plainQuoteOf(markdown: string): string {
    const lines = markdown.split('\n').map(line => {
        const unprefixed = line
            .replace(/^\s{0,3}#{1,6}\s+/, '')
            .replace(/^\s{0,3}>\s?/, '')
            .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '')
        return markdownEmphasisAsText(markdownLinksAsLabels(markdownImagesAsAlt(unprefixed)))
            .replace(/`([^`]*)`/g, '$1')
    })
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}
