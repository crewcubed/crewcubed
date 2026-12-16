// [CREW-CUBED] Upgrades. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Upgrades window (docs/crew-cubed/upgrades.md): its page on `rerun-shell://app/`, its channels and
// what crosses them. The main process calls the Crew Cubed service; the page only draws.

import type { UpgradeChoice, UpgradesView } from '@rerun/contracts'

export const CREW_UPGRADES_PAGE = '/crew-upgrades.html'

export const CREW_UPGRADES_IPC = {
    view: 'crew-upgrades:view',
    change: 'crew-upgrades:change',
    billing: 'crew-upgrades:billing',
    buyCredits: 'crew-upgrades:buy-credits',
    locale: 'crew-upgrades:locale',
} as const

export const CREW_UPGRADES_EVENTS = { refresh: 'crew-upgrades:refresh' } as const

// `message` is the service's own sentence when it gave one.
export type UpgradesResult<T> = { ok: true; value: T } | { ok: false; message: string | null }

export type CrewUpgradesApi = {
    view: () => Promise<UpgradesResult<UpgradesView>>
    // A first purchase opens Stripe's checkout in the payment window; the view comes back as it stands.
    change: (choice: UpgradeChoice) => Promise<UpgradesResult<UpgradesView>>
    billing: () => Promise<UpgradesResult<null>>
    // A pack of AI credits: its checkout opens in the payment window.
    buyCredits: (priceId: string) => Promise<UpgradesResult<null>>
    locale: () => Promise<string>
    // The window came back to the front or the payment window closed: what was paid shows.
    onRefresh: (callback: () => void) => () => void
}
