// [CREW-CUBED] The one email a new customer gets (Jason, 2026-12-14): sent once, when their workspace is ready. The wording is
// Jason's: any change needs his yes. It never names the web app and carries no sign-in link: they sign in to an app
// with this address and a code. Sent through Resend, as HTML: plain text came out with broken lines.

const ANDROID = 'https://expo.dev/artifacts/eas/w_wcFwX8JF5Nw2risT2c0_1zhMDfVgnwFDHyhPuAVGw.apk'
export const WELCOME_SUBJECT = 'Chief is ready for you'
// A Personal workspace of its own is led by Butler (docs/crew-cubed/crew-home-plan.md).
export const BUTLER_SUBJECT = 'Butler is ready for you'

export type Mail = { to: string; subject: string; html: string }
// `key`: the same key within a day sends nothing twice.
export type SendMail = (mail: Mail, key: string) => Promise<void>

const escape = (text: string) => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)
const link = (url: string) => `<a href="${url}">${url}</a>`

// What the customer answered before paying. `credits`: what the plan gives each month, 0 for none.
// `ownWorkspaces`: Work and Personal are two workspaces, the Personal one led by Butler.
export type Welcome = { greetingName: string; name: string; use?: 'business' | 'personal' | 'both' | undefined; home?: string | undefined; credits: number; ownWorkspaces?: boolean | undefined }

function firstChat({ name, use, home }: Welcome): string {
    if (use === 'business') return `Chief knows you run ${escape(name)}. Tell him what takes up most of your time, and he'll recommend a crew.`
    if (use === 'personal') return "Chief knows this one is for your personal life. Tell him what you'd like off your plate at home, and he'll recommend a crew."
    if (use === 'both') return `Chief knows about ${escape(name)}${home ? ` and ${escape(home)}` : ' and your home crew'}. He'll start with the business, then do the same for home, which has its own Dept.`
    return "Tell Chief what you'd like help with, at work or at home, and he'll recommend a crew."
}

// Who greets them, and how many workspaces they have.
function opening({ use, name, home, ownWorkspaces }: Welcome): { lead: string; ready: string } {
    if (ownWorkspaces && use === 'personal') return { lead: 'Butler', ready: 'Your Crew Cubed workspace is ready. Butler, who leads your Home Crew, is already there and has a few questions for you.' }
    if (ownWorkspaces && use === 'both')
        return {
            lead: 'Chief and Butler',
            ready: `Your two Crew Cubed workspaces are ready: ${escape(name)} for work, led by Chief, and ${home ? escape(home) : 'one'} for home, led by Butler. You move between them from the workspace menu at the top of the app. Each of them has a few questions for you.`,
        }
    return { lead: 'Chief', ready: 'Your Crew Cubed workspace is ready. Chief, who leads your crew, is already there and has a few questions for you.' }
}

function ownFirstChat({ name, use }: Welcome): string {
    if (use === 'personal') return "Butler knows this workspace is for your home and personal life. Tell him what you'd like off your plate, and he'll recommend a crew."
    return `Chief knows you run ${escape(name)}, and Butler knows the other workspace is for home. Tell each of them what takes up most of your time, and he'll recommend a crew.`
}

export function welcomeEmail(to: string, welcome: Welcome): Mail {
    const own = 'a Claude, ChatGPT, SuperGrok or OpenCode subscription you already pay for'
    const split = welcome.ownWorkspaces === true && (welcome.use === 'personal' || welcome.use === 'both')
    const { lead, ready } = opening(welcome)
    const credits = welcome.credits.toLocaleString('en-US')
    const paragraphs = [
        `Hi ${escape(welcome.greetingName)},`,
        ready,
        [
            '<b>1. Get the app</b>',
            `Mac: ${link('https://crewcubed.com/download/mac')}`,
            `Mac with an Intel chip: ${link('https://crewcubed.com/download/mac-intel')}`,
            `Windows: ${link('https://crewcubed.com/download/windows')}`,
            `Linux: ${link('https://crewcubed.com/download/linux')}`,
            `iPhone: install TestFlight from the App Store, then open ${link('https://testflight.apple.com/join/mwChc751')}`,
            `Android: download and open ${link(ANDROID)} on your phone (it may ask you to allow the install)`,
        ].join('<br>'),
        "<b>2. Sign in</b><br>Open the app and sign in with this email address. We'll email you a code.",
        `<b>3. Answer ${lead}</b><br>${split ? ownFirstChat(welcome) : firstChat(welcome)} Nobody joins until you say yes and approve the card he sends you. Then he onboards the Crew Members.`,
        welcome.credits > 0
            ? `<b>Your AI credits</b><br>${split && welcome.use === 'both' ? `Each workspace comes with ${credits} AI credits every month` : `Your plan comes with ${credits} AI credits every month`}, so your crew can start right away. You can add more credits at any time, or connect ${own}. Connecting your own is free.`
            : `<b>Connect your AI</b><br>Your crew runs on ${own}, or an API key. In your workspace, open AI providers and add it. You pay that provider directly.`,
        'Questions? Reply to this email or write to support@crewcubed.com.',
        'The Crew Cubed Team',
    ]
    return { to, subject: split && welcome.use === 'personal' ? BUTLER_SUBJECT : WELCOME_SUBJECT, html: paragraphs.map(text => `<p>${text}</p>`).join('\n') }
}

export function resendMail(apiKey: string, from: string, send: typeof fetch = fetch): SendMail {
    return async (mail, key) => {
        const res = await send('https://api.resend.com/emails', {
            method: 'POST',
            headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json', 'idempotency-key': key },
            body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, html: mail.html }),
            signal: AbortSignal.timeout(20_000),
        }).catch(() => null)
        // Never the answer's text: it can repeat the address.
        if (!res?.ok) throw new Error(`The email service answered ${res?.status ?? 'nothing'}`)
    }
}
