const LINE_BREAK = /[\n\r\u2028\u2029]/

// `a — b` → `a, b`: each separator goes with the spaces on both sides of it, as `/\s*—\s*/g` takes them.
export function replaceSpacedSeparator(text: string, separator: string | RegExp, by: string): string {
    const parts = text.split(separator)
    if (parts.length === 1) return text
    const last = parts.length - 1
    return parts.map((part, index) => (index === 0 ? part.trimEnd() : index === last ? part.trimStart() : part.trim())).join(by)
}

// The JSON object a model wrote among its words: from the first `{` to the last `}`, as
// `/\{[\s\S]*\}/` spans it. Null when there is none or it does not parse.
export function jsonObjectInReply(text: string): unknown {
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start === -1 || end < start) return null
    try {
        return JSON.parse(text.slice(start, end + 1))
    } catch {
        return null
    }
}

// The text cut at the first `mark` of its last line, as `/[marks].*$/` cuts it: `.` stops at a line
// break, so a mark only counts once no break follows it. `mark` matches a single character.
export function cutLastLineAt(text: string, mark: RegExp): string {
    let lineStart = text.length
    while (lineStart > 0 && !LINE_BREAK.test(text[lineStart - 1])) lineStart--
    const cut = text.slice(lineStart).search(mark)
    return cut === -1 ? text : text.slice(0, lineStart + cut)
}
