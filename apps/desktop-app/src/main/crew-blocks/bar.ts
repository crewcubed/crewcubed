// [CREW-CUBED] Two views. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The bar above the main page: a small view of our own in the title-bar band, holding the switch
// between Conversation view and Crew HQ view. It never navigates. Design: docs/crew-cubed/two-views.md.

import { WebContentsView, type BrowserWindow, type WebContents } from 'electron'
import { join } from 'node:path'
import { shellPlatform } from '../identity'
import { TITLE_BAR_HEIGHT } from '../main-window'
import { prepareSession } from '../session'
import { partitionFor } from '../server'
import { LOCAL_ORIGIN } from '../url-policy'
import { BAR_WIDTH, BAR_WIDTH_WITH_COLLAB } from '../../shared/crew-blocks/views'

const PRELOAD = join(import.meta.dirname, '../preload/crew-blocks.cjs')

export { BAR_WIDTH }
// In full screen the band is gone: the bar floats just under the screen's top edge.
const FLOATING_HEIGHT = 32
const FLOATING_TOP = 6
export const FLOATING_BOTTOM = FLOATING_TOP + FLOATING_HEIGHT + 6

export type BarBounds = { x: number; y: number; width: number; height: number }

// Centred in the band, clear of the traffic lights and the caption buttons at its ends.
export function barBounds(contentWidth: number, band: number, withCollab = false): BarBounds {
    const width = Math.min(withCollab ? BAR_WIDTH_WITH_COLLAB : BAR_WIDTH, Math.max(1, contentWidth))
    const x = Math.max(0, Math.round((contentWidth - width) / 2))
    return band > 0 ? { x, y: 0, width, height: band } : { x, y: FLOATING_TOP, width, height: FLOATING_HEIGHT }
}

export type Bar = {
    readonly contents: WebContents
    readonly main: BrowserWindow
    show: () => void
    hide: () => void
    // Above any view added since, Crew HQ included.
    raise: () => void
    // Room for a third choice.
    widen: (withCollab: boolean) => void
    destroy: () => void
}

export function createBar(main: BrowserWindow, origin: string): Bar {
    const partition = partitionFor(origin)
    prepareSession(partition, origin)
    const view = new WebContentsView({ webPreferences: { preload: PRELOAD, partition, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, transparent: true } })
    view.setBackgroundColor('#00000000')
    const contents = view.webContents
    contents.on('will-navigate', (event) => event.preventDefault())
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    void contents.loadURL(`${LOCAL_ORIGIN}/crew-bar.html`)

    let shown = false
    let destroyed = false
    let wide = false

    function place(): void {
        if (!shown || destroyed || main.isDestroyed()) return
        view.setBounds(barBounds(main.getContentSize()[0], main.isFullScreen() ? 0 : TITLE_BAR_HEIGHT[shellPlatform()], wide))
    }

    function widen(withCollab: boolean): void {
        if (wide === withCollab) return
        wide = withCollab
        place()
    }

    const layoutEvents = ['resize', 'enter-full-screen', 'leave-full-screen'] as const
    for (const name of layoutEvents) main.on(name as 'resize', place)

    function raise(): void {
        if (!shown || destroyed || main.isDestroyed()) return
        main.contentView.removeChildView(view)
        main.contentView.addChildView(view)
        place()
    }

    function show(): void {
        if (shown || destroyed || main.isDestroyed()) return
        main.contentView.addChildView(view)
        shown = true
        place()
    }

    function hide(): void {
        if (!shown || destroyed) return
        shown = false
        if (!main.isDestroyed()) main.contentView.removeChildView(view)
    }

    function destroy(): void {
        if (destroyed) return
        hide()
        destroyed = true
        if (!main.isDestroyed()) for (const name of layoutEvents) main.off(name as 'resize', place)
        if (!contents.isDestroyed()) contents.close()
    }

    return { contents, main, show, hide, raise, widen, destroy }
}
