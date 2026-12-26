import CompaniesRow from "./CompaniesRow";
import ReleaseDateRow from "./ReleaseDateRow";
import DurationRow from "./DurationRow";
import HltbMainRow from "./HltbMainRow";
import HltbExtraRow from "./HltbExtraRow";
import HltbCompletionistRow from "./HltbCompletionistRow";

// Display order with stable keys for React.
export const DETAIL_ROWS = [
    { id: "companies", component: CompaniesRow },
    { id: "release-date", component: ReleaseDateRow },
    { id: "duration", component: DurationRow },
    { id: "hltb-main", component: HltbMainRow },
    { id: "hltb-extra", component: HltbExtraRow },
    { id: "hltb-completionist", component: HltbCompletionistRow },
];
