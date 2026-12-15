// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The seeded choice: FNV-1a over the text, as an unsigned 32-bit number. cubesForNames and toolsSaying
// (crew-cubed-cube-props.ts) keep an inline copy, because the desktop page scripts carry their source;
// crew-cubed-hash.test.ts pins the two together.
export function hashText(text: string): number {
    let h = 0x811c9dc5
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
    return h >>> 0
}
