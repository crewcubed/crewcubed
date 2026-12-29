// The same random texts on every run, written from `alphabet`: what a rewritten parser is compared
// on with the pattern it replaces.
export function samplesOf(alphabet: string[], count: number, maxLength: number): string[] {
    let seed = 1779
    const next = () => {
        seed = (seed * 1103515245 + 12345) % 2147483648
        return seed / 2147483648
    }
    return Array.from({ length: count }, () => Array.from({ length: Math.floor(next() * maxLength) }, () => alphabet[Math.floor(next() * alphabet.length)]).join(''))
}
