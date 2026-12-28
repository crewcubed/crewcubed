// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The page of the small window that asks for a name (name-window.ts): one form and no scripts. Sending the form is a
// navigation the window stops and reads, so the name never leaves the app.
const ANSWER = 'https://name.invalid/'

export type NameQuestion = { message: string; detail: string; label: string; placeholder: string; max: number; submit: string; cancel: string }

const ENTITIES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escaped = (text: string) => text.replace(/[&<>"']/g, char => ENTITIES[char]!)

const STYLE = `:root{color-scheme:light dark}
body{font:13px/1.45 system-ui,sans-serif;margin:0;padding:22px 24px;background:Canvas;color:CanvasText;cursor:default;user-select:none}
h1{font-size:15px;line-height:1.3;margin:0 0 8px}
p{margin:0 0 16px;opacity:.8}
label{display:block;font-weight:600;margin-bottom:6px}
input{box-sizing:border-box;width:100%;font:inherit;padding:7px 9px;border:1px solid GrayText;border-radius:7px;background:Field;color:FieldText}
div{display:flex;flex-direction:row-reverse;gap:8px;margin-top:18px}
button{font:inherit;padding:6px 16px;border-radius:7px;border:1px solid GrayText;background:ButtonFace;color:ButtonText}
button.go{background:AccentColor;color:AccentColorText;border-color:transparent;font-weight:600}`

// The button that turns it on comes first in the page, so Return presses it; the row is drawn the other way round.
export function namePage({ message, detail, label, placeholder, max, submit, cancel }: NameQuestion): string {
    const csp = `default-src 'none'; style-src 'unsafe-inline'; form-action ${ANSWER}`
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>${escaped(message)}</title><style>${STYLE}</style></head><body><form action="${ANSWER}" method="get"><h1>${escaped(message)}</h1><p>${escaped(detail)}</p><label for="name">${escaped(label)}</label><input id="name" name="name" maxlength="${max}" placeholder="${escaped(placeholder)}" autocomplete="off" autofocus><div><button class="go" name="do" value="go">${escaped(submit)}</button><button name="do" value="cancel">${escaped(cancel)}</button></div></form></body></html>`
}

export const namePageUrl = (question: NameQuestion): string => `data:text/html;charset=utf-8,${encodeURIComponent(namePage(question))}`

// The name typed, '' when none was; null when the person cancelled or this is not the form's answer.
export function nameAnswer(raw: string): string | null {
    if (!raw.startsWith(`${ANSWER}?`)) return null
    const answer = new URL(raw).searchParams
    return answer.get('do') === 'go' ? (answer.get('name') ?? '').trim() : null
}
