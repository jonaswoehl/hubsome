import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import { sortByDate, sortByQuery } from "@src/scripts/shared/sort.js";

export const scope: HelperScope = "shared";

export default function (
    array: any[],
    query: "by_day" | "full_month_by_day" | "past_days_by_day" | string,
    options: HelperOptions
): any {
    try {
        switch (query) {
            case "by_day":
                return sortByDate(
                    array,
                    "by_day",
                    options.hash.by ?? "created_at"
                );
            case "full_month_by_day":
                return sortByDate(
                    array,
                    "full_month_by_day",
                    options.hash.by ?? "created_at"
                );
            case "past_days_by_day":
                return sortByDate(
                    array,
                    "past_days_by_day",
                    options.hash.by ?? "created_at"
                );
            default:
                return sortByQuery(array, query);
        }
    } catch (error) {
        return "";
    }
}
