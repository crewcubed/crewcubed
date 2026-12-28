// [CREW-CUBED] The one email a new customer gets (Jason, 2026-12-14): sent once, when their workspace is ready. The wording is
// Jason's: any change needs his yes. It never names the web app and carries no sign-in link: they sign in to an app
// with this address and a code. Sent through Resend, as HTML: plain text came out with broken lines.

const ANDROID = 'https://expo.dev/artifacts/eas/w_wcFwX8JF5Nw2risT2c0_1zhMDfVgnwFDHyhPuAVGw.apk'
export const WELCOME_SUBJECT = 'Chief is ready for you'

export type Mail = { to: string; subject: string; html: string }
// `key`: the same key within a day sends nothing twice.
export type SendMail = (mail: Mail, key: string) => Promise<void>

const escape = (text: string) => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)
const link = (url: string) => `<a href="${url}">${url}</a>`

// What the customer answered before paying. `credits`: what the plan gives each month, 0 for none.
export type Welcome = { greetingName: string; name: string; use?: 'business' | 'personal' | 'both' | undefined; home?: string | undefined; credits: number }

function firstChat({ name, use, home }: Welcome): string {
    if (use === 'business') return `Chief knows you run ${escape(name)}. Tell him what takes up most of your time, and he'll recommend a crew.`
    if (use === 'personal') return "Chief knows this one is for your personal life. Tell him what you'd like off your plate at home, and he'll recommend a crew."
    if (use === 'both') return `Chief knows about ${escape(name)}${home ? ` and ${escape(home)}` : ' and your home crew'}. He'll start with the business, then do the same for home, which has its own Dept.`
    return "Tell Chief what you'd like help with, at work or at home, and he'll recommend a crew."
}

export function welcomeEmail(to: string, welcome: Welcome): Mail {
    const own = 'a Claude, ChatGPT, SuperGrok or OpenCode subscription you already pay for'
    const paragraphs = [
        `Hi ${escape(welcome.greetingName)},`,
        'Your Crew Cubed workspace is ready. Chief, who leads your crew, is already there and has a few questions for you.',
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
        `<b>3. Answer Chief</b><br>${firstChat(welcome)} Nobody joins until you say yes and approve the card he sends you. Then he onboards the Crew Members.`,
        welcome.credits > 0
            ? `<b>Your AI credits</b><br>Your plan comes with ${welcome.credits.toLocaleString('en-US')} AI credits every month, so your crew can start right away. You can add more credits at any time, or connect ${own}. Connecting your own is free.`
            : `<b>Connect your AI</b><br>Your crew runs on ${own}, or an API key. In your workspace, open AI providers and add it. You pay that provider directly.`,
        'Questions? Reply to this email or write to support@crewcubed.com.',
        'The Crew Cubed Team',
    ]
    return { to, subject: WELCOME_SUBJECT, html: paragraphs.map(text => `<p>${text}</p>`).join('\n') }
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
