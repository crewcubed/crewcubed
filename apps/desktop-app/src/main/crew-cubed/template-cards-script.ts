import { CUBE_WORDS_BY_INDEX, cubesForNames, toolsSaying } from '@rerun/contracts'
import { blocksStrings } from '../../shared/crew-blocks/strings'

// [CREW-CUBED] Template cards (docs/crew-cubed/template-cards.md). The part of the hosted page script
// that draws the Crew badge over each template card of the library: the template's cubes, its name,
// its tools and a saying. Runs inside hostedPageScript's function, which calls drawTemplateCards() on
// every update; the cube pictures come from the main process (hosted-page.ts, cubes.ts).
export function templateCardsScript(): string {
    return `
    const CUBE_WORDS = ${JSON.stringify(CUBE_WORDS_BY_INDEX)}
    const cubesForNames = ${cubesForNames.toString()}
    const toolsSaying = ${toolsSaying.toString()}
    const EYEBROW = ${JSON.stringify(blocksStrings('en').templateEyebrow)}
    const CORE_CREW = ${JSON.stringify(blocksStrings('en').coreCrew)}
    const CORE_CREW_EYEBROW = ${JSON.stringify(blocksStrings('en').coreCrewEyebrow)}
    const STAGE_W = 1200, STAGE_H = 630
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
        const core = template.title.startsWith(CORE_CREW + ' · ')
        stage.appendChild(part('div', 'left:620px;top:120px;color:rgba(255,255,255,.7);font-size:22px;font-weight:600;letter-spacing:.14em;text-transform:uppercase', core ? CORE_CREW_EYEBROW : EYEBROW))
        const heading = names.length === 1 ? names[0] : core ? template.title.slice(CORE_CREW.length + 3) : template.title
        stage.appendChild(part('div', 'left:620px;top:' + (heading.length > 12 ? 172 : 158) + 'px;width:540px;color:#fff;font-size:' + (heading.length > 12 ? 56 : 72) + 'px;font-weight:800;letter-spacing:-.02em;line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', heading))
        const line = one ? (template.tagline || template.title) : several ? (template.tagline || names.join(', ')) : names.join(', ')
        const lines = part('div', 'left:622px;width:540px;color:rgba(255,255,255,.82);font-size:26px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', line)
        stage.appendChild(lines)
        const logos = toolsPerWorker ? [] : [...(frame.parentElement?.querySelectorAll('[aria-label] > img[title], [aria-label] > span[title]') ?? [])].slice(0, 4)
        logos.forEach((logo, index) => {
            const tile = part('div', 'left:' + (620 + index * 118) + 'px;top:340px;width:96px;height:96px;border-radius:26px;background:#fff;box-shadow:0 10px 0 rgba(0,0,0,.18), 0 18px 30px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;color:#3b2fd9;transform:rotate(' + TILTS[index] + 'deg)')
            const copy = logo.cloneNode(true)
            copy.removeAttribute('title')
            copy.removeAttribute('class')
            copy.style.cssText = 'width:54px;height:54px;object-fit:contain;display:flex;align-items:center;justify-content:center'
            copy.querySelector('svg')?.setAttribute('style', 'width:54px;height:54px')
            tile.appendChild(copy)
            stage.appendChild(tile)
        })
        const tops = logos.length ? [252, 480] : [252, 330]
        lines.style.top = tops[0] + 'px'
        const saying = toolsSaying(template.title, template.connectors.map((connector) => connector.name))
        if (saying) stage.appendChild(part('div', 'left:620px;top:' + tops[1] + 'px;width:540px;color:rgba(255,255,255,.6);font-size:20px;font-weight:600;line-height:1.3;max-height:52px;overflow:hidden', saying))
        return stage
    }

    // Over the frame of each card (the grid's and the featured row's) and of a use case's banner, above Rerun's hover board and
    // border beam; the card's own words and button stay Rerun's.
    function drawTemplateCards() {
        if (!cubePictures) return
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
            }
            const stage = cover.firstElementChild
            const scale = Math.min(frame.clientWidth / STAGE_W, frame.clientHeight / STAGE_H)
            const left = (frame.clientWidth - STAGE_W * scale) / 2
            const top = (frame.clientHeight - STAGE_H * scale) / 2
            stage.style.transform = 'translate(' + left + 'px, ' + top + 'px) scale(' + scale + ')'
        }
    }
`
}
