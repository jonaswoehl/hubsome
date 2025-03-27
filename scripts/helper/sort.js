import { sortByDate, sortByQuery } from "../shared/sort.js";

/**
 *
 * @param {any[]} array
 * @param {"by_day" | "full_month_by_day" | "past_days_by_day" | string} query
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns
 */
export default function (array, query, options) {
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
