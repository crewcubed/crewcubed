import { describe, expect, it } from 'vitest'

import { LINEAR_BUDGET_MS, elapsedMs } from '../test/time-budget'
import { decodeEntities, htmlToText, stripHtml } from './html-text.js'

const PRODUCT = '<p>Coussin <strong>anti-chute</strong>&nbsp;pour b&eacute;b&eacute;</p><ul><li>Doux</li><li>L&#233;ger &amp; lavable</li></ul><script>track()</script>'

describe('htmlToText', () => {
    it('drops the head, the styles and the scripts in any case, and reads each list item on its line', () => {
        expect(htmlToText('<HEAD><title>t</title></head><p>Hi</p><Style x>p{}</STYLE><ul><li class=a>One<li>Two</ul><script>x')).toBe('Hi\n\n- One\n- Two\nx')
    })

    it('keeps paragraphs and list items on their own lines, without scripts', () => {
        expect(htmlToText(PRODUCT)).toBe('Coussin anti-chute pour bébé\n\n- Doux\n- Léger & lavable')
        expect(htmlToText('<style>.a{}</style><div>One</div><div>Two</div>\n\n\n<p>Three</p>')).toBe('One\nTwo\n\nThree')
        expect(htmlToText('<br>line<br/>break')).toBe('line\nbreak')
    })

    it('reads a whole mail template: no head, a row per line, its cells apart', () => {
        const template = '<html><head><title>Status</title><style>td{}</style></head><body><header><h1>All sites up</h1></header><table><tr><td>acme.com</td><td>&#10003; up</td></tr><tr><td>shop.acme.com</td><td>&#10003; up</td></tr></table></body></html>'
        expect(htmlToText(template)).toBe('All sites up\nacme.com ✓ up\nshop.acme.com ✓ up')
    })

    it('spells out the address of a web link when asked', () => {
        const html = '<p>Down. <a href="https://status.acme.com/i/42?a=1&amp;b=2"><b>See the incident</b></a></p><p><a href="https://acme.com">https://acme.com</a> <a href="mailto:ops@acme.com">Write to us</a></p>'
        expect(htmlToText(html, { links: true })).toBe('Down. See the incident (https://status.acme.com/i/42?a=1&b=2)\nhttps://acme.com Write to us')
        expect(htmlToText(html)).toBe('Down. See the incident\nhttps://acme.com Write to us')
    })

    it('joins the text around an inline tag', () => {
        expect(htmlToText('a<b>c</b>d')).toBe('acd')
    })

    it('reads on past an element that is never closed', () => {
        expect(htmlToText('<p>One</p><style>.a{}<p>Two</p>')).toBe('One\n.a{}Two')
        expect(htmlToText('<a href="https://acme.com">Acme <p>Next</p>', { links: true })).toBe('Acme Next')
        expect(htmlToText('<a name="top">Top</a> <a href="https://acme.com">Acme</a>', { links: true })).toBe('Top Acme (https://acme.com)')
    })

    it('reads a link from the first href of its tag that is closed, up to the first </a>', () => {
        expect(htmlToText(`<A class="x" HREF = 'https://acme.com/a'>Docs</A> and <a href="https://acme.com/b">More</a>`, { links: true })).toBe('Docs (https://acme.com/a) and More (https://acme.com/b)')
        expect(htmlToText('<a title="t" href="https://acme.com/x>y">Go</a>', { links: true })).toBe('Go (https://acme.com/x>y)')
        expect(htmlToText('<a xhref="https://no.test" href="https://acme.com">Go</a>', { links: true })).toBe('Go (https://acme.com)')
        expect(htmlToText('<a href="https://acme.com">Go', { links: true })).toBe('Go')
        expect(htmlToText('<a>x</a> <a href="https://acme.com">Go</a>', { links: true })).toBe('x Go (https://acme.com)')
    })

    it('keeps a lone < and an empty <> as text', () => {
        expect(htmlToText('1 < 2')).toBe('1 < 2')
        expect(htmlToText('a <> b <i>c</i>')).toBe('a <> b c')
        expect(htmlToText('a <<b>c')).toBe('a c')
    })
})

// Sizes that take a reading which is not linear one to seven seconds, yet still let it end.
describe('reads in linear time', () => {
    it.each([
        ['a run of <', () => htmlToText('<'.repeat(60_000))],
        ['a run of <li', () => htmlToText('<li'.repeat(20_000))],
        ['a run of <style> never closed', () => htmlToText('<style>'.repeat(30_000))],
        ['a run of links never closed', () => htmlToText('<a href="x">'.repeat(1_500), { links: true })],
        ['a run of link openings', () => htmlToText('<a href="'.repeat(220), { links: true })],
        ['a run of < to flatten', () => stripHtml('<'.repeat(60_000))],
        ['a run of <script> never closed', () => stripHtml('<script>'.repeat(25_000))],
    ])('%s', (_name, read) => {
        const started = performance.now()
        read()
        expect(performance.now() - started).toBeLessThan(250)
    })
})

// A page or a mail reaches these readers whole: each reads it in one pass, whatever it holds.
describe('html readers read long text in one pass', () => {
    const SIZE = 100_000
    const rep = (pattern: string, length: number) => pattern.repeat(Math.ceil(length / pattern.length)).slice(0, length)
    const cases: [string, () => unknown][] = [
        ['htmlToText on a run of unclosed tags', () => htmlToText(rep('<', SIZE))],
        ['htmlToText on links that never close', () => htmlToText(rep('<a href="x">', SIZE), { links: true })],
        ['htmlToText on opening tags without an end', () => htmlToText(rep('<a ', SIZE) + 'href="https://acme.com"', { links: true })],
        ['stripHtml on a run of unclosed tags', () => stripHtml(rep('<', SIZE))],
        ['htmlToText on scripts that never close', () => htmlToText(rep('<script>', SIZE))],
        ['htmlToText on list items without an end', () => htmlToText(rep('<li', SIZE))],
        ['htmlToText on a style opening that never ends', () => htmlToText(rep('<style', SIZE))],
        ['stripHtml on scripts that never close', () => stripHtml(rep('<script', SIZE))],
        ['stripHtml on styles that never close', () => stripHtml(rep('<style>', SIZE))],
    ]
    for (const [name, run] of cases) {
        it(name, () => {
            expect(elapsedMs(run)).toBeLessThan(LINEAR_BUDGET_MS)
        })
    }
})

describe('stripHtml', () => {
    it('flattens everything onto one line and leaves the entities as written', () => {
        expect(stripHtml(PRODUCT)).toBe('Coussin anti-chute &nbsp;pour b&eacute;b&eacute; Doux L&#233;ger &amp; lavable')
        expect(stripHtml('a<b>c</b>d')).toBe('a c d')
        expect(stripHtml('<SCRIPT type="x">bad()</SCRIPT>ok')).toBe('ok')
        expect(stripHtml('<style>a{}</style>b<script>c</script>d<script>e')).toBe('bd e')
        expect(stripHtml('  spaced\t\ttext  ')).toBe('spaced text')
    })
})

describe('decodeEntities', () => {
    it('decodes the common named entities, French accents included', () => {
        expect(decodeEntities('Tom &amp; Jerry &lt;3 &quot;quoted&quot; &apos;x&apos; &#39;y&#39;')).toBe(`Tom & Jerry <3 "quoted" 'x' 'y'`)
        expect(decodeEntities('&rsquo;Caf&eacute;&hellip; &mdash; &euro;5')).toBe('’Café… — €5')
    })

    it('decodes once, and leaves an unknown entity as written', () => {
        expect(decodeEntities('&amp;lt; &unknown; &AMP;')).toBe('&lt; &unknown; &')
    })

    it('leaves a code point it cannot write as written instead of throwing', () => {
        expect(decodeEntities('&#x1F600; &#128512; &#0; &#x110000; &#99999999;')).toBe('😀 😀 &#0; &#x110000; &#99999999;')
    })
})
