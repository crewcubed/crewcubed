// [CREW-CUBED] Crew Collab. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Where a page of Collab may go: its own pages stay, a file is saved, the rest leaves the app.
import { COLLAB_FILES_PATH, collabLink } from '@rerun/contracts'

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

// What every page of Collab runs first. The first one of an opening starts from nothing: on Android what the page kept
// would still be there, for whoever signs in next. A link out is handed to the app before the page follows it, since
// Android lets a page go when the app is too busy to answer in time. A link that saves a file goes like any other
// link: the app saves what it leads to.
export const PAGE_SCRIPT = `(function () {
    try {
        if (!sessionStorage.getItem('crew-collab-open')) {
            localStorage.clear()
            sessionStorage.setItem('crew-collab-open', '1')
            if (window.caches) caches.keys().then(function (names) { names.forEach(function (name) { caches.delete(name) }) })
            if (indexedDB.databases) indexedDB.databases().then(function (all) { all.forEach(function (one) { indexedDB.deleteDatabase(one.name) }) })
            if (navigator.serviceWorker) navigator.serviceWorker.getRegistrations().then(function (all) { all.forEach(function (one) { one.unregister() }) })
        }
    } catch (error) {}
    document.addEventListener('click', function (event) {
        var link = event.target && event.target.closest && event.target.closest('a[href]')
        if (!link) return
        if (link.origin === location.origin) {
            if (link.pathname.indexOf('${COLLAB_FILES_PATH}') === 0) link.removeAttribute('download')
        } else if (/^(https?|mailto):$/.test(link.protocol)) {
            event.preventDefault()
            window.ReactNativeWebView.postMessage(link.href)
        }
    }, true)
})(); true`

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
