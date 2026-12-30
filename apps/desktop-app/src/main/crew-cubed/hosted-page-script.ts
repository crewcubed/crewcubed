import { LEAD_DEPTS } from '@rerun/contracts'
import { rerunTextPatterns } from './rerun-text'
import { templateCardsScript } from './template-cards-script'
import { portraitCubesScript } from './portrait-cubes-script'
import { faceMenuScript } from './face-menu-script'
import { newDeptScript } from './new-dept-script'
import { coreCrewsNavScript } from './core-crews-nav-script'
import { upgradesNavScript } from './upgrades-nav-script'
import { shareLinkScript } from './share-link-script'
import { updateCheckScript } from './update-check-script'
import { makeCubeScript } from './make-cube-script'
import { otherWorkspaceRowScript } from './other-workspace-row-script'
import { lookPictureScript } from './look-picture-script'
import { rewindScript } from './rewind-script'
import { inviteDeptsScript } from './invite-depts-script'
import { WHATS_NEW_CSS, whatsNewScript } from './whats-new-script'
import { openAskedScreenScript } from './open-settings-script'
import { newDeptMenuScript } from './new-dept-menu-script'
import { barHoleScript } from './bar-hole-script'
import { RECENT_LIST_CSS, recentListScript } from './recent-list-script'
import { PINS_CSS, pinsScript } from './pins-script'
import { chiefWordsScript } from './chief-words-script'
import { homeWordsScript } from './home-words-script'
import { buildingTexts, labelTexts } from './building-text'
import { SIGN_IN_CREW, SIGN_IN_MIN_WIDTH, SIGN_IN_PATHS } from './signin-board'
import { libraryCatalogueScript } from './library-catalogue'
import { LIBRARY_COPIES, UNLISTED_ORIGINAL_CATEGORIES } from '@rerun/contracts'

// [CREW-CUBED] The script the desktop app adds to pages of the hosted app (hosted-page.ts). It runs once
// per document and keeps itself in step with the page's own navigation, which is client-side.
export function hostedPageScript(withCollab = false): string {
    const crew = SIGN_IN_CREW.map(({ image, side, x, y, scale }) => ({ image, side, x, y, scale }))
    return `(() => {
    if (window.__crewCubedHosted) return
    window.__crewCubedHosted = true
    ${libraryCatalogueScript(LIBRARY_COPIES, UNLISTED_ORIGINAL_CATEGORIES)}
    const SIGN_IN = ${SIGN_IN_PATHS.toString()}
    const CREW = ${JSON.stringify(crew)}
    const MIN_WIDTH = ${SIGN_IN_MIN_WIDTH}
    const BOARD_ID = 'crew-cubed-sign-in-board'
    // The lead's Dept.: Crew HQ, or Home Base in a Personal workspace.
    const HQ = ${JSON.stringify(Object.values(LEAD_DEPTS))}
    const RERUN_TEXTS = ${JSON.stringify(rerunTextPatterns())}.map((source) => new RegExp(source))
    const BUILDING_TEXTS = ${JSON.stringify(buildingTexts())}
    const LABEL_TEXTS = new Map(Object.entries(${JSON.stringify(labelTexts())}))
    const buildingPatterns = {}
    const patternsOf = (lang) => (buildingPatterns[lang] ??= (BUILDING_TEXTS[lang] ?? []).map((entry) => ({ ...entry, pattern: new RegExp(entry.source) })))
    const DEBUG_BUILDING = ${JSON.stringify(process.env.CREW_CUBED_DEBUG_BUILDING === '1')}
    const BOX_WORD = new RegExp('(^|[^A-Za-z])(Box(es)?|[Cc]oworkers?)([^A-Za-z]|$)')
    // A count Rerun writes with a plural rule ("214 coworkers"): the packs' plural texts are not patterns.
    const COUNTED = new RegExp('^([0-9][0-9,.\\s]*) (coworkers?|Boxes|Box)$')
    const COUNTED_WORDS = { coworker: 'Crew Member', coworkers: 'Crew Members', Box: 'Dept.', Boxes: 'Depts.' }
    // Buttons, options, menu items and headings can show a Building's own name, which may be "Box".
    const ONE_WORD_PLACES = 'th, label, legend, [role="tab"], [role="columnheader"]'
    const BOX_ATTRIBUTES = ['aria-label', 'title', 'placeholder']
${homeWordsScript()}
${templateCardsScript()}
${portraitCubesScript()}
${newDeptScript()}
${coreCrewsNavScript()}
${upgradesNavScript()}
${shareLinkScript()}
${barHoleScript(withCollab)}

    // The template library's own "Coworkers" (its menu and the heading of that view) says Crew Members, as the
    // phone's library does; a lone "Coworkers" elsewhere stays Crew (crew-dept-words.md).
    function inTemplateLibrary(element) {
        const dialog = element?.closest?.('[role="dialog"]')
        return !!dialog && [...dialog.querySelectorAll('h2')].some((title) => ['Templates', 'Crew Library'].includes(title.textContent.trim()))
    }

    // A known text that says Box for a group of coworkers, with Building instead, in the page's language (building-text.ts, picked each time: a language changes without a reload); null for anything else.
    const stillBox = new Set()
    function buildingText(text, element) {
        if (!text) return null
        const lang = document.documentElement.lang
        const trimmed = text.trim()
        const label = lang.startsWith('en') ? LABEL_TEXTS.get(trimmed) : undefined
        if (lang.startsWith('en') && trimmed === 'Coworkers' && inTemplateLibrary(element)) return text.replace(trimmed, () => 'Crew Members')
        if (label !== undefined) return text.replace(trimmed, () => label)
        if (!BOX_WORD.test(text)) return null
        for (const { pattern, parts, oneWord } of patternsOf(lang)) {
            const match = pattern.exec(trimmed)
            if (!match || (oneWord && !element?.closest?.(ONE_WORD_PLACES))) continue
            return text.replace(trimmed, () => parts.map((part) => (typeof part === 'number' ? match[part] : part)).join(''))
        }
        const counted = lang.startsWith('en') ? COUNTED.exec(trimmed) : null
        if (counted) return text.replace(trimmed, () => counted[1] + ' ' + COUNTED_WORDS[counted[2]])
        if (DEBUG_BUILDING && !trimmed.includes('Dept.') && !stillBox.has(trimmed)) { stillBox.add(trimmed); console.info('[crew-cubed] still says Box:', trimmed) }
        return null
    }

    // The hosted page's own texts that name Rerun or say Box, renamed where they stand.
    function renameText(node) {
        const text = node.nodeValue
        if (!text) return
        chiefText(node)
        if (text.includes('Rerun') && RERUN_TEXTS.some((pattern) => pattern.test(text.trim()))) node.nodeValue = text.replaceAll('Rerun', 'Crew Cubed')
        const building = buildingText(node.nodeValue, node.parentElement)
        if (building !== null) say(node, building, () => node.nodeValue, (words) => { node.nodeValue = words })
    }
    function renameAttributes(element) {
        for (const name of BOX_ATTRIBUTES) {
            const value = element.getAttribute(name)
            const building = buildingText(value, element)
            if (building !== null) say(element, building, () => element.getAttribute(name), (words) => element.setAttribute(name, words))
        }
    }
    function rename(root) {
        if (root.nodeType === Node.TEXT_NODE) return renameText(root)
        if (root.nodeType !== Node.ELEMENT_NODE) return
        renameAttributes(root)
        for (const element of root.querySelectorAll('[aria-label], [title], [placeholder]')) renameAttributes(element)
        if (!root.textContent) return
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) renameText(node)
    }

    // The board sits over the page and under its menus (z-50 in the kit).
    // A menu the hub opens beside its trigger stops 6px short of its place, on a transform that cuts off its sub-menu
    // ("Move to Dept."). Settled, it keeps that place without the transform.
    const sideMenu = (x) => '[role="menu"][style*="opacity: 1; transform: translateX(' + x + ');"] { transform: none !important; left: ' + x + ' }'
    const style = document.createElement('style')
    style.textContent = sideMenu('-6px') + sideMenu('6px') + '@keyframes crew-cubed-bob { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }'
        + '#' + BOARD_ID + ' { position: fixed; inset: 0; pointer-events: none; z-index: 40; overflow: hidden }'
        + '#' + BOARD_ID + ' img { position: absolute; animation: crew-cubed-bob 3.2s ease-in-out infinite; filter: drop-shadow(0 12px 18px rgba(20, 20, 60, 0.14)) }'
        + '@media (prefers-reduced-motion: reduce) { #' + BOARD_ID + ' img { animation: none } }'
        + '[data-crew-cubed-boxes] { display: flex; flex-direction: column }'
        + '[data-crew-cubed-boxes] > section { order: 2 }'
        + '[data-crew-cubed-boxes] > section[data-crew-cubed-hq] { order: 1 }'
        + ${JSON.stringify(RECENT_LIST_CSS)}
        + ${JSON.stringify(PINS_CSS)}
        + ${JSON.stringify(WHATS_NEW_CSS)}

    function board() {
        let node = document.getElementById(BOARD_ID)
        if (node) return node
        node = document.createElement('div')
        node.id = BOARD_ID
        node.setAttribute('aria-hidden', 'true')
        CREW.forEach((cube, index) => {
            const img = document.createElement('img')
            img.src = cube.image
            img.alt = ''
            img.dataset.side = cube.side
            img.dataset.x = String(cube.x)
            img.dataset.y = String(cube.y)
            img.dataset.scale = String(cube.scale)
            img.style.animationDelay = (index * 0.45) + 's'
            node.appendChild(img)
        })
        return node
    }

    function place(node) {
        const largest = Math.min(150, window.innerWidth * 0.1, window.innerHeight * 0.18)
        for (const img of node.querySelectorAll('img')) {
            const size = largest * Number(img.dataset.scale)
            img.style.width = size + 'px'
            img.style.height = size + 'px'
            const across = window.innerWidth * Number(img.dataset.x) - size / 2
            img.style.left = img.dataset.side === 'left' ? across + 'px' : 'auto'
            img.style.right = img.dataset.side === 'right' ? across + 'px' : 'auto'
            img.style.top = (window.innerHeight * Number(img.dataset.y) - size / 2) + 'px'
        }
    }

    // The page lists its coworkers by Box in the order the Boxes were made (its narrow layout); Crew HQ
    // goes first. The order is drawn, not moved: the page keeps its own elements.
    function hqFirst() {
        for (const button of document.querySelectorAll('section > button[aria-expanded]')) {
            const section = button.parentElement
            section.parentElement.dataset.crewCubedBoxes = ''
            if (HQ.includes(button.textContent.trim())) section.dataset.crewCubedHq = ''
            else delete section.dataset.crewCubedHq
        }
    }

    // Chief pinned first on the Home, as on the phone (chief-pin.ts says who Chief is). The page reads
    // its pins once, from its own storage (Rerun's key, apps/ui/lib/workspace-view.ts): when Chief is
    // not first there, the right pins are written and the page is loaded again, at most twice a minute
    // and never over a half-typed message.
    const PINS_KEY = 'rerun:simple-pins:'
    const RELOADED_KEY = 'crew-cubed:chief-pin-reload'
    let chief = null
    window.__crewCubedPinChief = (workspace, id) => {
        chief = workspace && id ? { workspace, id } : null
        sayAgain()
        chiefAnswers()
        keepChiefFirst()
    }
    function keepChiefFirst() {
        if (!chief) return
        const key = PINS_KEY + chief.workspace
        let pins = []
        try { pins = JSON.parse(localStorage.getItem(key) ?? '[]') } catch {}
        if (!Array.isArray(pins)) pins = []
        if (pins[0] === chief.id) return
        localStorage.setItem(key, JSON.stringify([chief.id, ...pins.filter((pin) => pin !== chief.id)]))
        const field = document.activeElement
        if (field?.matches?.('textarea, input, [contenteditable="true"]') && (field.value || field.textContent?.trim())) return
        if (Date.now() - Number(sessionStorage.getItem(RELOADED_KEY) ?? 0) < 30000) return
        sessionStorage.setItem(RELOADED_KEY, String(Date.now()))
        location.reload()
    }
${faceMenuScript()}
${updateCheckScript()}
${lookPictureScript()}
${makeCubeScript()}
${otherWorkspaceRowScript()}
${whatsNewScript()}
${rewindScript()}
${inviteDeptsScript()}
${newDeptMenuScript()}
${recentListScript()}
${pinsScript()}
${chiefWordsScript()}
${openAskedScreenScript()}

    function update() {
        hqFirst()
        drawTemplateCards()
        drawCoreCrewsNav()
        drawPortraitCubes()
        drawNewDept()
        drawUpgradesRow()
        drawCreditsLine()
        drawOurShareLinks()
        watchUpdateChecks()
        watchLookPictures()
        drawMakeCube()
        drawOtherWorkspace()
        drawWhatsNew()
        drawRewind()
        drawInviteDepts()
        drawNewDeptItem()
        drawBarHole()
        keepChiefFirst()
        keepFaceMenu()
        drawRecentList()
        drawPins()
        hidePinnedPageRows()
        drawRecentList()
        addPinItem()
        openAskedScreen()
        if (!style.isConnected) document.head.appendChild(style)
        const show = SIGN_IN.test(location.pathname) && window.innerWidth >= MIN_WIDTH
        const existing = document.getElementById(BOARD_ID)
        if (!show) { existing?.remove(); return }
        const node = board()
        place(node)
        if (!node.isConnected) document.body.appendChild(node)
    }

    let queued = false
    const soon = () => {
        if (queued) return
        queued = true
        requestAnimationFrame(() => { queued = false; update() })
    }
    new MutationObserver((records) => {
        for (const record of records) {
            if (record.type === 'characterData') renameText(record.target)
            else if (record.type === 'attributes' && record.attributeName === 'lang') rename(document.body)
            else if (record.type === 'attributes') renameAttributes(record.target)
            else for (const node of record.addedNodes) rename(node)
        }
        soon()
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: [...BOX_ATTRIBUTES, 'lang'] })
    if (document.body) rename(document.body)
    window.addEventListener('popstate', soon)
    for (const name of ['pushState', 'replaceState']) {
        const original = history[name]
        history[name] = function (...args) { const result = original.apply(this, args); soon(); return result }
    }
    window.addEventListener('resize', soon)
    update()
})()`
}
