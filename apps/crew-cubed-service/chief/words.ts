// The words Chief may never say to a customer, and the ones his soul must use. The test reads every text
// we ship to Chief through `forbiddenIn`; `docs/crew-cubed/chief-powers.md` section 1 is the source.

export const ALLOW_MARKER = '<!-- words:allow -->'

export const FORBIDDEN: readonly { word: string; pattern: RegExp }[] = [
    { word: 'Rerun', pattern: /\brerun(?:'s)?\b/ },
    { word: 'Chief of Staff', pattern: /\bchiefs? of staff\b/ },
    { word: 'coworker', pattern: /\bco-?workers?(?:'s)?\b/ },
    { word: 'agent', pattern: /\bagents?(?:'s)?\b/ },
    { word: 'Box', pattern: /\bbox(?:es)?\b/ },
    { word: 'space', pattern: /\bspaces?\b/ },
    { word: 'app.crewcubed.com', pattern: /\bapp\.crewcubed\.com\b/ },
    { word: 'web app', pattern: /\bweb app\b/ },
    { word: 'in the browser', pattern: /\bin the browser\b/ },
]

export const REQUIRED: readonly string[] = [
    'Crew Member',
    'Dept.',
    'Crew HQ',
    'Core Crew',
    'Chosen Crew',
    'the Crew Cubed app on your phone',
    'the Crew Cubed desktop app',
]

// What a reader sees, ready to search: lines marked with the allow marker, HTML comments and code spans
// (tool names, quoted template names) left out; whitespace collapsed so a phrase broken over two lines is
// still one phrase; curly quotes folded; lowercase.
export function readable(text: string): string {
    return text
        .split('\n')
        .filter(line => !line.includes(ALLOW_MARKER))
        .join('\n')
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/`[^`\n]*`/g, ' ')
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/\s+/g, ' ')
        .toLowerCase()
}

// The forbidden words a text uses, each once.
export function forbiddenIn(text: string): string[] {
    const plain = readable(text)
    return FORBIDDEN.filter(({ pattern }) => pattern.test(plain)).map(({ word }) => word)
}
