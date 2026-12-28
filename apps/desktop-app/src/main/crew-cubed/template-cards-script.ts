import { CUBE_WORDS_BY_INDEX, cubesForNames, LIBRARY_COPIES, toolsSaying } from '@rerun/contracts'
import { PAGE_STRINGS } from '../../shared/crew-blocks/strings'

// [CREW-CUBED] Template cards (docs/crew-cubed/template-cards.md). The part of the hosted page script
// that draws the Crew badge over each template card of the library: the template's cubes, its name,
// its tools and a saying. Runs inside hostedPageScript's function, which calls drawTemplateCards() on
// every update; the cube pictures come from the main process (hosted-page.ts, cubes.ts).
export function templateCardsScript(): string {
    return `
    const CUBE_WORDS = ${JSON.stringify(CUBE_WORDS_BY_INDEX)}
    const cubesForNames = ${cubesForNames.toString()}
    const toolsSaying = ${toolsSaying.toString()}
    const EYEBROW = ${JSON.stringify(PAGE_STRINGS.chief.templateEyebrow)}
    // A Core Crew, or a Home Crew of a Personal workspace: each says its own name over the trade.
    const CREW_TITLE = /^(Core|Home) Crew · /
    const CREW_EYEBROW = { Core: ${JSON.stringify(PAGE_STRINGS.chief.coreCrewEyebrow)}, Home: ${JSON.stringify(PAGE_STRINGS.butler.coreCrewEyebrow)} }
    const COPIED_SLUGS = new Set(${JSON.stringify(Object.values(LIBRARY_COPIES))})
    const STAGE_W = 1200, STAGE_H = 630, COLUMN_MARGIN = 36
    const TILTS = [-6, 4, -3, 6]
    let cubePictures = null
    window.__crewCubedCubes = (pictures) => { cubePictures = Array.isArray(pictures) ? pictures : null; soon() }

    // The template a card shows, read off React's own props: the frame's component tree reaches the
    // tile (TemplateTile, TemplateFeaturedCard) a few levels up.
    function templateOf(node) {
        const key = Object.keys(node).find((name) => name.startsWith('__reactFiber$'))
        let fiber = key ? node[key] : null
        for (let depth = 0; fiber && depth < 15; depth++, fiber = fiber.return) {
            const template = fiber.memoizedProps?.template
            if (template && typeof template.title === 'string' && Array.isArray(template.agents) && Array.isArray(template.connectors)) return template
        }
        return null
    }

    function part(tag, style, text) {
        const node = document.createElement(tag)
        node.style.cssText = 'position:absolute;' + style
        if (text) node.textContent = text
        return node
    }

    function markBox(text) {
        const box = document.createElement('div')
        box.style.cssText = 'width:44px;height:44px;border-radius:13px;background:#fff;box-shadow:0 5px 0 rgba(0,0,0,.18);display:flex;align-items:center;justify-content:center;color:#3b2fd9;font-size:18px;font-weight:800'
        if (text) box.textContent = text
        return box
    }

    // A tool as a small white chip: its brand logo, else the logo the card's footer drew, else its first letter.
    function toolMark(tool, frame) {
        const box = markBox('')
        box.title = tool.name
        const icon = String(tool.icon ?? '')
        const footer = [...(frame.parentElement?.querySelectorAll('[aria-label] > [title]') ?? [])].find((node) => node.getAttribute('title') === tool.name)
        if (icon.startsWith('https://') || icon.startsWith('http://')) {
            const img = document.createElement('img')
            img.alt = ''
            img.src = icon
            img.style.cssText = 'width:26px;height:26px;object-fit:contain'
            box.appendChild(img)
        } else if (footer) {
            const copy = footer.cloneNode(true)
            copy.removeAttribute('title')
            copy.removeAttribute('class')
            copy.style.cssText = 'width:26px;height:26px;object-fit:contain;display:flex;align-items:center;justify-content:center'
            copy.querySelector('svg')?.setAttribute('style', 'width:26px;height:26px')
            box.appendChild(copy)
        } else box.textContent = String(tool.name ?? '?').slice(0, 1).toUpperCase()
        return box
    }

    function badge(template, frame) {
        const names = template.agents.map((agent) => String(agent.name ?? '').trim()).filter(Boolean)
        const cubes = cubesForNames(names, CUBE_WORDS)
        const shown = names.slice(0, 4)
        // A worker that wears its own picture (a Core Crew worker wears its cube from the library) is
        // drawn in it; the others wear the cube their name calls for.
        const pictures = new Map(template.agents.map((agent) => [String(agent.name ?? '').trim(), agent.look?.image?.url]).filter(([, url]) => typeof url === 'string' && ['https://', '/coworker-images/'].some((start) => url.startsWith(start))))
        const stage = part('div', 'left:0;top:0;width:' + STAGE_W + 'px;height:' + STAGE_H + 'px;transform-origin:0 0;font-family:inherit;'
            + 'background:radial-gradient(80% 110% at 28% 50%, #6d5cff 0%, #3b2fd9 45%, #160f5c 100%);'
            + 'background-image:radial-gradient(circle at 2px 2px, rgba(255,255,255,.12) 1.6px, transparent 1.7px), radial-gradient(80% 110% at 28% 50%, #6d5cff 0%, #3b2fd9 45%, #160f5c 100%);'
            + 'background-size:26px 26px, 100% 100%')
        stage.dataset.crewCubedStage = ''
        stage.appendChild(part('div', 'left:140px;top:506px;width:380px;height:68px;border-radius:50%;background:rgba(0,0,0,.28)'))
        stage.appendChild(part('div', 'left:110px;top:60px;width:440px;height:440px;border-radius:50%;background:radial-gradient(circle, rgba(255,255,255,.28), rgba(255,255,255,0) 68%)'))
        const cubeOf = (name) => pictures.get(name) ?? cubePictures[cubes[name] ?? cubesForNames([name], CUBE_WORDS)[name]]
        const cubeImage = (name, style) => {
            const src = cubeOf(name)
            if (!src) return
            const img = part('img', style + 'filter:drop-shadow(0 22px 24px rgba(0,0,0,.45))')
            img.alt = ''
            img.dataset.crewCubedCube = ''
            img.src = src
            stage.appendChild(img)
        }
        const several = shown.length > 1
        const toolsPerWorker = several && template.agents.some((agent) => (agent.connectorSlugs ?? []).length > 0)
        if (!several) cubeImage(shown[0] ?? template.title, 'left:160px;top:40px;width:340px;')
        // Several workers stand in a row, each with its name and its own tools under it.
        const slot = 580 / Math.max(1, shown.length)
        const width = Math.min(240, slot - 14)
        if (several) shown.forEach((name, index) => {
            const left = 10 + index * slot
            cubeImage(name, 'left:' + (left + (slot - width) / 2) + 'px;top:' + (390 - width) + 'px;width:' + width + 'px;')
            stage.appendChild(part('div', 'left:' + left + 'px;top:404px;width:' + slot + 'px;text-align:center;color:#fff;font-size:22px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', name))
            const agent = template.agents.find((candidate) => String(candidate.name ?? '').trim() === name)
            const tools = (agent?.connectorSlugs ?? []).map((slug) => template.connectors.find((connector) => connector.slug === slug)).filter(Boolean)
            if (!toolsPerWorker) return
            const row = part('div', 'left:' + left + 'px;top:444px;width:' + slot + 'px;display:flex;justify-content:center;gap:8px')
            row.dataset.crewCubedTools = name
            tools.slice(0, 3).forEach((tool) => row.appendChild(toolMark(tool, frame)))
            if (tools.length > 3) row.appendChild(markBox('+' + (tools.length - 3)))
            stage.appendChild(row)
        })
        if (names.length > 4) stage.appendChild(part('div', 'left:530px;top:520px;color:#fff;font-size:28px;font-weight:800', '+' + (names.length - 4)))
        const one = names.length <= 1
        // A Core Crew is titled 'Core Crew · <trade>': the eyebrow says Core Crew, the heading the trade.
        const core = template.title.match(CREW_TITLE)
        // The words stand in one column that wraps instead of cutting: a long trade or tagline takes more
        // lines, and fitWords shrinks the type only if the column still runs past the banner.
        const column = part('div', 'left:620px;top:' + COLUMN_MARGIN + 'px;width:540px;height:' + (STAGE_H - 2 * COLUMN_MARGIN) + 'px;display:flex;flex-direction:column;justify-content:center;gap:16px;overflow-wrap:anywhere')
        column.dataset.crewCubedWords = ''
        const flow = (style, text) => {
            const node = part('div', 'position:static;flex:none;' + style, text)
            column.appendChild(node)
            return node
        }
        flow('color:rgba(255,255,255,.7);font-size:22px;font-weight:600;letter-spacing:.14em;text-transform:uppercase', core ? CREW_EYEBROW[core[1]] : EYEBROW)
        const heading = names.length === 1 ? names[0] : core ? template.title.slice(core[0].length) : template.title
        flow('color:#fff;font-size:' + (heading.length > 24 ? 50 : heading.length > 12 ? 60 : 72) + 'px;font-weight:800;letter-spacing:-.02em;line-height:1.05', heading).dataset.crewCubedFit = ''
        const line = one ? (template.tagline || template.title) : several ? (template.tagline || names.join(', ')) : names.join(', ')
        flow('color:rgba(255,255,255,.82);font-size:26px;font-weight:500;line-height:1.3', line).dataset.crewCubedFit = ''
        const logos = toolsPerWorker ? [] : [...(frame.parentElement?.querySelectorAll('[aria-label] > img[title], [aria-label] > span[title]') ?? [])].slice(0, 4)
        const logoRow = logos.length ? flow('display:flex;gap:22px;padding:12px 0 22px') : null
        logos.forEach((logo, index) => {
            const tile = part('div', 'position:static;flex:none;width:96px;height:96px;border-radius:26px;background:#fff;box-shadow:0 10px 0 rgba(0,0,0,.18), 0 18px 30px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;color:#3b2fd9;transform:rotate(' + TILTS[index] + 'deg)')
            const copy = logo.cloneNode(true)
            copy.removeAttribute('title')
            copy.removeAttribute('class')
            copy.style.cssText = 'width:54px;height:54px;object-fit:contain;display:flex;align-items:center;justify-content:center'
            copy.querySelector('svg')?.setAttribute('style', 'width:54px;height:54px')
            tile.appendChild(copy)
            logoRow.appendChild(tile)
        })
        const saying = toolsSaying(template.title, template.connectors.map((connector) => connector.name))
        if (saying) flow('color:rgba(255,255,255,.6);font-size:20px;font-weight:600;line-height:1.3', saying).dataset.crewCubedFit = ''
        stage.appendChild(column)
        return stage
    }

    // Reads every new banner's column, then shrinks the ones that run over, in rounds: one layout per
    // round for all of them, never one per banner (214 banners measured one by one froze the page 13 s).
    function fitWords(stages) {
        let columns = stages.map((stage) => stage.querySelector('[data-crew-cubed-words]')).filter(Boolean)
        for (let round = 0; round < 12 && columns.length; round++) {
            columns = columns.filter((column) => column.scrollHeight > column.clientHeight)
            columns.forEach((column) => column.querySelectorAll('[data-crew-cubed-fit]').forEach((node) => { node.style.fontSize = Math.max(16, parseFloat(node.style.fontSize) * 0.92) + 'px' }))
        }
    }

    // Rerun's original of a template we copied into our library (docs/crew-cubed/own-library.md) is hidden
    // wherever the library shows it: its tile (the Crew Members view shows tiles too) and its use case rows.
    // Our copy has a slug of its own, so it stays.
    function copiedOriginal(node) {
        const key = Object.keys(node).find((name) => name.startsWith('__reactFiber$'))
        let fiber = key ? node[key] : null
        for (let depth = 0; fiber && depth < 8; depth++, fiber = fiber.return) {
            const props = fiber.memoizedProps
            const slug = props?.template?.slug ?? props?.useCase?.template?.slug
            if (typeof slug === 'string') return COPIED_SLUGS.has(slug)
        }
        return false
    }

    function hideCopiedOriginals() {
        if (COPIED_SLUGS.size === 0) return
        // Checked on every pass: React reuses a button for another template when the list changes.
        for (const node of document.querySelectorAll('button, a')) {
            const hidden = node.dataset.crewCubedCopied !== undefined
            if (copiedOriginal(node) === hidden) continue
            if (hidden) {
                delete node.dataset.crewCubedCopied
                node.style.display = ''
            } else {
                node.dataset.crewCubedCopied = ''
                node.style.display = 'none'
            }
        }
    }

    // Over the frame of each card (the grid's and the featured row's) and of a use case's banner, above Rerun's hover board and
    // border beam; the card's own words and button stay Rerun's.
    function drawTemplateCards() {
        hideCopiedOriginals()
        if (!cubePictures) return
        const newStages = []
        const covered = []
        for (const frame of document.querySelectorAll('[class*="aspect-[1200/630]"], .aspect-video')) {
            if (frame.parentElement?.closest('[class*="aspect-[1200/630]"], .aspect-video')) continue
            const template = templateOf(frame)
            if (!template) continue
            let cover = frame.querySelector(':scope > [data-crew-cubed-badge]')
            const drawn = String(template.id) + '|' + template.agents.map((agent) => agent.name + '>' + (agent.look?.image?.url ?? '') + '>' + (agent.connectorSlugs ?? []).join(',')).join('|')
            if (!cover || cover.dataset.crewCubedBadge !== drawn) {
                cover?.remove()
                cover = document.createElement('div')
                cover.dataset.crewCubedBadge = drawn
                cover.setAttribute('aria-hidden', 'true')
                cover.style.cssText = 'position:absolute;inset:0;z-index:' + (frame.matches('.aspect-video') ? 5 : 20) + ';pointer-events:none;overflow:hidden;background:#160f5c'
                cover.appendChild(badge(template, frame))
                frame.appendChild(cover)
                newStages.push(cover.firstElementChild)
            }
            covered.push([frame, cover.firstElementChild])
        }
        // Every size is read before any transform is written: a read after a write lays the page out again,
        // once per card.
        const sizes = covered.map(([frame]) => [frame.clientWidth, frame.clientHeight])
        covered.forEach(([, stage], index) => {
            const [width, height] = sizes[index]
            const scale = Math.min(width / STAGE_W, height / STAGE_H)
            const transform = 'translate(' + (width - STAGE_W * scale) / 2 + 'px, ' + (height - STAGE_H * scale) / 2 + 'px) scale(' + scale + ')'
            if (stage.style.transform !== transform) stage.style.transform = transform
        })
        fitWords(newStages)
    }
`
}
