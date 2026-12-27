// [CREW-CUBED] What the customer answered on crewcubed.com/start/ before paying. The page puts it in the payment link's
// `client_reference_id`, which Stripe hands back on the Checkout: nothing is stored before somebody pays, and a sale never waits for
// this service. The page's half is site/start/start.js in the website's folder; docs/crew-cubed/designs/sign-up.md has the format.

export type StartAnswers = { use: 'business' | 'personal' | 'both'; business: string; line: string; home: string }

const USES = { b: 'business', p: 'personal', a: 'both' } as const

// `1`, a letter for the use, `-`, then base64url of the UTF-8 text "business\nline\nhome". At most 200 characters, Stripe's limit.
// Anyone can type anything in that address, so what does not read as an answer is no answer.
export function startAnswers(reference: string | null | undefined): StartAnswers | null {
    const [, letter, packed] = reference?.match(/^1([bpa])-([A-Za-z0-9_-]{1,197})$/) ?? []
    if (!letter || !packed) return null
    const use = USES[letter as keyof typeof USES]
    try {
        const parts = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(packed, 'base64url')).split('\n')
        if (parts.length !== 3) return null
        const [business, line, home] = parts.map(part => part.replace(/[\p{C}\s]+/gu, ' ').trim()) as [string, string, string]
        if (use !== 'personal' && !business) return null
        if (use !== 'business' && !home) return null
        return { use, business: use === 'personal' ? '' : business, line: use === 'personal' ? '' : line, home: use === 'business' ? '' : home }
    } catch {
        return null
    }
}
