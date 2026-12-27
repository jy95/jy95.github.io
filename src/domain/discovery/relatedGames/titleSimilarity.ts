export function titleBigrams(title: string): string[] {
    const text = title
        .toLowerCase()
        .replace(/\p{P}+/gu, "")
        .replace(/\s+/g, " ")
        .trim();

    return Array.from({ length: Math.max(0, text.length - 1) }, (_, index) => text.slice(index, index + 2));
}

/** Sørensen–Dice coefficient; a repeated bigram only matches as often as it occurs on both sides. */
export function diceCoefficient(left: string[], right: string[]): number {
    if (left.length === 0 || right.length === 0) return 0;

    const remaining = new Map<string, number>();
    for (const bigram of right) {
        remaining.set(bigram, (remaining.get(bigram) ?? 0) + 1);
    }

    let shared = 0;
    for (const bigram of left) {
        const count = remaining.get(bigram) ?? 0;
        if (count === 0) continue;

        remaining.set(bigram, count - 1);
        shared += 1;
    }

    return (2 * shared) / (left.length + right.length);
}
