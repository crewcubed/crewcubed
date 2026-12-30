// [CREW-CUBED] Crew Collab. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Where a page of Collab may go: its own pages stay, a file is saved, the rest leaves the app.
import { collabLink } from '@rerun/contracts'

// Collab hands a file over from its storage, which is another address: the first one asked for this soon after a
// file is that file.
const STORAGE_FOLLOWS_MS = 20_000

export type CollabMove = { stay: true } | { stay: false; open?: string; save?: string }

export function createCollabMoves(origin: string, now: () => number = Date.now): (url: string) => CollabMove {
    let fileAskedAt: number | null = null
    return url => {
        const link = url === 'about:blank' ? 'stay' : collabLink(url, origin)
        if (link === 'stay' || link === 'file') {
            fileAskedAt = link === 'file' ? now() : null
            return { stay: true }
        }
        const isFile = fileAskedAt !== null && now() - fileAskedAt < STORAGE_FOLLOWS_MS && url.startsWith('http')
        fileAskedAt = null
        if (isFile) return { stay: false, save: url }
        return link === 'outside' ? { stay: false, open: url } : { stay: false }
    }
}

// The name storage gives the file, from its address; the last part of the address otherwise.
export function savedName(url: string): string {
    const { pathname, searchParams } = new URL(url)
    const given = searchParams.get('response-content-disposition') ?? ''
    const encoded = /filename\*=UTF-8''([^;]+)/i.exec(given)?.[1]
    const name = decode(encoded ?? /filename="?([^";]+)"?/i.exec(given)?.[1] ?? pathname.slice(pathname.lastIndexOf('/') + 1))
    return name.replace(/[/\\:*?"<>|]/g, '_').replace(/^\.+/, '') || 'file'
}

function decode(text: string): string {
    try {
        return decodeURIComponent(text)
    } catch {
        return text
    }
}
