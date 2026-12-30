import { PAGE_STRINGS } from '../../shared/crew-blocks/strings'

// [CREW-CUBED] A Core Crews tab in the template library's side menu, between Discover and Crew (Jason,
// 2026-12-15). Rerun's library has no such view, so the tab searches the library for "Core Crew": every
// Core Crew template is titled "Core Crew" or "Core Crew · <trade>", and nothing else is. Runs inside
// hostedPageScript's function, which calls drawCoreCrewsNav() on every update.
export function coreCrewsNavScript(): string {
    const strings = PAGE_STRINGS.chief
    return `
    // In a Personal workspace the tab is Home Crews and searches "Home Crew" (chief-pin.ts says which is open).
    const CREW_WORDS = ${JSON.stringify({ chief: { tab: strings.coreCrewsTab, query: strings.coreCrew }, butler: { tab: PAGE_STRINGS.butler.coreCrewsTab, query: PAGE_STRINGS.butler.coreCrew } })}
    const crewWords = () => CREW_WORDS[window.__crewCubedLeadKind === 'butler' ? 'butler' : 'chief']
    const coreCrewResults = () => 'Results for “' + crewWords().query + '”'
    const TAB_ON = ['bg-foreground/[0.07]', 'font-medium', 'text-foreground']
    const TAB_OFF = ['text-muted-foreground', 'hover:bg-foreground/[0.04]', 'hover:text-foreground']
    const CUBE_PATHS = ['M12 2.5 3.5 7v10L12 21.5 20.5 17V7z', 'M3.5 7 12 11.5 20.5 7', 'M12 11.5v10']
    const setInputValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set

    function libraryNav() {
        const nav = document.querySelector('[role="dialog"] nav')
        // The page may put its gliding highlight before the first tab.
        const discover = nav?.querySelector(':scope > button:not([data-crew-cubed-core-crews])')
        return discover ? { nav, discover } : null
    }
    function librarySearches(nav) {
        return [...(nav.closest('[role="dialog"]')?.querySelectorAll('input[type="search"], input[placeholder]') ?? [])]
    }
    function search(nav, text) {
        for (const input of librarySearches(nav)) {
            setInputValue.call(input, text)
            input.dispatchEvent(new Event('input', { bubbles: true }))
        }
    }
    const showingCoreCrews = (nav) => librarySearches(nav).some((input) => input.value.trim() === crewWords().query)
    function look(button, on) {
        button.classList.remove(...(on ? TAB_OFF : TAB_ON))
        button.classList.add(...(on ? TAB_ON : TAB_OFF))
    }

    function coreCrewsTab(nav, discover) {
        const tab = discover.cloneNode(true)
        tab.dataset.crewCubedCoreCrews = ''
        tab.removeAttribute('aria-current')
        const icon = tab.querySelector('svg')
        if (icon) {
            const cube = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
            for (const [name, value] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: icon.getAttribute('class') ?? '' })) cube.setAttribute(name, value)
            for (const d of CUBE_PATHS) {
                const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
                path.setAttribute('d', d)
                cube.appendChild(path)
            }
            icon.replaceWith(cube)
        }
        const label = tab.querySelector('span')
        if (label) label.textContent = crewWords().tab
        tab.addEventListener('click', () => {
            if (discover.getAttribute('aria-current') !== 'page') discover.click()
            requestAnimationFrame(() => search(nav, crewWords().query))
        })
        // Any other tab of the menu leaves the Core Crews view.
        nav.addEventListener('click', (event) => {
            const button = event.target.closest?.('button')
            if (button && button !== tab && showingCoreCrews(nav)) search(nav, '')
        }, true)
        return tab
    }

    // A narrow window shows the library's modes as a row of two buttons in place of the side menu
    // (Jason, 2026-12-17: Core Crew there too, as on the phone). A third button, first in the row, does
    // what the side menu's tab does.
    const SEGMENT_ON = ['bg-foreground/[0.09]', 'text-foreground']
    const SEGMENT_OFF = ['text-muted-foreground', 'hover:text-foreground']
    function drawCompactCoreCrews(nav, tab, on) {
        const first = nav.closest('[role="dialog"]')?.querySelector('div.grid > button[aria-pressed]')
        const row = first?.parentElement
        if (!row) return
        let segment = row.querySelector('[data-crew-cubed-core-crews]')
        if (!segment) {
            segment = first.cloneNode(true)
            segment.dataset.crewCubedCoreCrews = ''
            const [label, ...rest] = segment.querySelectorAll('span')
            if (label) label.textContent = crewWords().query
            for (const extra of rest) extra.remove()
            segment.addEventListener('click', () => tab.click())
            row.addEventListener('click', (event) => {
                const button = event.target.closest?.('button')
                if (button && button !== segment && showingCoreCrews(nav)) search(nav, '')
            }, true)
            row.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))'
            row.prepend(segment)
        }
        const segmentLabel = segment.querySelector('span')
        if (segmentLabel && segmentLabel.textContent !== crewWords().query) segmentLabel.textContent = crewWords().query
        segment.setAttribute('aria-pressed', String(on))
        segment.classList.remove(...(on ? SEGMENT_OFF : SEGMENT_ON))
        segment.classList.add(...(on ? SEGMENT_ON : SEGMENT_OFF))
        if (on) for (const button of row.querySelectorAll('button')) {
            if (button === segment || !button.classList.contains(SEGMENT_ON[0])) continue
            button.classList.remove(...SEGMENT_ON)
            button.classList.add(...SEGMENT_OFF)
        }
    }

    // In the library, Rerun's list of templates reads "Crew Members" after our rename (Rerun: "Coworkers"),
    // which is what the phone calls the people of a workspace. Jason, 2026-12-17: the list is "Specialists"
    // on both apps. Only the text nodes of the library that are that label, or a count of it, change.
    const SPECIALISTS = ${JSON.stringify(strings.specialists)}
    const SPECIALIST = ${JSON.stringify(strings.specialist)}
    const MEMBER_COUNT = /^(\\d[\\d,.\\s]*) Crew Members?$/
    function drawSpecialists(dialog) {
        const walker = document.createTreeWalker(dialog, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.nodeValue.trim()
            if (text === 'Crew Members' || text === 'Crew') {
                if (!node.parentElement?.closest('button, h1, h2, h3')) continue
                node.nodeValue = node.nodeValue.replace(text, SPECIALISTS)
            } else if (MEMBER_COUNT.test(text)) {
                const count = text.match(MEMBER_COUNT)[1].trim()
                node.nodeValue = node.nodeValue.replace(text, count + ' ' + (count === '1' ? SPECIALIST : SPECIALISTS))
            }
        }
    }

    function drawCoreCrewsNav() {
        const found = libraryNav()
        if (!found) return
        const { nav, discover } = found
        drawSpecialists(nav.closest('[role="dialog"]'))
        let tab = nav.querySelector('[data-crew-cubed-core-crews]')
        if (!tab) {
            tab = coreCrewsTab(nav, discover)
            discover.after(tab)
        }
        const tabLabel = tab.querySelector('span')
        if (tabLabel && tabLabel.textContent !== crewWords().tab) tabLabel.textContent = crewWords().tab
        const on = showingCoreCrews(nav)
        drawCompactCoreCrews(nav, tab, on)
        look(tab, on)
        look(discover, !on && discover.getAttribute('aria-current') === 'page')
        // The library's search lights Crew up too: only Core Crews shows as open.
        if (on) for (const button of nav.querySelectorAll(':scope > div > button')) if (button.classList.contains(TAB_ON[0])) look(button, false)
        if (on) tab.setAttribute('aria-current', 'page')
        else tab.removeAttribute('aria-current')
        const dialog = nav.closest('[role="dialog"]')
        if (!on || !dialog) return
        // The text node itself changes, never the heading's children: React still holds them.
        for (const heading of dialog.querySelectorAll('h1, h2, h3')) {
            if (heading.textContent.trim() !== coreCrewResults()) continue
            const texts = [...heading.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim())
            if (texts.length === 1) texts[0].nodeValue = crewWords().tab
        }
    }
`
}
