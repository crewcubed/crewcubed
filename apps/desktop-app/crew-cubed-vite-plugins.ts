// [CREW-CUBED] Build plugins Crew Cubed adds to Rerun's electron.vite.config.ts. Added by Crew Cubed to its
// fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { buildSettings } from './build-config'

// Rerun's shell pages are titled "Rerun" until their script sets the app's name (mount.tsx). The built
// pages carry the app's own name from the start, so no window shows "Rerun" for a moment.
export function brandPageTitles(productName: string = buildSettings().identity.productName): Plugin {
    const title = productName.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    return { name: 'crew-cubed-page-titles', transformIndexHtml: html => html.replace(/<title>Rerun<\/title>/g, `<title>${title}</title>`) }
}

// The shell's own Quick Ask, notch island, coworker dock, view bar and Upgrades window
// (docs/crew-cubed/local-shell-pages.md, docs/crew-cubed/upgrades.md).
export function crewShellPages(dirname: string): Record<string, string> {
    return Object.fromEntries(['quick-ask', 'notch-island', 'coworker-dock', 'crew-bar', 'crew-upgrades', 'crew-shared-copy', 'crew-requests', 'crew-cube-maker'].map(page => [page, resolve(dirname, `src/renderer/${page}.html`)]))
}

// The address of Crew Collab. Unset, as in every build today, the app looks and behaves as if there were none.
export function crewCollabDefine(env: NodeJS.ProcessEnv = process.env): Record<string, string> {
    return { __CREW_COLLAB_URL__: JSON.stringify(env.CREW_CUBED_COLLAB_URL?.trim() ?? '') }
}
