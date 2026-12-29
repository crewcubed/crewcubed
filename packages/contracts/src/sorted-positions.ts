// The first of sorted positions at or after `from`, or -1.
export function firstAtOrAfter(positions: number[], from: number): number {
    let low = 0
    let high = positions.length
    while (low < high) {
        const middle = (low + high) >> 1
        if (positions[middle]! < from) low = middle + 1
        else high = middle
    }
    return low < positions.length ? positions[low]! : -1
}
