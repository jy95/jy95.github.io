import { appendFileSync, writeFileSync } from "node:fs";
import type { CompanyDuplicateAnalysisReport, CompanyRecord, CompanyGroup } from "./types";

const OUTPUT_PATH = process.env.COMPANY_DUPLICATE_REPORT_PATH ?? "company-duplicate-analysis.json";

function singleLine(value: string): string {
    return value.replace(/\s+/g, " ");
}

function escapeMarkdown(value: string): string {
    return singleLine(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/([\\\`*_{}[\]()#+.!|~-])/g, "\\$1");
}

function inlineCode(value: string): string {
    const name = singleLine(value);
    let delimiter = "\`";

    for (const match of name.matchAll(/\`+/g)) {
        if (match[0].length >= delimiter.length) delimiter = "\`".repeat(match[0].length + 1);
    }

    const padding = name.startsWith("\`") || name.endsWith("\`") ? " " : "";
    return delimiter + padding + name + padding + delimiter;
}

function formatCompany(company: CompanyRecord): string {
    const games = company.totalGames === 1 ? "game" : "games";

    return \`- ID \${company.id} — \${inlineCode(company.name)} — \${company.totalGames} \${games} — \${company.developerGames} developer — \${company.publisherGames} publisher\`;
}

function formatGroup(group: CompanyGroup): string {
    return group.companies.map(formatCompany).join("\n");
}

function formatDuplicateSection<T extends { companies: CompanyRecord[] }>(
    title: string,
    groups: T[],
    heading: (group: T) => string
): string {
    if (!groups.length) return \`\${title}\n\nNone.\`;

    const entries = groups.map((group, index) =>
        \`### \${index + 1}. \${heading(group)}\n\n\${group.companies.map(formatCompany).join("\n")}\`
    );

    return \`\${title}\n\n\${entries.join("\n\n")}\`;
}

function formatAliases(report: CompanyDuplicateAnalysisReport): string {
    if (!report.aliasCandidates.length) return "## Alias / name-variant candidates\n\nNone.";

    const entries = report.aliasCandidates.map((pair, index) => [
        \`### \${index + 1}. \${(pair.score * 100).toFixed(1)}%\`,
        "",
        "**Left:**",
        formatGroup(pair.left),
        "",
        "**Right:**",
        formatGroup(pair.right),
        "",
        \`**Signals:** \${pair.signals.join(", ")}\`,
    ].join("\n"));

    return \`## Alias / name-variant candidates\n\n\${entries.join("\n\n")}\`;
}

function formatAmbiguous(report: CompanyDuplicateAnalysisReport): string {
    if (!report.ambiguousCandidates.length) return "## Ambiguous candidate groups\n\nNone.";

    const entries = report.ambiguousCandidates.map((group, index) => [
        `### ${index + 1}. Review required`,
        "",
        ...group.companies.map(formatGroup),
        "",
        "Similarity links:",
        "",
        ...group.pairs.map(pair =>
            \`- \${escapeMarkdown(pair.left.normalizedName)} ↔ \${escapeMarkdown(pair.right.normalizedName)} — \${(pair.score * 100).toFixed(1)}%\`
        ),
    ].join("\n"));

    return \`## Ambiguous candidate groups\n\n\${entries.join("\n\n")}\`;
}

export function formatMarkdown(report: CompanyDuplicateAnalysisReport): string {
    const summary = [
        "| Category | Count |",
        "|---|---:|",
        \`| Exact duplicates | \${report.summary.exactDuplicateGroups} |\`,
        \`| Normalized duplicates | \${report.summary.normalizedDuplicateGroups} |\`,
        \`| Alias / name-variant candidates | \${report.summary.aliasCandidates} |\`,
        \`| Ambiguous candidate groups | \${report.summary.ambiguousGroups} |\`,
    ].join("\n");

    return [
        "# Company Duplicate Analysis",
        "",
        \`_Generated: \${report.generatedAt}_\`,
        "",
        "Read-only analysis. No database changes were made.",
        "",
        "## Summary",
        "",
        summary,
        "",
        formatDuplicateSection("## Exact duplicates", report.exactDuplicates, group => escapeMarkdown(group.name)),
        "",
        formatDuplicateSection("## Normalized duplicates", report.normalizedDuplicates, group => inlineCode(group.normalizedName)),
        "",
        formatAliases(report),
        "",
        formatAmbiguous(report),
        "",
    ].join("\n") + "\n";
}

export function writeReport(report: CompanyDuplicateAnalysisReport): void {
    const markdown = formatMarkdown(report);

    writeFileSync(OUTPUT_PATH, \`\${JSON.stringify(report, null, 2)}\n\`, "utf8");
    console.log(markdown);

    const summaryPath = process.env.GITHUB_STEP_SUMMARY;
    if (summaryPath) appendFileSync(summaryPath, markdown, "utf8");

    console.log(\`JSON report written to \${OUTPUT_PATH}\`);
}
