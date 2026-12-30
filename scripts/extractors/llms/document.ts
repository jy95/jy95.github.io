import { renderCatalog } from "./catalog";
import { renderFeeds } from "./feeds";
import { renderGuidance } from "./guidance";
import { renderPublishedDlcs } from "./published-dlcs";
import { renderPublishedGames } from "./published-games";
import { renderSitePages } from "./site-pages";
import { renderBulletList, renderSection } from "./markdown";
import type { LlmContextData } from "./types";

const INTRODUCTION = "# GamesPassionFR\n\n" +
    "GamesPassionFR is a bilingual French and English catalog for the GamesPassionFR YouTube gaming channel. " +
    "It helps visitors discover published walkthroughs and tests, see planned games and backlog candidates, and browse the channel's rankings.";

const buildOverview = (data: LlmContextData): string => [
    INTRODUCTION,
    renderSitePages(),
    renderFeeds(),
    renderGuidance(),
    renderCatalog(data),
].join("\n\n");

export const buildLlmContext = (data: LlmContextData): string => [
    buildOverview(data),
    renderSection(
        "Full context",
        renderBulletList(["Complete published games and DLC walkthrough lists: /llms-full.txt"]),
    ),
].join("\n\n");

export const buildLlmFullContext = (data: LlmContextData): string => [
    buildOverview(data),
    renderPublishedGames(data.games, data.platforms),
    renderPublishedDlcs(data.dlcs, data.platforms),
].join("\n\n");
