// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The shared Crew Member window's words: the phone's (apps/mobile crew-cubed-messages.ts, `mobileSharedCopy`),
// in English for every locale until the pack is translated.

export const SHARED_COPY_STRINGS = {
    title: 'Add a Crew Member',
    loading: 'Opening the link…',
    fallbackDescription: 'A Crew Member shared with you.',
    comesWith: 'Comes with',
    instructionsOnly: 'Its instructions',
    skillsOne: '{n} skill',
    skillsMany: '{n} skills',
    schedulesOne: '{n} schedule',
    schedulesMany: '{n} schedules',
    memories: 'Its memories',
    database: 'Its own data',
    files: 'Its files',
    apps: 'Apps',
    appsHint: 'You connect these with your own accounts after adding it.',
    keysOne: '{n} key to add',
    keysMany: '{n} keys to add',
    signInsOne: '{n} app sign-in',
    signInsMany: '{n} app sign-ins',
    pickDept: 'Add to a Dept.',
    noDepts: "Couldn't load your Depts.",
    add: 'Add to {dept}',
    addHint: 'Keys and app sign-ins are never shared.',
    added: '{name} joined {dept}.',
    addedOff: '{name} joined {dept}. Switch it on when its apps are connected.',
    addFailed: "Couldn't add {name}",
    done: 'Done',
    loadFailed: "Couldn't open this link.",
    signedOut: 'Sign in to your workspace first, then open the link again.',
    retry: 'Try Again',
} as const

export type SharedCopyText = keyof typeof SHARED_COPY_STRINGS

export function sharedCopyText(key: SharedCopyText, values: Record<string, string | number> = {}): string {
    return SHARED_COPY_STRINGS[key].replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole))
}
