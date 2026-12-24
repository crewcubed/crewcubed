// Text Chief writes for a card: nothing on it may be hidden, reordered or out of sight
// (docs/crew-cubed/designs/chief-approvals.md).
import { z } from 'zod'

// Past this a value is read in a box of its own, to the end, before Approve answers.
export const LONG = 300
export const row = (label: string, value: string, long = false) => ({ label, value, long })

// Text nobody of ours wrote (a Crew Member's ask, a name somebody typed). One of a few lines or more is read to its end, or
// what follows could sit below the screen.
const READ_CHARS = 120
const READ_LINES = 3
export const readRow = (label: string, text: string) => {
    const value = shownText(text)
    return row(label, value, value.length > READ_CHARS || value.split('\n').length > READ_LINES)
}
export const shownText = (text: string, otherwise = 'Text that cannot be shown here') => (visible(text) ? tidy(text) : otherwise) || otherwise

// Characters a reader cannot see, or that show the text around them in another order.
const HIDDEN = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u2028-\u202E\u2800\uFFF9-\uFFFB]|\p{Default_Ignorable_Code_Point}/u
// The joiners an emoji or a script such as Persian needs.
const JOINERS = /(?<=[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D(?=\p{Extended_Pictographic})|(?<=[\p{Extended_Pictographic}\d#*])\uFE0F|(?<=[\p{L}\p{M}])(?<!\p{Script=Latin})[\u200C\u200D](?=\p{L})(?!\p{Script=Latin})/gu
export const visible = (text: string) => !HIDDEN.test(text.replace(JOINERS, ''))
export const HIDDEN_TEXT = 'has characters nobody can see. Write it again without them.'
export const visibleLine = (text: string) => visible(text) && !/[\t\n]/.test(text) && /[\p{L}\p{N}\p{P}\p{S}]/u.test(text)
export const oneLine = (max: number) => z.string().trim().min(1).max(max).refine(visibleLine, HIDDEN_TEXT)
// Nothing may sit below a page of blank lines, or far to the right of what is on screen.
export const tidy = (text: string) => text.replace(/\r\n?/g, '\n').replace(/[^\S\n]{9,}/g, ' '.repeat(8)).replace(/\n(?:[^\S\n]*\n){2,}/g, '\n\n').trim()
