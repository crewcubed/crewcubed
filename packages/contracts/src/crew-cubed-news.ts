// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The "What's new" announcements in our words and with our cubes (docs/crew-cubed/whats-new.md). The hub writes them once
// for every brand: they say coworker, Box and Chief of Staff, and their pictures show Rerun's own faces and screens.
// The desktop writes these two functions into the hosted page as text: each reads nothing outside itself.

// English announcements only: in another language the hub's own translation stays, with our name in it.
export function newsWords(text: string, english = true): string {
    const named = text.replace(/\bRerun\b/g, 'Crew Cubed')
    if (!english) return named
    return named
        .replace(/\b(?:([Yy]our|[Tt]he) )?Chief of Staff\b/g, 'Chief')
        .replace(/\b[Cc]o-?worker(s?)\b/g, 'Crew Member$1')
        .replace(/\bBox(es)?\b(\.(?!\w))?/g, (_whole, plural?: string) => (plural ? 'Depts.' : 'Dept.'))
}

export type NewsCubes = readonly [front: string, left: string, right: string]

// Who stands in the picture of an announcement: the first line whose words are in its title, else in its text.
export function newsCubes(title: string, body: string): NewsCubes {
    const casts: readonly [RegExp, NewsCubes][] = [
        [/telegram|slack|whatsapp|messenger|facebook|instagram|linkedin|\bcomments?\b/i, ['Faye', 'Chase', 'Milo']],
        [/\bcalls?\b|\bvoices?\b|\baloud\b|microphone|\bphones?\b/i, ['Chase', 'Roger', 'Faye']],
        [/e-?mails?\b|inbox/i, ['Milo', 'Faye', 'Holly']],
        [/diagram|\bbrain\b|knowledge|\bpages?\b|\bdocs?\b/i, ['Page', 'Sparky', 'Atlas']],
        [/language|translat/i, ['Atlas', 'Faye', 'Quinn']],
        [/\baccess\b|\broles?\b|permission|approv|\bOK\b|two-step|secur|protect/i, ['Haven', 'Bolt', 'Judd']],
        [/\baccounts?\b|vault|password|\bkeys?\b/i, ['Haven', 'Bolt', 'Winston']],
        [/\bdisk\b|storage|machine|\bfiles?\b|\bfaster\b|\bspeed\b/i, ['Gizmo', 'Stanley', 'Sprocket']],
        [/schedule|calendar|routine|reminder|\btime\b/i, ['Holly', 'Tempo', 'Ellie']],
        [/video|picture|image|photo|design/i, ['Poppy', 'Hue', 'Quinn']],
        [/billing|\bcredits?\b|\bplans?\b|\bcosts?\b|\bprices?\b/i, ['Penny', 'Leo', 'Goldie']],
        [/computer|browser|\bapps?\b|desktop/i, ['Grace', 'Ellie', 'Gizmo']],
        [/co-?worker|crew member|template|\bteam/i, ['Chief', 'Grace', 'Winston']],
    ]
    const cast = casts.find(([words]) => words.test(title)) ?? casts.find(([words]) => words.test(body))
    return cast ? cast[1] : ['Chief', 'Sunny', 'Stella']
}
