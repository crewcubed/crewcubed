// [CREW-CUBED] The one email a new customer gets (Jason, 2026-12-14): sent once, when their workspace is ready. The wording is
// Jason's: any change needs his yes. It never names the web app and carries no sign-in link: they sign in to an app
// with this address and a code. Sent through Resend, as HTML: plain text came out with broken lines.

const ANDROID = 'https://expo.dev/artifacts/eas/w_wcFwX8JF5Nw2risT2c0_1zhMDfVgnwFDHyhPuAVGw.apk'
export const WELCOME_SUBJECT = 'Your Crew Cubed crew is ready'

export type Mail = { to: string; subject: string; html: string }
// `key`: the same key within a day sends nothing twice.
export type SendMail = (mail: Mail, key: string) => Promise<void>

const escape = (text: string) => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)
const link = (url: string) => `<a href="${url}">${url}</a>`

export function welcomeEmail(to: string, greetingName: string): Mail {
    const paragraphs = [
        `Hi ${escape(greetingName)},`,
        'Your Crew Cubed workspace is set up and your crew is waiting for you.',
        [
            '<b>1. Get the Crew Cubed app</b>',
            `Mac: ${link('https://crewcubed.com/download/mac')}`,
            `Windows: ${link('https://crewcubed.com/download/windows')}`,
            `Linux: ${link('https://crewcubed.com/download/linux')}`,
            `iPhone: install TestFlight from the App Store, then open ${link('https://testflight.apple.com/join/mwChc751')}`,
            `Android: download and open ${link(ANDROID)} on your phone (it may ask you to allow the install)`,
        ].join('<br>'),
        '<b>2. Sign in</b><br>Open the app and sign in with this email address. We email you a code. Your workspace and crew are already there.',
        '<b>3. Connect your AI</b><br>Your crew runs on the AI you already pay for. In your workspace, open AI providers and add your Claude, ChatGPT, SuperGrok or OpenCode subscription, or an API key. You pay that provider directly.',
        'Chief is in Crew HQ. Tell Chief what your business does and which jobs you want off your plate, and it builds the workers.',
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
