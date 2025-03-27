import { ResourcePagination } from "../route/pagination.js";
import { sortByQuery } from "../shared/sort.js";

/**
 *
 * @param {any[]} array
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns
 */
export default function (array, options) {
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
        if (typeof page === "string") {
            page = parseInt(page);
        }
        if (page > 0) {
            page--;
        }
        const pagination = new ResourcePagination(array, limit, page);
        if (options.fn) {
            return options.fn(pagination);
        }
        return pagination;
    } catch (error) {}
}
