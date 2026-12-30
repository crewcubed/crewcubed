// [CREW-CUBED] How our emails look: the logo and the lead's cube on our navy, the words on a white card. Tables and inline
// styles only, as Outlook and Gmail drop the rest. The pictures are public/email, served by this service; an app that
// blocks pictures still shows every word.

export type EmailCube = 'chief' | 'butler' | 'both'
// A paragraph, or a heading with what goes under it. Already HTML: names are escaped by the caller.
export type EmailPart = string | { heading: string; body: string }

const PICTURES = 'https://service.crewcubed.com/email'
const CUBES: Record<EmailCube, string> = { chief: 'Chief', butler: 'Butler', both: 'Chief and Butler' }
const FONT = "font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
const TEXT = `${FONT};font-size:16px;line-height:25px;color:#2A2B45`

export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)
export const emailLink = (url: string, label: string) => `<a href="${url}" style="color:#3833E1;font-weight:600;text-decoration:underline">${label}</a>`
export const emailButton = (url: string, label: string) =>
    `<a href="${url}" style="display:inline-block;margin:0 6px 8px 0;padding:10px 16px;border-radius:12px;background:#3833E1;color:#FFFFFF;${FONT};font-size:15px;line-height:20px;font-weight:600;text-decoration:none">${label}</a>`

const paragraph = (part: EmailPart) =>
    typeof part === 'string'
        ? `<p style="margin:0 0 18px;${TEXT}">${part}</p>`
        : `<p style="margin:26px 0 6px;${FONT};font-size:18px;line-height:24px;font-weight:700;color:#05061F">${part.heading}</p>\n<div style="margin:0 0 18px;${TEXT}">${part.body}</div>`

export function emailPage(title: string, cube: EmailCube, parts: EmailPart[]): string {
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#ECEBF7">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ECEBF7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;border-radius:24px;overflow:hidden;background:#FFFFFF">
<tr><td align="center" bgcolor="#05061F" style="background:#05061F;padding:28px 16px 30px">
<img src="${PICTURES}/logo.png" alt="Crew Cubed" height="44" style="display:block;height:44px;width:auto;border:0;color:#FFFFFF;${FONT};font-size:22px;font-weight:700">
<img src="${PICTURES}/${cube}.png" alt="${CUBES[cube]}" width="400" style="display:block;width:100%;max-width:400px;height:auto;margin:4px auto;border:0;color:#FFFFFF;${FONT};font-size:16px">
<h1 style="margin:0;${FONT};font-size:27px;line-height:34px;font-weight:700;color:#FFFFFF">${title}</h1>
</td></tr>
<tr><td style="height:5px;line-height:5px;font-size:0;background:#64DFCF" bgcolor="#64DFCF">&nbsp;</td></tr>
<tr><td style="padding:30px 28px 14px">
${parts.map(paragraph).join('\n')}
</td></tr>
</table>
</td></tr></table>
</body></html>`
}
