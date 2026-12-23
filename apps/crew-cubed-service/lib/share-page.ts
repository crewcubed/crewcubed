// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The page a share link opens, `crewcubed.com/s/<code>` (docs/crew-cubed/designs/own-add-a-copy.md): the Crew
// Member's picture, name and apps, then the way into the app, where the copy is added to a Dept. The page adds
// nothing itself. Its link-preview tags make Messages and WhatsApp show the picture and name.
import type { ShareCard } from '@rerun/contracts'

import { ServiceError } from './errors.js'

export const PHONE_APP_SHARE = (code: string) => `crewcubed://share/${code}`
export const DESKTOP_APP_SHARE = (code: string) => `crew-cubed://open/share/${code}`
const SITE = 'https://crewcubed.com'

const escape = (text: string) => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

const STYLE =
    'body{font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;margin:0;background:#f6f5fb;color:#1c1b22}main{max-width:440px;margin:0 auto;padding:40px 20px}' +
    '.face{display:block;width:120px;height:120px;margin:0 auto 16px;border-radius:28px;object-fit:cover;background:#ebe9f5}h1{font-size:24px;margin:0 0 6px;text-align:center}' +
    '.lead{margin:0 0 20px;color:#4a4858;text-align:center}.card{background:#fff;border:1px solid #e4e2ee;border-radius:14px;padding:16px;margin:0 0 16px}.card h2{font-size:14px;margin:0 0 8px;color:#6b6880;font-weight:600}' +
    '.card p{margin:0 0 6px;color:#4a4858}.apps{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px;padding:0;list-style:none}.apps li{display:flex;align-items:center;gap:6px;background:#f2f1f8;border-radius:999px;padding:4px 10px 4px 6px;font-size:14px}' +
    '.apps img{width:20px;height:20px;border-radius:5px}a.go{display:block;text-align:center;background:#5b3fd6;color:#fff;text-decoration:none;font-weight:600;border-radius:12px;padding:14px;margin:0 0 10px}' +
    'a.other{display:block;text-align:center;color:#5b3fd6;text-decoration:none;font-weight:600;padding:10px}.note{font-size:13px;color:#6b6880;text-align:center;margin:8px 0 0}' +
    '@media (prefers-color-scheme:dark){body{background:#141319;color:#eeedf3}.lead,.card p{color:#b3b0c2}.card{background:#1e1d26;border-color:#2e2c3a}.apps li{background:#2a2934}.face{background:#2a2934}}'

export function page(title: string, head: string, body: string, status = 200): Response {
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escape(title)} · Crew Cubed</title>${head}<style>${STYLE}</style></head><body><main>${body}</main></body></html>`
    return new Response(html, {
        status,
        headers: {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'no-store',
            'x-frame-options': 'DENY',
            'referrer-policy': 'no-referrer',
            'content-security-policy': "default-src 'none'; img-src https: http:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
        },
    })
}

const gonePage = () =>
    page('Link no longer works', '', `<h1>This link no longer works</h1><p class="lead">Ask whoever sent it for a new one.</p><a class="other" href="${SITE}">What is Crew Cubed?</a>`, 404)

export async function sharePage(code: string, userAgent: string, readCard: () => Promise<ShareCard>): Promise<Response> {
    let card: ShareCard
    try {
        card = await readCard()
    } catch (err) {
        if (err instanceof ServiceError && err.code === 'shareGone') return gonePage()
        if (err instanceof ServiceError && err.code === 'tooManyRequests') return page('Too many tries', '', '<h1>Too many tries</h1><p class="lead">Wait a minute and open the link again.</p>', 429)
        return page('Try again', '', '<h1>Crew Cubed could not open this link</h1><p class="lead">Try again in a moment.</p>', 503)
    }
    const name = escape(card.name)
    const phone = /iPhone|iPad|Android/.test(userAgent)
    const comes = [card.skills.length > 0 && plural(card.skills.length, 'skill', 'skills'), card.schedules > 0 && plural(card.schedules, 'schedule', 'schedules')].filter(Boolean).join(', ')
    const extras = [card.carries.memories && 'memories', card.carries.database && 'its own data', card.carries.files && 'its files'].filter(Boolean).join(', ')
    const yours = [card.keys > 0 && plural(card.keys, 'key', 'keys'), card.signIns > 0 && plural(card.signIns, 'app sign-in', 'app sign-ins')].filter(Boolean).join(' and ')
    const apps = card.apps.map(app => `<li>${app.icon ? `<img src="${escape(app.icon)}" alt="">` : ''}${escape(app.name)}</li>`).join('')
    const head =
        `<meta property="og:title" content="${name} on Crew Cubed"><meta property="og:description" content="${escape(card.description || 'A Crew Member shared with you.')}">` +
        (card.picture ? `<meta property="og:image" content="${escape(card.picture)}">` : '')
    const open = phone
        ? `<a class="go" href="${escape(PHONE_APP_SHARE(code))}">Open in Crew Cubed</a><a class="other" href="${SITE}">Get Crew Cubed</a>`
        : `<a class="go" href="${escape(DESKTOP_APP_SHARE(code))}">Open in the desktop app</a><a class="other" href="${SITE}">Get Crew Cubed</a>`
    const body =
        (card.picture ? `<img class="face" src="${escape(card.picture)}" alt="">` : '') +
        `<h1>${name}</h1><p class="lead">${escape(card.description || 'A Crew Member shared with you.')}</p>` +
        `<div class="card"><h2>Comes with</h2><p>${escape(comes || 'Its instructions')}${extras ? `, and ${escape(extras)}` : ''}</p></div>` +
        (apps ? `<div class="card"><h2>Apps</h2><ul class="apps">${apps}</ul><p>You connect these with your own accounts${yours ? `: ${escape(yours)}` : ''}.</p></div>` : '') +
        open +
        `<p class="note">In the app, pick the Dept. it joins. Keys and app sign-ins are never shared.</p>`
    return page(`${card.name}`, head, body)
}
