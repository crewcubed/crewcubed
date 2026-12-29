import { escapeHtml } from '@/lib/escape-html'
import { firstClosedTag, firstTagWith } from '@rerun/contracts'

export type PreviewMeta = { title: string; description: string; image: string; url: string }

// A page the coworker wrote rarely says how it should unfurl. When it names no image of its own, it
// gets the Rerun card; a page that sets its own og:image keeps every tag it wrote.
export function injectPreviewMeta(html: string, meta: PreviewMeta): string {
    if (firstTagWith(html, 'meta', /property=["']og:image["']/i, { closed: false })) return html
    const tags = [
        ['og:type', 'website'],
        ['og:title', meta.title],
        ['og:description', meta.description],
        ['og:image', meta.image],
        ['og:url', meta.url],
    ]
        .map(([property, content]) => `<meta property="${property}" content="${escapeHtml(content)}">`)
        .concat(['<meta name="twitter:card" content="summary_large_image">', `<meta name="twitter:image" content="${escapeHtml(meta.image)}">`])
        .join('')

    const headEnd = html.toLowerCase().indexOf('</head>')
    if (headEnd !== -1) return html.slice(0, headEnd) + tags + html.slice(headEnd)
    const headStart = firstClosedTag(html, 'head')
    if (headStart) return html.slice(0, headStart.end) + tags + html.slice(headStart.end)
    return tags + html
}
