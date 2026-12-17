// [CREW-CUBED] "App up to date". Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Rerun's desktop settings show nothing when "Check for updates" finds no newer version: the line under
// "Updates" just goes back to the version. Jason, 2026-12-17: a green note beside the button once the check
// is done. The settings page is the hub's, so the note is drawn by the hosted page script: it watches the
// shell's update state (`window.rerunShell.update`), and when a check the person started ends with nothing
// to download ('checking' then 'idle'), it shows the note beside the button they pressed for a few seconds.
// Runs inside hostedPageScript's function; watchUpdateChecks() is called on every update.

export const UP_TO_DATE_TEXT = 'App up to date'
export const UP_TO_DATE_SECONDS = 6
export const UP_TO_DATE_ATTRIBUTE = 'data-crew-cubed-up-to-date'

export function updateCheckScript(): string {
    return `
    const UP_TO_DATE_TEXT = ${JSON.stringify(UP_TO_DATE_TEXT)}
    let updateWatch = null

    function showUpToDate(button) {
        document.querySelectorAll('[${UP_TO_DATE_ATTRIBUTE}]').forEach((note) => note.remove())
        if (!button?.isConnected) return
        const note = document.createElement('span')
        note.setAttribute('${UP_TO_DATE_ATTRIBUTE}', '1')
        note.setAttribute('role', 'status')
        note.textContent = '✓ ' + UP_TO_DATE_TEXT
        note.style.cssText = 'display:inline-flex;align-items:center;margin-right:8px;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600;color:#15803d;background:rgba(34,197,94,0.14);border:1px solid rgba(34,197,94,0.35);white-space:nowrap;transition:opacity .3s'
        button.before(note)
        setTimeout(() => {
            note.style.opacity = '0'
            setTimeout(() => note.remove(), 400)
        }, ${UP_TO_DATE_SECONDS * 1000})
    }

    function watchUpdateChecks() {
        const updates = window.rerunShell?.update
        if (updateWatch || !updates?.onState) return
        updateWatch = { status: 'idle', button: null, lastClick: null }
        document.addEventListener('click', (event) => {
            const button = event.target?.closest?.('button')
            if (button) updateWatch.lastClick = { button, at: Date.now() }
        }, true)
        updates.onState((state) => {
            const before = updateWatch.status
            updateWatch.status = state?.status
            if (state?.status === 'checking' && before !== 'checking') {
                const click = updateWatch.lastClick
                updateWatch.button = click && Date.now() - click.at < 2000 ? click.button : null
                updateWatch.lastClick = null
            }
            if (before === 'checking' && state?.status === 'idle' && updateWatch.button) showUpToDate(updateWatch.button)
        })
    }
`
}
