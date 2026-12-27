import { normalizeCompanyName } from "./normalize";
import { calculateSimilarity } from "./similarity";
import type {
    AmbiguousCandidateGroup,
    CompanyDuplicateAnalysisReport,
    CompanyGroup,
    CompanyRecord,
    ExactDuplicateGroup,
    SimilarityCandidate,
} from "./types";

const DEFAULT_FUZZY_SCORE = 0.85;
const DEFAULT_MIN_FUZZY_NAME_LENGTH = 5;

type AnalyzeOptions = {
    fuzzyScore?: number;
    minFuzzyNameLength?: number;
};

function groupBy<T>(items: T[], getKey: (item: T) => string): Map<string, T[]> {
    const groups = new Map<string, T[]>();

    for (const item of items) {
        const key = getKey(item);
        const group = groups.get(key) ?? [];
        group.push(item);
        groups.set(key, group);
    }

    return groups;
}

function findExactDuplicates(companies: CompanyRecord[]): ExactDuplicateGroup[] {
    return [...groupBy(companies, company => company.name)]
        .filter(([, group]) => group.length > 1)
        .map(([name, group]) => ({ name, companies: group }));
}

function createCompanyGroups(companies: CompanyRecord[]): CompanyGroup[] {
    return [...groupBy(companies, company => normalizeCompanyName(company.name))]
        .map(([normalizedName, group]) => ({ normalizedName, companies: group }));
}

function findNormalizedDuplicates(groups: CompanyGroup[]): CompanyGroup[] {
    return groups.filter(group => new Set(group.companies.map(company => company.name)).size > 1);
}

function findSimilarPairs(
    groups: CompanyGroup[],
    fuzzyScore: number,
    minNameLength: number
): SimilarityCandidate[] {
    const pairs: SimilarityCandidate[] = [];

    groups.forEach((left, index) => {
        for (const right of groups.slice(index + 1)) {
            if (Math.min(left.normalizedName.length, right.normalizedName.length) < minNameLength) continue;

            const { score, signals } = calculateSimilarity(left.companies[0].name, right.companies[0].name);
            if (score < fuzzyScore) continue;
            pairs.push({ left, right, score, signals });
        }
    });

    return pairs;
}

function findComponents(pairs: SimilarityCandidate[]): CompanyGroup[][] {
    const neighbors = new Map<CompanyGroup, CompanyGroup[]>();

    for (const { left, right } of pairs) {
        const leftNeighbors = neighbors.get(left) ?? [];
        const rightNeighbors = neighbors.get(right) ?? [];
        leftNeighbors.push(right);
        rightNeighbors.push(left);
        neighbors.set(left, leftNeighbors);
        neighbors.set(right, rightNeighbors);
    }

    const visited = new Set<CompanyGroup>();
    const components: CompanyGroup[][] = [];

    for (const start of neighbors.keys()) {
        if (visited.has(start)) continue;

        const component = [start];
        const queue = [start];
        visited.add(start);

        for (const current of queue) {
            for (const neighbor of neighbors.get(current) ?? []) {
                if (visited.has(neighbor)) continue;
                visited.add(neighbor);
                component.push(neighbor);
                queue.push(neighbor);
            }
        }

        components.push(component);
    }

    return components;
}

function groupPairsByCompany(pairs: SimilarityCandidate[]): Map<CompanyGroup, SimilarityCandidate[]> {
    const grouped = new Map<CompanyGroup, SimilarityCandidate[]>();

    for (const pair of pairs) {
        const companyPairs = grouped.get(pair.left) ?? [];
        companyPairs.push(pair);
        grouped.set(pair.left, companyPairs);
    }

    return grouped;
}

function highestScore(pairs: SimilarityCandidate[]): number {
    return pairs.reduce((highest, pair) => Math.max(highest, pair.score), 0);
}

export function analyzeCompanies(
    companies: CompanyRecord[],
    options: AnalyzeOptions = {}
): CompanyDuplicateAnalysisReport {
    const fuzzyScore = options.fuzzyScore ?? DEFAULT_FUZZY_SCORE;
    const minFuzzyNameLength = options.minFuzzyNameLength ?? DEFAULT_MIN_FUZZY_NAME_LENGTH;

    const groups = createCompanyGroups(companies);
    const pairs = findSimilarPairs(groups, fuzzyScore, minFuzzyNameLength);
    const pairsByCompany = groupPairsByCompany(pairs);
    const aliases: SimilarityCandidate[] = [];
    const ambiguous: AmbiguousCandidateGroup[] = [];

    for (const component of findComponents(pairs)) {
        const componentPairs = component.flatMap(company => pairsByCompany.get(company) ?? []);

        if (component.length === 2) {
            aliases.push(...componentPairs);
        } else {
            ambiguous.push({ companies: component, pairs: componentPairs });
        }
    }

    aliases.sort((a, b) => b.score - a.score);
    ambiguous.sort((a, b) => highestScore(b.pairs) - highestScore(a.pairs));

    const exactDuplicates = findExactDuplicates(companies);
    const normalizedDuplicates = findNormalizedDuplicates(groups);

    return {
        version: 1,
        generatedAt: new Date().toISOString(),
        thresholds: { fuzzyScore, minFuzzyNameLength },
        companiesScanned: companies.length,
        summary: {
            exactDuplicateGroups: exactDuplicates.length,
            normalizedDuplicateGroups: normalizedDuplicates.length,
            aliasCandidates: aliases.length,
            ambiguousGroups: ambiguous.length,
        },
        exactDuplicates,
        normalizedDuplicates,
        aliasCandidates: aliases,
        ambiguousCandidates: ambiguous,
    };
}
