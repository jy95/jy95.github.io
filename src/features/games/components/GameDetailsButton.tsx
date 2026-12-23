"use client";

import { useLocale, useTranslations } from "next-intl";

import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";

import { Link } from '@/i18n/routing';
import { gameDetailHref } from '@/features/games/detail/routes';
import type { SelectionCategory } from '@/domain/selection/types';

type Props = { id: string; title: string; category: SelectionCategory };

export default function GameDetailsButton({ id, title, category }: Props) {
    const locale = useLocale();
    const t = useTranslations("gameDetail");
    const label = t("details", { title });

    return (
        <Tooltip title={label}>
            <IconButton
                component={Link}
                locale={locale}
                href={gameDetailHref(category, id)}
                aria-label={label}
                onClick={(event) => event.stopPropagation()}
                sx={{ bgcolor: 'background.paper', color: 'text.primary', '&:hover': { bgcolor: 'background.paper', color: 'primary.main' } }}
            >
                <InfoOutlinedIcon />
            </IconButton>
        </Tooltip>
    );
}
