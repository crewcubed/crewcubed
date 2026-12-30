// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Dept. is a Wing in a Personal workspace, on the hosted page too (docs/crew-cubed/crew-home-plan.md). Only the texts we
// renamed or drew ourselves go through say(), so nothing a person wrote changes. Who leads the workspace is learnt after
// the page is drawn, and changes when another workspace is opened: what was said is kept, and said again then.
import { wingWords } from '@rerun/contracts'

const KEPT = 1500

export function homeWordsScript(): string {
    return `
    const wingWords = ${wingWords.toString()}
    const said = (text) => (window.__crewCubedLeadKind === 'butler' ? wingWords(text) : text)
    let kept = []
    function say(node, text, read, write) {
        if (/\\bDepts?\\./.test(text)) {
            if (kept.length > ${KEPT}) kept = kept.filter((each) => each.node.isConnected)
            kept.push({ node, text, read, write })
        }
        if (read() !== said(text)) write(said(text))
    }
    let saidFor = window.__crewCubedLeadKind
    function sayAgain() {
        if (saidFor === window.__crewCubedLeadKind) return
        saidFor = window.__crewCubedLeadKind
        kept = kept.filter((each) => each.node.isConnected)
        // The page may have written something else there meanwhile: that stays.
        for (const { text, read, write } of kept) if ([text, wingWords(text)].includes(read()) && read() !== said(text)) write(said(text))
    }
`
}
