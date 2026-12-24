// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What Chief says in the hosted chat reads in our words (packages/contracts/src/crew-cubed-chief-words.ts).
// Only the answers of Chief and of Rerun's built-in one change: never what a person wrote, another Crew Member's
// answer, code, a link's address or a quote. Runs inside hostedPageScript's function, after recentListScript: it
// reads `chief`, fiberOf and propOf.
import { COWORKER_WORD } from '@rerun/contracts'

export function chiefWordsScript(): string {
    return `
    const COWORKER_WORD = new RegExp(${JSON.stringify(COWORKER_WORD)}, 'g')
    const CHIEF_ANSWER = '[data-bubble-frame]'
    function saidByChief(answer) {
        if (!fiberOf(answer)) return false
        const agentId = propOf(answer, 'agentId')
        return !agentId || agentId === 'foreman' || agentId === 'chief-of-staff' || agentId === chief?.id
    }
    function chiefText(node) {
        const text = node.nodeValue
        if (!text || !text.toLowerCase().includes('worker')) return
        const answer = node.parentElement?.closest?.(CHIEF_ANSWER)
        if (!answer || node.parentElement.closest('code, pre, blockquote') || !saidByChief(answer)) return
        const said = text.replace(COWORKER_WORD, (whole, word, plural) => 'Crew Member' + plural)
        if (said !== text) node.nodeValue = said
    }
    // Who Chief is can be learnt after his answers are drawn.
    function chiefAnswers() {
        for (const answer of document.querySelectorAll(CHIEF_ANSWER)) {
            const walker = document.createTreeWalker(answer, NodeFilter.SHOW_TEXT)
            for (let node = walker.nextNode(); node; node = walker.nextNode()) chiefText(node)
        }
    }
`
}
