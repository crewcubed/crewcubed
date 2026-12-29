// The store resolves the path again under its own root, but a name that carries a separator would
// silently land in another directory, so it is refused here rather than reinterpreted.

// A path that reaches storage inside a URL goes through the WHATWG parser of `fetch`, which reads
// `%2e%2e` and `\` as a parent segment and a separator, drops tabs and newlines, and trims the end of
// the URL. Each escape is decoded on its own, so one malformed `%zz` does not switch the decoding
// off for the rest, and again until the value settles, which also covers a double encoding.
function decodeEscapes(value: string): string {
    let current = value
    for (;;) {
        const next = current.replace(/%[0-9a-f]{2}/gi, escape => String.fromCharCode(parseInt(escape.slice(1), 16)))
        if (next === current) return current
        current = next
    }
}

const CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/
const DOT_SEGMENT = /^\s*\.{1,2}\s*$/
const PARENT_SEGMENT = /^\s*\.\.\s*$/

function unsafeName(value: string): boolean {
    return !value || value.includes('/') || value.includes('\\') || DOT_SEGMENT.test(value) || CONTROL_CHARACTER.test(value) || new TextEncoder().encode(value).length > 255
}

export function invalidName(name: string): boolean {
    return unsafeName(name) || unsafeName(decodeEscapes(name))
}

export function invalidDir(dir: string): boolean {
    return [dir, decodeEscapes(dir)].some(value => value.startsWith('/') || CONTROL_CHARACTER.test(value) || value.split(/[/\\]/).some(segment => PARENT_SEGMENT.test(segment)))
}
