// [CREW-CUBED] Rewind. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The hub's Rewind is Rerun's year story: Rerun's pictures and words ("coworkers", a rank among Rerun
// workspaces). Jason, 2026-12-19: Crew Cubed has no Rewind. Its corner card and its menu entry are hidden,
// and the story the hub opens once by itself is hidden and closed through its own Escape key, so nothing
// invisible stays over the board. Runs inside hostedPageScript's function; drawRewind() is called on
// every update.
export function rewindScript(): string {
    return `
    function drawRewind() {
        for (const story of document.querySelectorAll('[role="dialog"] [aria-roledescription="story"]')) {
            const dialog = story.closest('[role="dialog"]')
            if (dialog.dataset.crewCubedRewind) continue
            dialog.dataset.crewCubedRewind = 'closed'
            dialog.style.visibility = 'hidden'
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        }
        for (const ink of document.querySelectorAll('button > span[style*="--rw-ink"]')) {
            const card = ink.closest('button').parentElement?.parentElement
            if (card && card.style.display !== 'none') card.style.display = 'none'
        }
        for (const item of document.querySelectorAll('[role="menuitem"]')) {
            if (/^Rewind \\d{4}$/.test(item.textContent.trim()) && item.style.display !== 'none') item.style.display = 'none'
        }
    }
`
}
