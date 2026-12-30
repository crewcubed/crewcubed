// [CREW-CUBED] New Dept. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The part of the hosted page script that gives Rerun's New Box screen Crew HQ's look (Jason,
// 2026-12-15): the iso floor and the orb make way for an empty Crew HQ Dept. room with the Chief in it,
// its sign reads the name as it is typed, the Create button takes Crew HQ's ink, and Rerun's Box icon
// becomes a building wherever it shows (the New Dept. button, the name chips, the room fact). Runs
// inside hostedPageScript's function after portraitCubesScript (it reads chiefPicture from there);
// drawNewDept() is called on every update.
export const HQ_INK = '#4a35ec'
export const HQ_SIGN = '#374151'

// Lucide's building-2 (ISC), drawn in the icon's own colour.
export const BUILDING_ICON =
    '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>'

// Labels Rerun's New Box button carries, before and after the page script renames it.
export const NEW_DEPT_LABELS = ['New Box', 'New Dept.', 'New Wing']

const STAGE = '[class*="h-(--stage)"]'

export function newDeptScript(): string {
    return `
    let deptRoom = null
    window.__crewCubedDeptRoom = (url) => { deptRoom = typeof url === 'string' ? url : null; soon() }
    const BOX_ICON_KEY = 'crewCubedBoxIcon'
    let boxIcon = localStorage.getItem(BOX_ICON_KEY)

    function learnBoxIcon(svg) {
        if (!svg || svg.dataset.crewCubedBuilding) return
        const signature = svg.innerHTML.trim()
        if (!signature || signature === boxIcon) return
        boxIcon = signature
        localStorage.setItem(BOX_ICON_KEY, signature)
    }

    function toBuilding(svg) {
        svg.innerHTML = ${JSON.stringify(BUILDING_ICON)}
        svg.setAttribute('viewBox', '0 0 24 24')
        svg.setAttribute('fill', 'none')
        svg.setAttribute('stroke', 'currentColor')
        svg.setAttribute('stroke-width', '1.75')
        svg.setAttribute('stroke-linecap', 'round')
        svg.setAttribute('stroke-linejoin', 'round')
        svg.dataset.crewCubedBuilding = '1'
    }

    function drawBuildings() {
        for (const label of ${JSON.stringify(NEW_DEPT_LABELS)}) {
            for (const button of document.querySelectorAll('button[aria-label="' + label + '"]')) learnBoxIcon(button.querySelector('svg'))
        }
        for (const form of document.querySelectorAll('form')) {
            if (form.querySelector(':scope > ${STAGE}')) form.querySelectorAll('button[type="button"] svg').forEach((svg) => { if (!boxIcon) learnBoxIcon(svg) })
        }
        if (!boxIcon) return
        for (const svg of document.querySelectorAll('svg:not([data-crew-cubed-building])')) {
            if (svg.innerHTML.trim() === boxIcon) toBuilding(svg)
        }
    }

    function drawNewDeptStage(form, stage) {
        let ours = form.querySelector(':scope > [data-crew-cubed-dept-stage]')
        if (!ours) {
            stage.style.visibility = 'hidden'
            ours = document.createElement('div')
            ours.dataset.crewCubedDeptStage = '1'
            ours.setAttribute('aria-hidden', 'true')
            ours.style.cssText = 'position:absolute;left:0;right:0;top:0;height:var(--stage);display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:1'
            ours.innerHTML = '<div data-room style="position:relative;width:min(560px,88%);aspect-ratio:560/240;max-height:calc(100% - 40px);border-radius:16px;overflow:hidden;box-shadow:0 18px 40px rgb(17 12 66 / 0.18),0 2px 6px rgb(0 0 0 / 0.12);background:#f3d6c8 center/cover no-repeat">' +
                '<span data-sign style="position:absolute;top:8px;left:50%;transform:translateX(-50%);max-width:calc(100% - 24px);overflow:hidden;white-space:nowrap;text-overflow:ellipsis;border-radius:6px;padding:3px 12px;font:600 13px/1.4 system-ui,sans-serif;color:#fff;box-shadow:0 2px 6px rgb(0 0 0 / 0.25);transition:background-color .25s"></span>' +
                '<img data-chief alt="" draggable="false" style="position:absolute;left:50%;bottom:6%;height:42%;transform:translateX(-50%);filter:drop-shadow(0 6px 6px rgb(0 0 0 / 0.25))">' +
                '</div>'
            stage.after(ours)
        }
        const room = ours.querySelector('[data-room]')
        if (deptRoom && room.dataset.picture !== deptRoom) { room.style.backgroundImage = 'url("' + deptRoom + '")'; room.dataset.picture = deptRoom }
        const chief = ours.querySelector('[data-chief]')
        if (chiefPicture && chief.getAttribute('src') !== chiefPicture) chief.src = chiefPicture
        chief.style.display = chiefPicture ? '' : 'none'
        const typed = (form.querySelector('input')?.value ?? '').trim()
        const sign = ours.querySelector('[data-sign]')
        const text = typed || said('New Dept.')
        if (sign.textContent !== text) sign.textContent = text
        sign.style.backgroundColor = typed ? '${HQ_INK}' : '${HQ_SIGN}'
        const submit = form.querySelector('button[type="submit"]')
        if (submit && submit.dataset.crewCubedInk !== '1') {
            submit.style.backgroundColor = '${HQ_INK}'
            submit.style.backgroundImage = 'none'
            submit.style.color = '#fff'
            submit.dataset.crewCubedInk = '1'
        }
    }

    function drawNewDept() {
        drawBuildings()
        for (const stage of document.querySelectorAll('form > ${STAGE}')) drawNewDeptStage(stage.parentElement, stage)
    }
`
}
