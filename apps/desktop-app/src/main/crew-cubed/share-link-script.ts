// [CREW-CUBED] Share links. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The part of the hosted page script that puts Rerun's Share dialog's link on our address. The dialog (Rerun's
// ShareAgentLink) shows the link it made in a `code` box with a copy button beside it: once it shows, the
// desktop asks the service for the same link on crewcubed.com/s/<code> (window.crewCubedPage.ourShareLink),
// writes it in the box and makes the button copy it. The sharer's three switches still decide what travels.
// Should the service not answer, Rerun's link stays: it still works. Runs inside hostedPageScript's function;
// drawOurShareLinks() is called on every update.

export const SHARE_LINK_ATTRIBUTE = 'data-crew-cubed-share'

export function shareLinkScript(): string {
    return `
    // Lucide's check (ISC), at the copy button's size.
    const COPIED_ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-3.5"><path d="M20 6 9 17l-5-5"/></svg>'

    // Rerun's link: this hub's address with \`?share=<token>\` and nothing else.
    function rerunShareToken(text) {
        try {
            const link = new URL(text.trim())
            const token = link.searchParams.get('share') ?? ''
            const only = [...link.searchParams.keys()].length === 1
            return link.origin === location.origin && link.pathname === '/' && only && /^[A-Za-z0-9_-]{16,64}$/.test(token) ? token : null
        } catch {
            return null
        }
    }

    function drawOurShareLinks() {
        if (!window.crewCubedPage?.ourShareLink) return
        for (const box of document.querySelectorAll('[role="dialog"] code:not([${SHARE_LINK_ATTRIBUTE}])')) {
            const token = rerunShareToken(box.textContent)
            if (!token) continue
            box.setAttribute('${SHARE_LINK_ATTRIBUTE}', 'pending')
            box.style.opacity = '0.5'
            window.crewCubedPage.ourShareLink(token).then((url) => {
                box.style.opacity = ''
                if (!url || !box.isConnected) return box.setAttribute('${SHARE_LINK_ATTRIBUTE}', 'kept')
                box.textContent = url
                box.setAttribute('${SHARE_LINK_ATTRIBUTE}', 'ours')
                const copy = box.parentElement?.querySelector('button')
                copy?.addEventListener('click', (event) => {
                    event.preventDefault()
                    event.stopImmediatePropagation()
                    navigator.clipboard.writeText(url).then(() => {
                        if (copy.dataset.crewCubedCopied) return
                        const icon = copy.innerHTML
                        copy.dataset.crewCubedCopied = '1'
                        copy.innerHTML = COPIED_ICON
                        setTimeout(() => {
                            copy.innerHTML = icon
                            delete copy.dataset.crewCubedCopied
                        }, 1500)
                    })
                }, true)
            }, () => {
                box.style.opacity = ''
                box.setAttribute('${SHARE_LINK_ATTRIBUTE}', 'kept')
            })
        }
    }
`
}
