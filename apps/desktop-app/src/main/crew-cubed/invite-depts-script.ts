// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The hub's invitation offers every Dept. or none yet. With "Choose Depts." picked, this draws the Depts. under it
// (docs/crew-cubed/invite-depts.md): the picks are saved with the Crew Cubed service before the hub's own Invite goes
// through, and the service gives them once the person is in. Where the picks cannot be saved, nothing is sent.
// Runs inside hostedPageScript's function after portraitCubesScript (it uses propsUp); drawInviteDepts() is called on
// every update.
export const INVITE_DEPTS_ATTRIBUTE = 'data-crew-cubed-invite-depts'

export function inviteDeptsScript(): string {
    return `
    const picked = new Set()
    let inviteView = null
    let inviteFormSeen = null
    let inviteBusy = false
    let inviteError = ''

    // The band's form: the address and Invite on one row, the role and the Depts. on the next.
    function inviteForm() {
        for (const email of document.querySelectorAll('input[type="email"]')) {
            const form = email.parentElement?.parentElement
            const selects = form ? [...form.querySelectorAll('[role="combobox"]')] : []
            const button = email.parentElement?.querySelector(':scope > button')
            if (selects.length < 2 || !button) continue
            const scope = propsUp(selects[1], (props) => typeof props.onValueChange === 'function' && (props.value === 'all' || props.value === 'assigned'))
            if (scope) return { form, email, button, scope: scope.value }
        }
        return null
    }

    function readInviteDepts() {
        window.crewCubedPage.inviteDepts().then((view) => {
            inviteView = view
            for (const id of [...picked]) if (!view?.depts.some((dept) => dept.id === id)) picked.delete(id)
            soon()
        }).catch(() => {})
    }

    function drawInviteDepts() {
        if (!window.crewCubedPage?.inviteDepts) return
        const found = inviteForm()
        if (!found) {
            if (inviteFormSeen) { inviteFormSeen = null; picked.clear(); inviteError = '' }
            return
        }
        if (inviteFormSeen !== found.form) {
            inviteFormSeen = found.form
            readInviteDepts()
        }
        drawWaitingPicks()
        let box = found.form.querySelector(':scope > [${INVITE_DEPTS_ATTRIBUTE}]')
        if (found.scope !== 'assigned' || !inviteView?.admin || !inviteView.depts.length) {
            box?.remove()
            return
        }
        const state = JSON.stringify([inviteView.depts, [...picked], inviteBusy, inviteError])
        if (box?.dataset.state === state) return
        const focused = box?.contains(document.activeElement) ? document.activeElement.dataset.dept : null
        if (!box) {
            box = document.createElement('div')
            box.setAttribute('${INVITE_DEPTS_ATTRIBUTE}', '1')
            box.setAttribute('role', 'group')
            box.setAttribute('aria-label', said('Depts.'))
            box.style.cssText = 'display:grid;gap:10px;padding:12px;border-radius:12px;background:#fff;color:#1b1464;color-scheme:light'
            found.form.append(box)
        }
        box.dataset.state = state
        const chips = document.createElement('div')
        chips.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;max-height:168px;overflow-y:auto'
        for (const dept of inviteView.depts) {
            const on = picked.has(dept.id)
            const chip = document.createElement('button')
            chip.type = 'button'
            chip.dataset.dept = dept.id
            chip.disabled = inviteBusy
            chip.setAttribute('aria-pressed', String(on))
            chip.textContent = (on ? '✓ ' : '') + dept.name
            chip.style.cssText = 'min-height:32px;padding:0 12px;border-radius:999px;font-size:13px;font-weight:500;cursor:pointer;border:1px solid ' + (on ? '#3b2fe0;background:#3b2fe0;color:#fff' : '#d5d3ea;background:#fff;color:#1b1464')
            chip.addEventListener('click', () => { if (!picked.delete(dept.id)) picked.add(dept.id); inviteError = ''; soon() })
            chips.append(chip)
        }
        const note = document.createElement('p')
        note.style.cssText = 'margin:0;font-size:12px;line-height:1.4;color:' + (inviteError ? '#b42318' : '#5b5784')
        if (inviteError) note.setAttribute('role', 'alert')
        note.textContent = inviteError || said(picked.size ? 'They get ' + (picked.size === 1 ? 'this Dept.' : 'these ' + picked.size + ' Depts.') + ' when they join.' : 'Pick one or more. With none picked, they join without a Dept.')
        box.replaceChildren(chips, note)
        if (focused) [...chips.children].find((chip) => chip.dataset.dept === focused)?.focus()
    }

    // Under a pending invitation: the Depts. that wait for the person, in place of "assign later".
    function drawWaitingPicks() {
        for (const pick of inviteView?.picks ?? []) {
            const title = [...document.querySelectorAll('span.text-muted-foreground')].find((span) => span.childElementCount === 0 && span.textContent.trim().toLowerCase() === pick.email)
            const line = title?.parentElement?.parentElement?.nextElementSibling ?? null
            if (!line || line.childElementCount || !line.textContent.trim()) continue
            const names = pick.deptIds.flatMap((id) => inviteView.depts.filter((dept) => dept.id === id).map((dept) => dept.name))
            const text = names.join(', ')
            if (!text || line.dataset.crewCubedPicks === text) continue
            line.dataset.crewCubedPicks = text
            line.textContent = text
        }
    }

    // The picks go first; the hub's own press follows once they are kept.
    let inviteThrough = false
    function holdInvite(event, found) {
        if (inviteThrough || !inviteView?.admin || found.button.disabled) return
        const email = found.email.value.trim().toLowerCase()
        const waiting = inviteView.picks.some((pick) => pick.email === email)
        const deptIds = found.scope === 'assigned' ? [...picked] : []
        if (!deptIds.length && !waiting) return
        event.preventDefault()
        event.stopImmediatePropagation()
        if (inviteBusy) return
        inviteBusy = true
        inviteError = ''
        soon()
        window.crewCubedPage.saveInviteDepts(email, deptIds).catch(() => ({ ok: false, message: null })).then((saved) => {
            inviteBusy = false
            if (!saved.ok) {
                inviteError = saved.message || said('The Depts. could not be saved, so no invitation was sent. Try again.')
                return soon()
            }
            inviteView.picks = [...inviteView.picks.filter((pick) => pick.email !== email), ...(deptIds.length ? [{ email, deptIds }] : [])]
            const now = inviteForm()
            if (now && now.email.value.trim().toLowerCase() === email) {
                inviteThrough = true
                now.button.click()
                inviteThrough = false
                picked.clear()
            }
            soon()
        })
    }
    document.addEventListener('click', (event) => {
        const found = event.target?.closest?.('button') ? inviteForm() : null
        if (found?.button.contains(event.target)) holdInvite(event, found)
    }, true)
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' || event.target?.type !== 'email') return
        const found = inviteForm()
        if (found?.email === event.target) holdInvite(event, found)
    }, true)
`
}
