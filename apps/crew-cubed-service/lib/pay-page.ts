// [CREW-CUBED] The Crew Cubed page a customer pays from (Jason, 2026-12-15: the phone links out to our own web
// page, no payment inside the app). The apps open `/v1/pay/<id>` in the browser: it says what is bought and
// leads to Stripe's checkout. The desktop's payment window asks with `?go=1` and is sent straight on to
// Stripe (Jason, 2026-12-16: no extra step there). `/v1/pay` alone explains where upgrades live, for the
// hub's payment link. `/v1/returned` is where Stripe sends the person back (Jason, 2026-12-16: not the
// home page): it says how it went and, on a phone, opens the app again.
import type { KvCommand } from './kv.js'

const LINK_KEPT_SECONDS = 30 * 60
const linkKey = (id: string) => `upgrades:v1:pay:${id}`

type PayLink = { url: string; summary: string }

export async function payLink(kv: KvCommand, origin: string, checkoutUrl: string, summary: string): Promise<string> {
    const id = crypto.randomUUID()
    await kv(['SET', linkKey(id), JSON.stringify({ url: checkoutUrl, summary } satisfies PayLink), 'EX', LINK_KEPT_SECONDS])
    return `${origin.replace(/\/+$/, '')}/v1/pay/${id}`
}

const escape = (text: string) => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)

function page(title: string, body: string): Response {
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escape(title)} · Crew Cubed</title><style>body{font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;margin:0;background:#f6f5fb;color:#1c1b22}main{max-width:440px;margin:0 auto;padding:48px 20px}h1{font-size:22px;margin:0 0 12px}p{margin:0 0 16px;color:#4a4858}.card{background:#fff;border:1px solid #e4e2ee;border-radius:14px;padding:16px;margin:0 0 20px;font-weight:600}a.pay{display:block;text-align:center;background:#5b3fd6;color:#fff;text-decoration:none;font-weight:600;border-radius:12px;padding:14px}@media (prefers-color-scheme:dark){body{background:#141319;color:#eeedf3}p{color:#b3b0c2}.card{background:#1e1d26;border-color:#2e2c3a}}</style></head><body><main>${body}</main></body></html>`
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer' } })
}

export async function payPage(kv: KvCommand, id: string | null, go = false): Promise<Response> {
    if (id === null) {
        return page('Upgrades', '<h1>Upgrades</h1><p>A bigger machine and more AI credits are bought in the Crew Cubed app: on the phone, Upgrades on Home next to Templates or in Settings; on the desktop, Upgrades in the sidebar under Templates.</p><p>Only an admin of the workspace can buy them.</p>')
    }
    const raw = /^[0-9a-f-]{36}$/.test(id) ? await kv(['GET', linkKey(id)]) : null
    if (typeof raw !== 'string') return page('Link expired', '<h1>This payment link has expired</h1><p>Open Upgrades in the Crew Cubed app and choose again.</p>')
    const link = JSON.parse(raw) as PayLink
    if (!/^https:\/\/checkout\.stripe\.com\//.test(link.url)) return page('Link expired', '<h1>This payment link has expired</h1><p>Open Upgrades in the Crew Cubed app and choose again.</p>')
    if (go) return new Response(null, { status: 303, headers: { location: link.url, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } })
    return page('Pay', `<h1>Pay for your upgrade</h1><div class="card">${escape(link.summary)}</div><p>You pay on Stripe's secure page for Crew Cubed (Praesepe AI LLC). Your workspace gets it as soon as the payment goes through.</p><a class="pay" href="${escape(link.url)}">Continue to payment</a>`)
}

const APP_UPGRADES = 'crewcubed://settings/upgrades'

export function returnedPage(query: URLSearchParams, userAgent: string): Response {
    const outcome = query.get('upgrades') ?? query.get('credits')
    const credits = query.has('credits')
    const back = /iPhone|iPad|Android/.test(userAgent) ? `<a class="pay" href="${APP_UPGRADES}">Back to Crew Cubed</a>` : ''
    if (outcome === 'paid') {
        const what = credits ? 'Your AI credits are added' : 'Your workspace gets its upgrade'
        return page('Payment done', `<h1>Payment done</h1><p>${what} in a moment. Stripe emails your receipt.</p><p>Go back to the Crew Cubed app: Upgrades shows it there.</p>${back}`)
    }
    if (outcome === 'cancelled') return page('No payment made', `<h1>No payment made</h1><p>You left the payment page, so nothing was charged.</p><p>Go back to the Crew Cubed app to choose again.</p>${back}`)
    return page('Back to Crew Cubed', `<h1>All done here</h1><p>Go back to the Crew Cubed app: Upgrades shows your workspace as it is now.</p>${back}`)
}
