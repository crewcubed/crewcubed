// [CREW-CUBED] Upgrades. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The Upgrades window's words: the phone's (apps/mobile crew-cubed-messages.ts, `mobileUpgrades`), in
// English for every locale until the pack is translated.

export const UPGRADES_STRINGS = {
    menu: 'Upgrades',
    payTitle: 'Pay · Crew Cubed',
    title: 'Upgrades',
    intro: 'A bigger machine and more AI credits for your crew. A machine is charged now, then every month; credits once.',
    credits: 'AI credits',
    balance: 'AI credits left',
    balanceShort: '{count} AI credits left',
    balanceNote: 'Credits you buy never expire.',
    loading: 'Loading your upgrades…',
    creditPack: '{count} credits',
    creditPrice: '{price}, once. Never expires.',
    buy: 'Buy',
    creditsNone: 'No credit packs on sale right now.',
    creditsOwed: '{count} credits are on the way.',
    machine: 'Machine',
    proApps: 'Pro apps',
    proAppsLater: 'WhatsApp Pro and LinkedIn Pro are coming soon.',
    included: 'Included',
    perMonth: '{price} a month',
    notForSale: 'Not on sale yet',
    specs: '{vcpus} vCPU · {memory} GB memory · {disk} GB disk',
    small: 'For a few Crew Members',
    medium: 'For a busy crew',
    large: 'For a large crew',
    small_name: 'Small',
    medium_name: 'Medium',
    large_name: 'Large',
    runsOn: 'Runs on {size} now',
    whatsapp: 'WhatsApp Pro',
    linkedin: 'LinkedIn Pro',
    slack: 'Slack',
    telegram: 'Telegram',
    total: 'Total',
    renews: 'Renews {date}',
    endsAtPeriodEnd: 'Back to Small on {date}.',
    scheduled: 'Changes to {size} on {date}. No refund for the rest of this month.',
    pay: 'Pay and upgrade',
    save: 'Save changes',
    billing: 'Billing',
    statusSettingUp: 'Your payment went through. The new machine is being set up.',
    statusPastDue: "Your last payment didn't go through. Update your card under Billing.",
    onlyAdmin: 'Only an admin of your workspace can change upgrades.',
    notOpen: 'Upgrades are not open yet.',
    signedOut: 'Sign in to your workspace first.',
    loadFailed: "Couldn't load your upgrades.",
    retry: 'Try Again',
    changeFailed: "Couldn't change your upgrades",
    changed: 'Your upgrades are saved.',
    checkout: 'Finish paying on the Crew Cubed page in your browser. This window updates when you come back.',
} as const

export type UpgradesText = keyof typeof UPGRADES_STRINGS

export function upgradesText(key: UpgradesText, values: Record<string, string | number> = {}): string {
    return UPGRADES_STRINGS[key].replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole))
}
