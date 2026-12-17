// [CREW-CUBED] What's new. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The hub's "What's new" dialog shows Rerun's own announcements: their text names Rerun ("no Rerun credit")
// and "See all updates" opens Rerun's changelog. Jason, 2026-12-17: Rerun is seen nowhere. The dialog is
// the one that links to a /changelog page: its texts say Crew Cubed and that link is hidden. Runs inside
// hostedPageScript's function; drawWhatsNew() is called on every update.
export function whatsNewScript(): string {
    return `
    function drawWhatsNew() {
        for (const link of document.querySelectorAll('[role="dialog"] a[href$="/changelog"]')) {
            if (link.style.display !== 'none') link.style.display = 'none'
            const dialog = link.closest('[role="dialog"]')
            const walker = document.createTreeWalker(dialog, NodeFilter.SHOW_TEXT)
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                if (node.nodeValue.includes('Rerun')) node.nodeValue = node.nodeValue.replaceAll('Rerun', 'Crew Cubed')
            }
        }
    }
`
}
