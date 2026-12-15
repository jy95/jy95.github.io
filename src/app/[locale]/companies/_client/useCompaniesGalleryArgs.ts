"use client";

import { useState } from "react";

import type { CompanyRole } from "@/app/api/companies/route";
import type { CompanySort } from "@/app/api/companies/sort";
import { companiesAPI } from "@/redux/services/companiesAPI";
import { useAppDispatch } from "@/redux/hooks";

interface CompaniesGalleryArgs {
    role: CompanyRole;
    sort: CompanySort;
    pageSize: number;
}

export default function useCompaniesGalleryArgs() {
    const [args, setArgs] = useState<CompaniesGalleryArgs>({
        role: "all",
        sort: "nameAsc",
        pageSize: 12,
    });
    const dispatch = useAppDispatch();

    const updateArgs = (changes: Partial<Pick<CompaniesGalleryArgs, "role" | "sort">>) => {
        const nextArgs = { ...args, ...changes };
        dispatch(companiesAPI.util.updateQueryData("getCompanies", nextArgs, (cached) => {
            cached.pages.splice(1);
            cached.pageParams.splice(1);
        }));
        setArgs(nextArgs);
    };

    return { args, updateArgs };
}
