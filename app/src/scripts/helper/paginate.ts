import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import { ResourcePagination } from "@src/scripts/route/pagination.js";
import { sortByQuery } from "@src/scripts/shared/sort.js";

export const scope: HelperScope = "shared";

export default function (array: any[], options: HelperOptions): any {
    try {
        let { limit, page, sort } = options.hash;
        if (limit === undefined) {
            throw "missing pagination limit";
        }
        if (page === undefined) {
            throw "missing pagination page";
        }
        if (sort) {
            array = sortByQuery(array, sort);
        }
        if (typeof limit === "string") {
            limit = parseInt(limit);
        }
        // 1-based, a missing or invalid page is the first page
        page = parseInt(page) || 1;
        const pagination = new ResourcePagination(array, limit, page);
        if (options.fn) {
            return options.fn(pagination);
        }
        return pagination;
    } catch (error) {}
}
