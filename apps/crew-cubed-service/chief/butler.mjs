// [CREW-CUBED] Butler's rules, written from Chief's (docs/crew-cubed/crew-home-plan.md): the lead of a Personal workspace follows
// the same rules with the words of a home, and three parts of his own (butler-parts.md). Every swap must find its words, so a
// change to Chief's rules that Butler's cannot follow stops the build instead of shipping half a sentence.
const part = (parts, name) => {
    const found = parts.match(new RegExp(`<!-- part: ${name} -->\\n([\\s\\S]*?)(?=<!-- part: |$)`))
    if (!found) throw new Error(`butler-parts.md has no part ${name}`)
    return found[1]
}

const phrase = words => new RegExp(words.trim().split(/\s+/).map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'g')

function swap(text, from, to) {
    const pattern = from instanceof RegExp ? from : phrase(from)
    if (!pattern.test(text)) throw new Error(`Butler's rules: Chief's no longer say "${from}"`)
    pattern.lastIndex = 0
    return text.replace(pattern, to)
}

function between(text, from, until, replacement) {
    const start = text.indexOf(from)
    const end = text.indexOf(until)
    if (start < 0 || end <= start) throw new Error(`Butler's rules: Chief's have no part from "${from}" to "${until}"`)
    return `${text.slice(0, start)}${replacement}${text.slice(end)}`
}

// `chiefBlock`: Chief's whole block with its markers. Answers Butler's body, without markers.
// A Dept. is a Wing in a home (packages/contracts/src/crew-cubed-home-words.ts wingWords, the same rule, a line at a
// time): "Dept." carries its own full stop, so the stop stays only where a sentence ends there.
function wingLine(line) {
    return line.replace(/\bDept(s?)\./g, (match, plural, at) => {
        const after = line.slice(at + match.length)
        const ends = /^[*_"”’)]*\s*$/.test(after) ? line.trim().split(/\s+/).length >= 4 : /^[*_"”’)]*\s+[A-Z]/.test(after)
        return `Wing${plural}${ends ? '.' : ''}`
    })
}

export function butlerBody(chiefBlock, parts) {
    let text = chiefBlock.replace(/^<!-- crew-cubed:rules v\d+ -->\n/, '').replace(/<!-- \/crew-cubed:rules -->$/, '')
    text = between(text, '# Chief\n', '## How the workspace is put together', part(parts, 'intro'))
    text = between(text, '## Setting up a business', '## The Morning Brief', part(parts, 'setting-up'))
    if (!text.includes('## How you work')) throw new Error("Butler's rules: Chief's have no part \"How you work\"")
    text = text.replace('## How you work', `${part(parts, 'home-rules')}## How you work`)
    const swaps = [
        ['a department, a client or a project', 'a part of home life, such as the kitchen, money or a trip'],
        ['for one trade', 'for one part of home life'],
        ['hearing their trade is no request', 'hearing what they need is no request'],
        ['Setting up a business', 'Setting up a home'],
        ['read what the Brain says about the company, and its website if they give you one', 'read what the Brain says about the home'],
        ['"launch our spring promo"', '"plan the family trip"'],
        ['The company Brain', 'The home Brain'],
        ['this company', 'this home'],
        ['the company', 'the home'],
        ['Crew HQ', 'Home Base'],
        ['Core Crew', 'Home Crew'],
        [/\bChief\b(?! of Staff)/g, 'Butler'],
    ]
    for (const [from, to] of swaps) text = swap(text, from, to)
    text = text.split('\n').map(wingLine).join('\n')
    // What is left of Chief's own words, outside Butler's three parts and the lines that list words.
    let rest = text
    for (const name of ['intro', 'home-rules', 'setting-up']) rest = rest.replace(part(parts, name), '')
    const stray = rest.split('\n').find(line => !line.includes('<!-- words:allow -->') && /\b(business|company|trade|Chief(?! of Staff))\b/.test(line))
    if (stray) throw new Error(`Butler's rules still say a word of Chief's: ${stray.trim()}`)
    return text
}

// The App Guide for a home (skills/crew-cubed-app-guide.md): the same help for the same apps, in its words.
export function butlerGuide(markdown) {
    let text = markdown
    const swaps = [
        ['Ready-made teams for a trade are', 'Ready-made teams for a part of home life are'],
        ["such as your company's", "such as your family's"],
        ['tell Chief what your business does and ask him', 'tell Chief about your home and ask him'],
        ['for your trade and the Crew Members it lacks', 'for what you need and the Crew Members it lacks'],
        ['Your workspace drawn as an office building', 'Your home drawn as a building'],
        ['Crew HQ', 'Home Base'],
        ['Core Crew', 'Home Crew'],
        [/\bChief\b(?! of Staff)/g, 'Butler'],
    ]
    for (const [from, to] of swaps) text = swap(text, from, to)
    text = text.split('\n').map(wingLine).join('\n')
    const stray = text.split('\n').find(line => /\b(business|trade|Chief)\b|\bDepts?\./.test(line))
    if (stray) throw new Error(`Butler's guide still says a word of Chief's: ${stray.trim()}`)
    return text
}

export const butlerBlock = (body, version) => `<!-- crew-cubed:butler-rules v${version} -->\n${body}<!-- /crew-cubed:butler-rules -->`
