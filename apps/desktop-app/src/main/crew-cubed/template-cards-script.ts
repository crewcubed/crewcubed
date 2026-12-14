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
    const SPOTS = { 1: [[160, 40, 340]], 2: [[60, 120, 270], [260, 60, 300]], 3: [[20, 170, 230], [330, 170, 230], [150, 70, 280]], 4: [[60, 50, 220], [300, 50, 220], [0, 240, 240], [330, 240, 240]] }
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
        const spots = SPOTS[Math.max(1, shown.length)]
        ;(shown.length ? shown : [template.title]).forEach((name, index) => {
            const [x, y, width] = spots[index]
            const img = part('img', 'left:' + x + 'px;top:' + y + 'px;width:' + width + 'px;filter:drop-shadow(0 22px 24px rgba(0,0,0,.45))')
            img.alt = ''
            img.dataset.crewCubedCube = ''
            const cube = cubes[name] ?? cubesForNames([name], CUBE_WORDS)[name]
            const src = pictures.get(name) ?? cubePictures[cube]
            if (!src) return
            img.src = src
            stage.appendChild(img)
        })
        if (names.length > 4) stage.appendChild(part('div', 'left:250px;top:470px;color:#fff;font-size:34px;font-weight:800', '+' + (names.length - 4)))
        const one = names.length <= 1
        // A Core Crew is titled 'Core Crew · <trade>': the eyebrow says Core Crew, the heading the trade.
        const core = template.title.startsWith(CORE_CREW + ' · ')
        stage.appendChild(part('div', 'left:620px;top:120px;color:rgba(255,255,255,.7);font-size:22px;font-weight:600;letter-spacing:.14em;text-transform:uppercase', core ? CORE_CREW_EYEBROW : EYEBROW))
        const heading = names.length === 1 ? names[0] : core ? template.title.slice(CORE_CREW.length + 3) : template.title
        stage.appendChild(part('div', 'left:620px;top:' + (heading.length > 12 ? 172 : 158) + 'px;width:540px;color:#fff;font-size:' + (heading.length > 12 ? 56 : 72) + 'px;font-weight:800;letter-spacing:-.02em;line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', heading))
        const line = one ? (template.tagline || template.title) : names.join(', ')
        const lines = part('div', 'left:622px;width:540px;color:rgba(255,255,255,.82);font-size:26px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', line)
        stage.appendChild(lines)
        const logos = [...(frame.parentElement?.querySelectorAll('[aria-label] > img[title], [aria-label] > span[title]') ?? [])].slice(0, 4)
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

    // Over the frame of each card (the grid's and the featured row's), above Rerun's hover board and
    // border beam; the card's own words and button stay Rerun's.
    function drawTemplateCards() {
        if (!cubePictures) return
        for (const frame of document.querySelectorAll('[class*="aspect-[1200/630]"]')) {
            if (frame.parentElement?.closest('[class*="aspect-[1200/630]"]')) continue
            const template = templateOf(frame)
            if (!template) continue
            let cover = frame.querySelector(':scope > [data-crew-cubed-badge]')
            const drawn = String(template.id) + '|' + template.agents.map((agent) => agent.name + '>' + (agent.look?.image?.url ?? '')).join('|')
            if (!cover || cover.dataset.crewCubedBadge !== drawn) {
                cover?.remove()
                cover = document.createElement('div')
                cover.dataset.crewCubedBadge = drawn
                cover.setAttribute('aria-hidden', 'true')
                cover.style.cssText = 'position:absolute;inset:0;z-index:20;pointer-events:none;overflow:hidden;background:#160f5c'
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
