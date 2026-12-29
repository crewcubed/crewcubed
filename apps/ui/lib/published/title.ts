import { decodeEntities, firstClosedTag, textUntilClosing } from '@rerun/contracts'

const MAX_TITLE_LENGTH = 120

export function htmlTitle(html: string): string | null {
    const opening = firstClosedTag(html, 'title')
    const raw = opening && textUntilClosing(html, opening, 'title')?.text
    if (!raw) return null
    const title = decodeEntities(raw).replace(/\s+/g, ' ').trim()
    return title ? title.slice(0, MAX_TITLE_LENGTH) : null
}
