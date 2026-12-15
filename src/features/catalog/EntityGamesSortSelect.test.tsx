import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import EntityGamesSortSelect from "./EntityGamesSortSelect";
import { SORT_OPTIONS } from "./gameSorting";

const labels = {
    sort: "Sort games",
    options: {
        titleAsc: "titleAsc",
        titleDesc: "titleDesc",
        durationAsc: "durationAsc",
        durationDesc: "durationDesc",
        tierAsc: "tierAsc",
        tierDesc: "tierDesc",
    },
};

describe("EntityGamesSortSelect", () => {
    it("ignores values that are not in the supplied sort options", () => {
        const onChange = vi.fn();
        render(<EntityGamesSortSelect sort="titleAsc" sortOptions={SORT_OPTIONS} labels={labels} onChange={onChange} />);

        fireEvent.change(screen.getByLabelText("Sort games"), { target: { value: "unknown" } });

        expect(onChange).not.toHaveBeenCalled();
    });
});
