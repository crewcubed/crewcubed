// [CREW-CUBED] Our own library in the desktop's template library (docs/crew-cubed/own-library.md).
import { describe, expect, it } from 'vitest'
import { ownLibraryTemplates, rewriteTemplateRows } from '../src/main/crew-cubed/library-catalogue'

const template = (id: string, slug: string, category: string, title = slug) => ({ id, slug, title, category, agents: [] as unknown[] })
const COPIES = { 'copy-1': 'hr-manager', 'copy-2': 'ecommerce-starter-pack' }
const UNLISTED = { 'ecommerce-starter-pack': 'ecommerce' }

describe('Own library templates', () => {
    it("drops Rerun's originals and files each copy in its original's category", () => {
        const listed = [template('rerun-1', 'hr-manager', 'productivity'), template('copy-1', 'crewcubed-hr-manager', 'other'), template('ours-1', 'crewcubed-own', 'other')]
        expect(ownLibraryTemplates(listed, COPIES, UNLISTED).map(({ slug, category }) => [slug, category])).toEqual([
            ['crewcubed-hr-manager', 'productivity'],
            ['crewcubed-own', 'other'],
        ])
    })

    it('keeps the Core Crews off every shelf of the library, Other included', () => {
        const listed = [template('core-1', 'core-crew', 'other', 'Core Crew'), template('core-2', 'crewcubed-core-crew-saas', 'other', 'Core Crew · SaaS')]
        expect(ownLibraryTemplates(listed, COPIES, UNLISTED).map(({ category }) => category)).toEqual(['core-crew', 'core-crew'])
    })

    it('files a copy of an unlisted original in its known category', () => {
        expect(ownLibraryTemplates([template('copy-2', 'crewcubed-pack', 'other')], COPIES, UNLISTED)[0]?.category).toBe('ecommerce')
    })
})

describe('Template rows of a server action answer', () => {
    const encode = (text: string) => new TextEncoder().encode(text)
    const textRow = (id: string, text: string) => `${id}:T${encode(text).length.toString(16)},${text}`

    it('rewrites the list of templates and keeps every other byte, text rows included', () => {
        const list = [template('rerun-1', 'hr-manager', 'productivity'), template('copy-1', 'crewcubed-hr-manager', 'other')]
        const answer = `0:{"a":"$@1"}\n${textRow('2', '- Café plans, no line end — ✓')}${textRow('3', 'two\nlines')}1:${JSON.stringify(list)}\n`
        const rewritten = rewriteTemplateRows(encode(answer), (templates) => ownLibraryTemplates(templates, COPIES, UNLISTED))
        const kept = [template('copy-1', 'crewcubed-hr-manager', 'productivity')]
        expect(new TextDecoder().decode(rewritten!)).toBe(`0:{"a":"$@1"}\n${textRow('2', '- Café plans, no line end — ✓')}${textRow('3', 'two\nlines')}1:${JSON.stringify(kept)}\n`)
    })

    it('leaves an answer without templates alone', () => {
        expect(rewriteTemplateRows(encode('0:{"a":"$@1"}\n1:[{"ok":true}]\n'), (templates) => templates)).toBeNull()
    })
})
