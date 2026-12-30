// [CREW-CUBED] The hub's "What's new" speaks our words, shows our cubes, and never names Rerun nor links to its
// changelog (Jason, 2026-12-17 and 2026-12-30).
// @vitest-environment jsdom
import { CUBE_NAMES } from '@rerun/contracts'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { homeWordsScript } from '../src/main/crew-cubed/home-words-script'
import { NEWS_SCENE_ATTRIBUTE, whatsNewScript } from '../src/main/crew-cubed/whats-new-script'

const pictures = CUBE_NAMES.map((name) => `data:image/png;${name}`)
const entry = { title: 'Name each account, give it to a whole Box', bodyMd: 'Each coworker has it.' }

function script(card: unknown = null) {
    const propsUp = (_node: Element, test: (props: object) => boolean) => (card && test(card) ? card : null)
    return new Function('cubePictures', 'propsUp', `${homeWordsScript()}\n${whatsNewScript()}; return drawWhatsNew`)(pictures, propsUp) as () => void
}

const dialog = (title = entry.title) =>
    `<div role="dialog" id="news"><div class="relative order-first"><img src="https://hub/theirs.png"></div><div><p>What's new</p><h2>${title}</h2><p id="text">Runs on the plan cost no Rerun credit. Each <b>coworker</b> of a <b>Box</b>.</p></div><a id="all" href="https://app.crewcubed.com/changelog">See all updates</a></div>`
const cast = (root: ParentNode = document) => [...root.querySelectorAll<HTMLImageElement>(`[${NEWS_SCENE_ATTRIBUTE}] img`)].map((img) => img.src.split(';')[1])

afterEach(() => void Reflect.deleteProperty(window, '__crewCubedLeadKind'))

describe("What's new", () => {
    it('says our words and hides the link to the changelog, in that dialog only', () => {
        document.body.innerHTML = '<p id="chat">I used Rerun before</p>' + dialog() + '<div role="dialog"><p id="other">Rerun</p></div>'
        const draw = script()
        draw()
        draw()
        expect(document.querySelector('h2')!.textContent).toBe('Name each account, give it to a whole Dept.')
        expect(document.getElementById('text')!.textContent).toBe('Runs on the plan cost no Crew Cubed credit. Each Crew Member of a Dept.')
        expect(document.getElementById('all')!.style.display).toBe('none')
        expect(document.getElementById('chat')!.textContent).toBe('I used Rerun before')
        expect(document.getElementById('other')!.textContent).toBe('Rerun')
    })

    it('stands our cubes in the place of the picture, once, and others for the next announcement', () => {
        document.body.innerHTML = dialog()
        const draw = script()
        draw()
        draw()
        expect(cast()).toEqual(['Bolt', 'Winston', 'Haven'])
        document.querySelector('h2')!.textContent = 'Diagrams in the Brain'
        draw()
        expect(cast()).toEqual(['Sparky', 'Atlas', 'Page'])
    })

    it('says Butler and Wing in a Personal workspace, and shows Butler', () => {
        Object.assign(window, { __crewCubedLeadKind: 'butler' })
        document.body.innerHTML = dialog('The Chief of Staff and coworkers of a Box in one place')
        script()()
        expect(document.querySelector('h2')!.textContent).toBe('Butler and Crew Members of a Wing in one place')
        expect(cast().at(-1)).toBe('Butler')
    })

    it('does the same on the card in the corner, and leaves every other card alone', () => {
        const card = `<div class="shadow-2xl"><button class="block w-full"><span class="block aspect-video"><img></span><span id="title">${entry.title}</span></button></div>`
        document.body.innerHTML = card
        script({ entries: [entry] })()
        expect(document.getElementById('title')!.textContent).toBe('Name each account, give it to a whole Dept.')
        expect(cast()).toEqual(['Bolt', 'Winston', 'Haven'])
        document.body.innerHTML = card
        document.querySelector('.aspect-video')!.remove()
        script({ entries: [entry] })()
        expect(document.getElementById('title')!.textContent).toBe('Name each account, give it to a whole Dept.')
        document.body.innerHTML = card
        script({ entries: [{ title: 'A referral' }] })()
        expect(cast()).toEqual([])
    })
})

describe("Rerun's markup What's new relies on", () => {
    const source = (path: string) => readFileSync(join(__dirname, '../../ui/components', path), 'utf8')

    it('the frame of the picture, the title and the card', () => {
        expect(source('changelog/ChangelogEntryVisual.tsx')).toMatch(/className="relative order-first /)
        expect(source('changelog/ChangelogEntrySlide.tsx')).toMatch(/<DialogTitle /)
        expect(source('changelog/WhatsNewCorner.tsx')).toMatch(/<span className="block aspect-video /)
        expect(source('layout/CornerCard.tsx')).toMatch(/shadow-2xl">\s*<button type="button" onClick=\{onOpen\} className="block w-full /)
        expect(source('changelog/WhatsNewCorner.tsx')).toMatch(/entries: ChangelogEntryView\[\]/)
    })
})
