// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The bubbles a character shows over its head (docs/crew-cubed/crew-hq.md, "Bubbles"): one emoji each,
// drawn with the system emoji font, never words.

export const HQ_BUBBLE_GLYPHS = {
    laugh: '😂',
    heart: '❤️',
    fire: '🔥',
    'thumbs-up': '👍',
    clap: '👏',
    party: '🎉',
    coffee: '☕',
    idea: '💡',
    question: '❓',
    exclaim: '❗',
    sweat: '😅',
    'eye-roll': '🙄',
    shocked: '😱',
    hundred: '💯',
    trophy: '🏆',
    'money-bag': '💰',
    golf: '⛳',
    basketball: '🏀',
    muscle: '💪',
    boxing: '🥊',
    tv: '📺',
    game: '🎮',
    smoke: '💨',
    can: '🥤',
    zzz: '💤',
    steam: '😤',
    sparkles: '✨',
    wave: '👋',
    'high-five': '🙌',
    handshake: '🤝',
    note: '📝',
    'prank-grin': '😏',
    sneaky: '👀',
    'mind-blown': '🤯',
    check: '✅',
    'chart-up': '📈',
    duck: '🦆',
    doughnut: '🍩',
    spider: '🕷️',
    phone: '📱',
    box: '📦',
    mail: '✉️',
    facepalm: '🤦',
    grimace: '😬',
    skull: '💀',
    popcorn: '🍿',
    innocent: '😇',
    // The acts of 2026-12-15.
    dancer: '🕺',
    music: '🎶',
    'fist-bump': '👊',
} as const

export type HqBubble = keyof typeof HQ_BUBBLE_GLYPHS

// A party, a trophy or a 100 says something went well: never shown on a hand-off's receiver, whose
// status the scene does not know.
export const HQ_CHEER_BUBBLES: readonly HqBubble[] = ['party', 'trophy', 'hundred', 'fire', 'clap', 'high-five']
