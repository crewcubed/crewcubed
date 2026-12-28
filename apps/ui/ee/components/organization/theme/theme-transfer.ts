import { EMPTY_THEME, THEME_FONT_ROLES, THEME_VARIABLES, themeFontSchema, type OrganizationTheme, type ThemeSide } from '@rerun/contracts'

const KNOWN = new Set(THEME_VARIABLES.map(({ name }) => name))
const OPENING_BRACE = /\s*\{/y
const SPACE = /\s/
const NAME_CHAR = /[\w-]/

// The body of the first `selector {…}`, which ends at the first `}` after its `{`.
function blockOf(css: string, selector: string): string | undefined {
    for (let at = css.indexOf(selector); at !== -1; at = css.indexOf(selector, at + 1)) {
        OPENING_BRACE.lastIndex = at + selector.length
        if (!OPENING_BRACE.test(css)) continue
        const close = css.indexOf('}', OPENING_BRACE.lastIndex)
        return close === -1 ? undefined : css.slice(OPENING_BRACE.lastIndex, close)
    }
}

// The `--name: value` of one declaration: the first `:` whose name holds a `--` with something after
// it, the name read from that first `--`. Read back from each `:`, so every character is read once.
function declarationOf(declaration: string): [string, string] | undefined {
    for (let colon = declaration.indexOf(':'); colon !== -1; colon = declaration.indexOf(':', colon + 1)) {
        let end = colon
        while (end > 0 && SPACE.test(declaration[end - 1])) end--
        let start = end
        while (start > 0 && NAME_CHAR.test(declaration[start - 1])) start--
        const dashes = declaration.slice(start, end).indexOf('--')
        if (dashes !== -1 && start + dashes + 2 < end && colon + 1 < declaration.length) return [declaration.slice(start + dashes + 2, end), declaration.slice(colon + 1)]
    }
}

function sideOf(block: string | undefined): ThemeSide {
    const side: ThemeSide = {}
    for (const declaration of block?.split(';').slice(0, -1) ?? []) {
        const [name, value] = declarationOf(declaration) ?? []
        if (name && value && KNOWN.has(name)) side[name] = value.trim()
    }
    return side
}

// The `:root` and `.dark` blocks of a shadcn theme as ui.shadcn.com or tweakcn give them; a variable the
// app does not know is left out.
export function readShadcnTheme(css: string): Pick<OrganizationTheme, 'light' | 'dark'> | null {
    const light = blockOf(css, ':root')
    const dark = blockOf(css, '.dark')
    if (!light && !dark) return null
    return { light: sideOf(light), dark: sideOf(dark) }
}

const knownOnly = (side: unknown): ThemeSide => Object.fromEntries(Object.entries(side ?? {}).filter(([name, value]) => KNOWN.has(name) && typeof value === 'string'))

// A font that does not read is left out, as an unknown variable is.
function readableFonts(fonts: unknown): OrganizationTheme['fonts'] {
    const sent = (fonts ?? {}) as Record<string, unknown>
    return Object.fromEntries(THEME_FONT_ROLES.flatMap(role => {
        const font = themeFontSchema.safeParse(sent[role])
        return font.success ? [[role, font.data]] : []
    }))
}

export function readThemeJson(text: string): OrganizationTheme | null {
    try {
        const parsed = JSON.parse(text) as Partial<OrganizationTheme> | null
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
        return { ...EMPTY_THEME, light: knownOnly(parsed.light), dark: knownOnly(parsed.dark), fonts: readableFonts(parsed.fonts), css: typeof parsed.css === 'string' ? parsed.css : '' }
    } catch {
        return null
    }
}

export function downloadTheme(theme: OrganizationTheme, name: string) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(theme, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${name}-theme.json`
    link.click()
    URL.revokeObjectURL(url)
}
