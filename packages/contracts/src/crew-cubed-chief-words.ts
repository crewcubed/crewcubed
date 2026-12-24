// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Chief says "Crew Member" (Jason, 2026-12-24: "we need Chief to speak our language"). Rerun's engine tells every
// agent to say "coworker" to people, and our own rule (chief/soul.md, rule 1) does not always win, so both apps
// correct the word where Chief's own text is drawn. What he says is English or keeps the English word.

// The word alone: not in a handle, a path, a file name or a longer name ("@coworker", "coworkers.csv").
export const COWORKER_WORD = "(?<![\\w@/._-])([Cc]o-?worker)(s?)(?![\\w/_-]|\\.\\w)"

const inOurWords = (text: string) => text.replace(new RegExp(COWORKER_WORD, 'g'), (_whole, _word, plural: string) => `Crew Member${plural}`)

// Left as written in a message: code, a link's address, and a quoted line, which holds somebody else's words or a draft.
const AS_WRITTEN = /(```[\s\S]*?(?:```|(?![\s\S]))|`[^`\n]*`|\]\([^)\n]*\)|https?:\/\/\S+|^[ \t]*>.*$)/m

export function chiefWords(markdown: string): string {
    if (!/co-?worker/i.test(markdown)) return markdown
    return markdown.split(new RegExp(AS_WRITTEN, 'gm')).map((part, index) => (index % 2 ? part : inOurWords(part))).join('')
}
