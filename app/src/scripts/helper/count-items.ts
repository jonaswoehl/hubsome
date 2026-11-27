import type { HelperScope } from "@types";
import { filterByQuery } from "@src/scripts/shared/filter.js";

export const scope: HelperScope = "backend";

/**
 * always a number, also for an empty result or a list that does not exist
 * {{countItems page}} - all items
 * {{countItems page "published:true"}} - the items matching the query, see filterByQuery
 */
export default function (list: unknown, query: unknown): number {
    if (!Array.isArray(list)) {
        return 0;
    }
    // without a query the last argument is the handlebars options object
    if (typeof query !== "string" || !query) {
        return list.length;
    }
    try {
        return filterByQuery(list, query)?.length ?? 0;
    } catch (error) {
        return 0;
    }
}
