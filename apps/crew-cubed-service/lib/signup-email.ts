// [CREW-CUBED] The one email a new customer gets (Jason, 2026-12-14): sent once, when their workspace is ready. The wording is
// Jason's: any change needs his yes. It never names the web app and carries no sign-in link: they sign in to an app
// with this address and a code. Sent through Resend, as HTML: plain text came out with broken lines.

import { emailButton, emailLink, emailPage, type EmailCube, type EmailPart } from './email-look.js'

const ANDROID = 'https://expo.dev/artifacts/eas/AaCNQfvU_sM9XxqZAl9HlgDQe4B-hMjY4pxTQYBxWD4.apk'
export const WELCOME_SUBJECT = 'Chief is ready for you'
// A Personal workspace of its own is led by Butler (docs/crew-cubed/crew-home-plan.md).
export const BUTLER_SUBJECT = 'Butler is ready for you'
export const BOTH_SUBJECT = 'Chief and Butler are ready for you'

export type Mail = { to: string; subject: string; html: string }
// `key`: the same key within a day sends nothing twice.
export type SendMail = (mail: Mail, key: string) => Promise<void>

const escape = (text: string) => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)

// What the customer answered before paying. `credits`: what the plan gives each month, 0 for none.
// `ownWorkspaces`: Work and Personal are two workspaces, the Personal one led by Butler.
export type Welcome = { greetingName: string; name: string; use?: 'business' | 'personal' | 'both' | undefined; home?: string | undefined; credits: number; ownWorkspaces?: boolean | undefined }

function firstChat({ name, use, home }: Welcome): string {
    if (use === 'business') return `Chief knows you run ${escape(name)}. Tell him what takes up most of your time, and he'll recommend a crew.`
    if (use === 'personal') return "Chief knows this one is for your personal life. Tell him what you'd like off your plate at home, and he'll recommend a crew."
    if (use === 'both') return `Chief knows about ${escape(name)}${home ? ` and ${escape(home)}` : ' and your home crew'}. He'll start with the business, then do the same for home, which has its own Dept.`
    return "Tell Chief what you'd like help with, at work or at home, and he'll recommend a crew."
}

const OWN = 'a Claude, ChatGPT, SuperGrok or OpenCode subscription you already pay for'
const GET_THE_APP: EmailPart = {
    heading: '1. Get the app',
    body: [
        `<div style="padding:8px 0 4px">${[
            emailButton('https://crewcubed.com/download/mac', 'Mac'),
            emailButton('https://crewcubed.com/download/mac-intel', 'Mac with an Intel chip'),
            emailButton('https://crewcubed.com/download/windows', 'Windows'),
            emailButton('https://crewcubed.com/download/linux', 'Linux'),
        ].join('')}</div>`,
        `<b>iPhone:</b> install TestFlight from the App Store, then ${emailLink('https://testflight.apple.com/join/mwChc751', 'open this link')}.<br>`,
        `<b>Android:</b> ${emailLink(ANDROID, 'download the app')} and open it on your phone (it may ask you to allow the install).`,
    ].join(''),
}
const SIGN_IN = "Open the app and sign in with this email address. We'll email you a code."
const ENDING = [`Questions? Reply to this email or write to ${emailLink('mailto:support@crewcubed.com', 'support@crewcubed.com')}.`, 'The Crew Cubed Team']

const TITLES: Record<EmailCube, string> = { chief: WELCOME_SUBJECT, butler: BUTLER_SUBJECT, both: BOTH_SUBJECT }
const mailOf = (to: string, cube: EmailCube, greetingName: string, parts: EmailPart[]): Mail => ({ to, subject: TITLES[cube], html: emailPage(TITLES[cube], cube, [`Hi ${escape(greetingName)},`, ...parts, ...ENDING]) })

function aiCredits(credits: number, twoWorkspaces: boolean): EmailPart {
    if (credits <= 0) return { heading: 'Connect your AI', body: `Your crew runs on ${OWN}, or an API key. In your workspace, open AI providers and add it. You pay that provider directly.` }
    const monthly = `${credits.toLocaleString('en-US')} AI credits every month`
    return { heading: 'Your AI credits', body: `${twoWorkspaces ? `Each workspace comes with ${monthly}, so both crews` : `Your plan comes with ${monthly}, so your crew`} can start right away. You can add more credits at any time, or connect ${OWN}. Connecting your own is free.` }
}

// Work and Personal as workspaces of their own: the wording Jason approved on 2026-12-28 (docs/crew-cubed/designs/personal-welcome-drafts.md).
function personalEmail(to: string, { greetingName, name, home, credits }: Welcome): Mail {
    return mailOf(to, 'butler', greetingName, [
        `${escape(home || name)} is ready. Butler runs it, and he has a few questions for you.`,
        GET_THE_APP,
        { heading: '2. Sign in', body: SIGN_IN },
        { heading: '3. Say hi to Butler', body: "You'll find him in Home Base. Tell him what you'd like off your plate at home, such as meals, bills or the family calendar, and he'll recommend a Home Crew. Nobody joins until you say yes and approve the card he sends you." },
        aiCredits(credits, false),
        { heading: 'Bring your family', body: 'You can invite the people you live with from the app. Each of them signs in with their own email address.' },
    ])
}

function bothEmail(to: string, { greetingName, name, home, credits }: Welcome): Mail {
    return mailOf(to, 'both', greetingName, [
        `Both of your workspaces are ready. ${escape(name)} is for work, and Chief runs it. ${home ? escape(home) : 'The other one'} is for home, and Butler runs that one.`,
        GET_THE_APP,
        { heading: '2. Sign in', body: `${SIGN_IN} One sign-in opens both workspaces, and you switch between them from the workspace menu.` },
        { heading: '3. Say hi to Chief and Butler', body: "Tell Chief what takes up most of your time at work, and tell Butler what you'd like off your plate at home. Each of them will recommend a crew. Nobody joins until you say yes and approve the card." },
        { heading: 'Kept apart', body: "Your work crew can't see your home workspace, and your home crew can't see your work. People you invite to one don't get into the other." },
        aiCredits(credits, true),
    ])
}

// Turned on later, from the app (lib/other-workspace.ts).
export function turnedOnEmail(to: string, { greetingName, name, kind, credits }: { greetingName: string; name: string; kind: 'work' | 'personal'; credits: number }): Mail {
    const personal = kind === 'personal'
    const own = credits > 0 ? `, and it has its own ${credits.toLocaleString('en-US')} AI credits every month` : ''
    return mailOf(to, personal ? 'butler' : 'chief', greetingName, [
        `You turned on your ${personal ? 'Personal' : 'Work'} workspace, and ${escape(name)} is ready. Open the app, pick it from the workspace menu, and say hi to ${personal ? 'Butler in Home Base' : 'Chief in Crew HQ'}.`,
        `It's part of the plan you already pay for${own}.`,
    ])
}

export function welcomeEmail(to: string, welcome: Welcome): Mail {
    if (welcome.ownWorkspaces && welcome.use === 'personal') return personalEmail(to, welcome)
    if (welcome.ownWorkspaces && welcome.use === 'both') return bothEmail(to, welcome)
    return mailOf(to, 'chief', welcome.greetingName, [
        'Your Crew Cubed workspace is ready. Chief, who leads your crew, is already there and has a few questions for you.',
        GET_THE_APP,
        { heading: '2. Sign in', body: SIGN_IN },
        { heading: '3. Answer Chief', body: `${firstChat(welcome)} Nobody joins until you say yes and approve the card he sends you. Then he onboards the Crew Members.` },
        aiCredits(welcome.credits, false),
    ])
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
