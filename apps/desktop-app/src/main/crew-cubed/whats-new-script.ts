// [CREW-CUBED] What's new (docs/crew-cubed/whats-new.md). Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not
// part of Rerun.
//
// The hub's announcements, in its dialog and on the card that waits in a corner, are Rerun's own: their text says
// coworker, Box and Rerun, their pictures show Rerun's faces, and "See all updates" opens Rerun's changelog. Jason,
// 2026-12-17: Rerun is seen nowhere; 2026-12-30: our words, our images, our cubes. Runs inside hostedPageScript's
// function, after homeWordsScript (say), templateCardsScript (cubePictures) and portraitCubesScript (propsUp);
// drawWhatsNew() is called on every update.
import { CUBE_NAMES, newsCubes, newsWords } from '@rerun/contracts'

export const NEWS_SCENE_ATTRIBUTE = 'data-crew-cubed-news'

const SCENE = `[${NEWS_SCENE_ATTRIBUTE}]`

export const WHATS_NEW_CSS = [
    // Theirs never shows, not even while the dialog slides from one announcement to the next.
    `:is([data-crew-cubed-newsroom], [role="dialog"]:has(a[href$="/changelog"]) .order-first) img:not(${SCENE} img) { display: none !important }`,
    `${SCENE} { position: absolute; inset: 0; z-index: 1; overflow: hidden; container-type: size; background: radial-gradient(circle at 50% 40%, #3a34d6 0%, #1a1770 48%, #0b0a35 100%) }`,
    `${SCENE} img { position: absolute; width: var(--size); height: var(--size); object-fit: contain; filter: drop-shadow(0 14px 16px rgba(4, 3, 30, 0.45)); animation: crew-cubed-bob 3.6s ease-in-out infinite }`,
    `${SCENE} img:nth-of-type(1) { --size: 46cqmin; left: 3cqw; bottom: calc(50cqh - 14cqmin); animation-delay: 0.5s }`,
    `${SCENE} img:nth-of-type(2) { --size: 46cqmin; right: 3cqw; bottom: calc(50cqh - 14cqmin); animation-delay: 1.1s }`,
    `${SCENE} img:nth-of-type(3) { --size: 64cqmin; left: calc(50% - 32cqmin); bottom: calc(50cqh - 38cqmin) }`,
    `@media (prefers-reduced-motion: reduce) { ${SCENE} img { animation: none } }`,
].join(' ')

export function whatsNewScript(): string {
    return `
    const newsWords = ${newsWords.toString()}
    const newsCubes = ${newsCubes.toString()}
    const NEWS_CUBE_NAMES = ${JSON.stringify(CUBE_NAMES)}
    const inHome = () => window.__crewCubedLeadKind === 'butler'

    function sayNews(root) {
        const english = document.documentElement.lang.startsWith('en') || !document.documentElement.lang
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        const nodes = []
        for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node)
        for (const [index, node] of nodes.entries()) {
            const text = node.nodeValue
            let words = newsWords(text, english)
            // "a whole <b>Box</b>.": the full stop that ends the sentence already follows.
            if (words !== text && nodes[index + 1]?.nodeValue.startsWith('.')) words = words.replace(/\\b(Depts?)\\.$/, inHome() ? (_whole, word) => word.replace('Dept', 'Wing') : '$1')
            if (inHome()) words = words.replace(/\\bChief\\b/g, 'Butler')
            if (words !== text) say(node, words, () => node.nodeValue, (said) => { node.nodeValue = said })
        }
    }

    function drawNewsScene(frame, title, body) {
        const cast = newsCubes(title, body).map((name) => (inHome() && name === 'Chief' ? 'Butler' : name))
        const drawn = cubePictures ? cast.join() : ''
        let scene = [...frame.children].find((child) => child.matches('${SCENE}'))
        if (scene && scene.getAttribute('${NEWS_SCENE_ATTRIBUTE}') === drawn) return
        if (!scene) {
            scene = document.createElement('div')
            scene.setAttribute('aria-hidden', 'true')
            frame.appendChild(scene)
        }
        scene.setAttribute('${NEWS_SCENE_ATTRIBUTE}', drawn)
        const [front, left, right] = cast.map((name) => cubePictures?.[NEWS_CUBE_NAMES.indexOf(name)])
        scene.replaceChildren(...[left, right, front].filter(Boolean).map((src) => Object.assign(document.createElement('img'), { src, alt: '' })))
    }

    const isNews = (props) => Array.isArray(props.entries) && typeof props.entries[0]?.bodyMd === 'string'

    function drawWhatsNew() {
        for (const link of document.querySelectorAll('[role="dialog"] a[href$="/changelog"]')) {
            if (link.style.display !== 'none') link.style.display = 'none'
            const dialog = link.closest('[role="dialog"]')
            dialog.dataset.crewCubedNewsroom = ''
            sayNews(dialog)
            // While one announcement leaves and the next comes in, both titles stand: the last is the one coming.
            const title = [...dialog.querySelectorAll('h2')].at(-1)
            const frame = dialog.querySelector('.order-first')
            if (frame && title) drawNewsScene(frame, title.textContent, title.parentElement.textContent)
        }
        // The card in the corner: its picture, if it has one, sits in a 16:9 frame over its title.
        for (const card of document.querySelectorAll('.shadow-2xl > button.w-full')) {
            const news = propsUp(card, isNews)
            if (!news) continue
            card.dataset.crewCubedNewsroom = ''
            sayNews(card)
            const frame = card.querySelector('span.aspect-video')
            if (!frame) continue
            if (getComputedStyle(frame).position === 'static') frame.style.position = 'relative'
            drawNewsScene(frame, news.entries[0].title, news.entries[0].bodyMd)
        }
    }
`
}
