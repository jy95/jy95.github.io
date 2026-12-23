"use client";

// Hooks
import { useTranslations } from "next-intl";

// Components
import { GameDataGrid } from '@/components/common/GameDataGrid';

// columns
import generateColumns from "@/components/planning/tableColumns";
import type { PlanningEntry } from "@/domain/games/details";

type Props = {
    planning: PlanningEntry[];
};

export default function PlanningViewer({ planning }: Props) {
    const t = useTranslations("planning");

    const columns = generateColumns({
        titleLabel: t("columns.title"),
        platformLabel: t("columns.platform"),
        releaseDateLabel: t("columns.releaseDate"),
        endDateLabel: t("columns.endDate"),
        statusLabel: t("columns.status"),
        statesLabels: {
            RECORDED: t("states.RECORDED"),
            PENDING: t("states.PENDING")
        }
    });

    return (
        <GameDataGrid
            rows={planning}
            columns={columns}
            loading={false}
            sortModel={[{ field: 'availableAt', sort: 'asc' }]}
            columnVisibilityModel={{ endAt: false }}
            showVoteSection={false}
            showRelatedGames
        />
    );
}
