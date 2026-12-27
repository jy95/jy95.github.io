import { normalizeCompanyName } from "./normalize";

type SimilarityMetrics = {
    jaro: number;
    containment: number;
    prefix: number;
};

function commonPrefixLength(a: string, b: string): number {
    let length = 0;

    while (length < a.length && length < b.length && a.charAt(length) === b.charAt(length)) {
        length++;
    }

    return length;
}

function jaroSimilarity(a: string, b: string): number {
    const distance = Math.max(Math.floor(Math.max(a.length, b.length) / 2) - 1, 0);
    const matchedB = new Set<number>();
    const matches: { left: number; right: number }[] = [];

    for (let left = 0; left < a.length; left++) {
        for (let right = Math.max(0, left - distance); right < Math.min(left + distance + 1, b.length); right++) {
            if (matchedB.has(right) || a.charAt(left) !== b.charAt(right)) continue;

            matchedB.add(right);
            matches.push({ left, right });
            break;
        }
    }

    if (!matches.length) return 0;

    const leftMatches = matches.map(match => a.charAt(match.left));
    const rightMatches = [...matches]
        .sort((first, second) => first.right - second.right)
        .map(match => b.charAt(match.right));
    const transpositions = leftMatches.filter((character, index) => character !== rightMatches[index]).length / 2;
    const matchRatio = matches.length / a.length + matches.length / b.length;
    const transpositionRatio = (matches.length - transpositions) / matches.length;

    return (matchRatio + transpositionRatio) / 3;
}

export function jaroWinkler(a: string, b: string): number {
    if (a === b) return 1;

    const jaro = jaroSimilarity(a, b);
    const prefix = Math.min(commonPrefixLength(a, b), 4);

    return jaro + prefix * 0.1 * (1 - jaro);
}

function tokenContainment(a: string, b: string): number {
    const left = new Set(a.split(" ").filter(Boolean));
    const right = new Set(b.split(" ").filter(Boolean));
    const smaller = left.size <= right.size ? left : right;
    const larger = smaller === left ? right : left;

    if (!smaller.size) return 0;

    let shared = 0;
    for (const token of smaller) {
        if (larger.has(token)) shared++;
    }

    return shared / smaller.size;
}

function prefixRatio(a: string, b: string): number {
    const shorterLength = Math.min(a.length, b.length);
    return shorterLength ? commonPrefixLength(a, b) / shorterLength : 0;
}

function getSignals(metrics: SimilarityMetrics): string[] {
    const signals: string[] = [];

    if (metrics.jaro >= 0.9) signals.push("very similar text");
    if (metrics.containment === 1) signals.push("all shorter-name tokens are contained");
    if (metrics.prefix >= 0.75) signals.push("strong shared prefix");
    if (metrics.containment >= 0.5 && metrics.containment < 1) signals.push("partial token overlap");

    return signals;
}

export function calculateSimilarity(leftName: string, rightName: string): {
    score: number;
    signals: string[];
} {
    const left = normalizeCompanyName(leftName);
    const right = normalizeCompanyName(rightName);

    if (left === right) {
        return { score: 1, signals: ["normalized names are identical"] };
    }

    const metrics = {
        jaro: jaroWinkler(left, right),
        containment: tokenContainment(left, right),
        prefix: prefixRatio(left, right),
    };
    const score = metrics.jaro * 0.65 + metrics.containment * 0.25 + metrics.prefix * 0.1;

    return { score, signals: getSignals(metrics) };
}
