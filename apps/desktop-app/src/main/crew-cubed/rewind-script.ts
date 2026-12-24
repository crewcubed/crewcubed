// [CREW-CUBED] Year in Review. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The hub's Rewind, the year told as a story. Jason, 2026-12-19: Crew Cubed has none. Jason, 2026-12-23: it stays,
// with our cubes (portrait-cubes-script.ts draws them) and our words, opened by its Watch button on the profile
// only. So its corner card and its menu entry stay hidden, and the story the hub opens by itself is hidden and
// closed through its own Escape key. The buttons that share it go: their page and picture are the hub's own, drawn
// for a browser without our cubes and words, at the app's address. A page already public can still be taken down.
// The profile's card of the year carries our website, not the app's address. Runs inside hostedPageScript's
// function; drawRewind() is called on every update.
export const SHARE_CARD_HOST = 'crewcubed.com'

// The story's words, English like the other texts of Crew Cubed's own.
export const REWIND_WORDS: [string, string][] = [
    ['^Coworker of the year$', 'Crew Member of the Year'],
    ['^Crew Member of the year$', 'Crew Member of the Year'],
    ['^1 coworker on the team$', '1 Crew Member on the Team'],
    ['^(\\d+) coworkers on the team$', '$1 Crew Members on the Team'],
    ['^Coworkers handing work to each other like an orchestra\\.$', 'Crew Members handing work to each other like an orchestra.'],
    ['^Rewind (\\d{4}) · until (.+)$', '$1 · Until $2'],
    ['^Rewind (\\d{4})$', '$1 in Review'],
    ['^Your (\\d{4}) Rewind$', 'Your $1 in Review'],
    ['^Share your Rewind$', 'Your Year in Review'],
]

export function rewindScript(): string {
    return `
    const REWIND_WORDS = ${JSON.stringify(REWIND_WORDS)}.map(([source, text]) => [new RegExp(source, 'i'), text])
    const ASKED_FOR_MS = 10000
    let rewindAskedAt = 0

    function rewordRewind(root) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.nodeValue.trim()
            const found = text && REWIND_WORDS.find(([pattern]) => pattern.test(text))
            const next = found && text.replace(found[0], found[1])
            if (next && next !== text) node.nodeValue = node.nodeValue.replace(text, () => next)
        }
    }

    // Watch is known by where it is clicked, a button of the account screen, never by the banner's look: the hub
    // restyled it once and Watch stopped opening anything. The story the hub opens by itself follows no such click.
    document.addEventListener('click', (event) => {
        const dialog = event.target?.closest?.('button')?.closest('[role="dialog"]')
        if (dialog && !dialog.querySelector('[aria-roledescription="story"]')) rewindAskedAt = Date.now()
    }, true)
    // The banner is what holds the year written large behind it.
    const rewindBanners = () => [...document.querySelectorAll('span[aria-hidden]')]
        .filter((span) => /^20\\d\\d$/.test(span.textContent.trim()) && !span.closest('[aria-roledescription="story"]'))
        .map((span) => span.parentElement)

    function drawRewind() {
        for (const story of document.querySelectorAll('[role="dialog"] [aria-roledescription="story"]')) {
            const dialog = story.closest('[role="dialog"]')
            if (!dialog.dataset.crewCubedRewind) {
                const asked = Date.now() - rewindAskedAt < ASKED_FOR_MS
                dialog.dataset.crewCubedRewind = asked ? 'open' : 'closed'
                if (!asked) {
                    dialog.style.visibility = 'hidden'
                    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
                }
                rewindAskedAt = 0
            }
            if (dialog.dataset.crewCubedRewind !== 'open') continue
            rewordRewind(dialog)
            // Download, Copy link and Share, in this order; Stop sharing sits in a row of its own.
            for (const first of dialog.querySelectorAll('button[data-rewind-control]:first-child')) {
                const row = [...first.parentElement.children].filter((child) => child.matches('button[data-rewind-control]'))
                if (row.length === 3) for (const button of row) button.style.display = 'none'
            }
        }
        for (const ink of document.querySelectorAll('button > span[style*="--rw-ink"]')) {
            const card = ink.closest('button').parentElement?.parentElement
            if (card && card.style.display !== 'none') card.style.display = 'none'
        }
        for (const item of document.querySelectorAll('[role="menuitem"]')) {
            if (/^(Rewind \\d{4}|\\d{4} in Review)$/.test(item.textContent.trim()) && item.style.display !== 'none') item.style.display = 'none'
        }
        for (const banner of rewindBanners()) rewordRewind(banner)
        for (const span of document.querySelectorAll('figure span')) {
            if (span.childElementCount === 0 && span.textContent === location.host) span.firstChild.nodeValue = '${SHARE_CARD_HOST}'
        }
    }
`
}
