"use client";

import { useTranslations } from "next-intl";
import { useGetCompaniesInfiniteQuery } from "@/redux/services/companiesAPI";
import CatalogGalleryResults from "@/features/catalog/CatalogGalleryResults";
import CompanyCard from "@/features/companies/CompanyCard";
import CompaniesControls from "./_client/CompaniesControls";
import useCompaniesGalleryArgs from "./_client/useCompaniesGalleryArgs";

export default function CompaniesGallery() {
    const { args, updateArgs } = useCompaniesGalleryArgs();
    const { role, sort } = args;
    const common = useTranslations("common");
    const { data, isFetching, isError, refetch, hasNextPage, fetchNextPage } =
        useGetCompaniesInfiniteQuery(args);

    return (
        <>
            <CompaniesControls
                role={role}
                sort={sort}
                onRoleChange={(role) => updateArgs({ role })}
                onSortChange={(sort) => updateArgs({ sort })}
            />
            <CatalogGalleryResults currentData={data} isFetching={isFetching} isError={isError}
                hasNextPage={hasNextPage} onRetry={refetch} onLoadMore={fetchNextPage}
                showRetainedError={false} loadMoreLabel={common("loadMore")}
                renderCard={company => <CompanyCard company={{
                    id: company.id, title: company.name,
                    imagePath: company.imagePath, gamesCount: company.gamesCount,
                }} />} />
        </>
    );
}
