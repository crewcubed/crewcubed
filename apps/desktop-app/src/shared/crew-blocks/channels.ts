// [CREW-CUBED] Blocks. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Blocks window's IPC channel names. Imported by the main process and by the Blocks preload
// only: a module both preloads imported would be split into a shared chunk, which a sandboxed
// preload can't load.

export const CREW_BLOCKS_IPC = {
    snapshot: 'crew-blocks:snapshot',
    openAgent: 'crew-blocks:open-agent',
    locale: 'crew-blocks:locale',
    takeMeThere: 'crew-blocks:take-me-there',
    view: 'crew-blocks:view',
    windowStatus: 'crew-blocks:window-status',
    setView: 'crew-blocks:set-view',
    dragDivider: 'crew-blocks:drag-divider',
} as const

export const CREW_BLOCKS_EVENTS = {
    snapshot: 'crew-blocks:event:snapshot',
    handoffs: 'crew-blocks:event:handoffs',
    windowStatus: 'crew-blocks:event:window-status',
    view: 'crew-blocks:event:view',
} as const
