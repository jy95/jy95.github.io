export const COMPANY_SORTS = ["nameAsc", "nameDesc", "countDesc", "countAsc"] as const;
export type CompanySort = (typeof COMPANY_SORTS)[number];
