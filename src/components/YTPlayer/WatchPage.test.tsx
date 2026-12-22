import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CardGame } from "@/domain/games";

import { resolveWatchContent } from "./watchContent";
import { renderWatchPage } from "./WatchPage";

vi.mock("next-intl/server", () => ({
    getTranslations: async () => (key: string) => key,
}));
vi.mock("@/components/YTPlayer/Player", () => ({ default: () => null }));
vi.mock("@/features/games/components/RandomButton", () => ({ default: () => null }));
vi.mock("./watchContent", () => ({ resolveWatchContent: vi.fn() }));

const game: CardGame = {
    id: "video-1",
    title: "Example </script><script>alert(1)</script>",
    imagePath: "/covers/video-1/cover.webp",
    url: "https://www.youtube.com/watch?v=video-1",
    url_type: "VIDEO",
};

beforeEach(() => vi.clearAllMocks());

describe("renderWatchPage JSON-LD", () => {
    it("renders escaped structured data in the server component output", async () => {
        vi.mocked(resolveWatchContent).mockResolvedValue(game);

        const html = renderToStaticMarkup(await renderWatchPage({
            params: Promise.resolve({ id: game.id, locale: "en" }),
        }, "VIDEO"));
        const script = html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/);

        expect(script).not.toBeNull();
        expect(html).not.toContain("</script><script>alert");
        expect(html).toContain("\\u003c/script>\\u003cscript>");
        expect(JSON.parse(script?.[1] ?? "null")).toMatchObject({
            "@context": "https://schema.org",
            "@type": "VideoGame",
            name: game.title,
        });
    });

    it("does not emit structured data for an unknown watch identifier", async () => {
        vi.mocked(resolveWatchContent).mockResolvedValue(undefined);

        const html = renderToStaticMarkup(await renderWatchPage({
            params: Promise.resolve({ id: "unknown", locale: "en" }),
        }, "VIDEO"));

        expect(html).not.toContain('type="application/ld+json"');
    });
});
