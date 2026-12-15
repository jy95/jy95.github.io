"use client";

import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";

import { COMPANY_SORTS } from "@/app/api/companies/sort";
import type { CompanySort } from "@/app/api/companies/sort";
import RoleToggle, { type RoleFilter } from "./RoleToggle";

interface CompaniesControlsProps {
    role: RoleFilter;
    sort: CompanySort;
    onRoleChange: (role: RoleFilter) => void;
    onSortChange: (sort: CompanySort) => void;
}

export default function CompaniesControls({
    role,
    sort,
    onRoleChange,
    onSortChange,
}: CompaniesControlsProps) {
    const t = useTranslations("companies");
    const common = useTranslations("common");

    return (
        <Box data-testid="companies-controls" sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
            <RoleToggle
                value={role}
                onChange={onRoleChange}
                labels={{
                    all: t("roles.all"),
                    developer: t("roles.developer"),
                    publisher: t("roles.publisher"),
                }}
            />
            <TextField
                select
                slotProps={{ select: { native: true } }}
                label={t("sortCompanies.label")}
                value={sort}
                onChange={(event) => {
                    const selectedSort = COMPANY_SORTS.find((option) => option === event.target.value);
                    if (selectedSort) onSortChange(selectedSort);
                }}
            >
                {COMPANY_SORTS.map((option) =>
                    <option key={option} value={option}>{common(`sort.options.${option}`)}</option>)}
            </TextField>
        </Box>
    );
}
