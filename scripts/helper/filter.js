import { filterByQuery } from "../shared/filter.js";

/**
 *
 * @param {*} item
 * @param {string} query
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string}
 */
export default function (item, query, options) {
    try {
        let filtered;
        try {
            filtered = filterByQuery(item, query, {
                query_separator: options.hash.query_separator
            });
            if (!filtered) {
                throw "empty result";
            }
        } catch (error) {
            if (options.inverse && (!filtered || filtered.length === 0)) {
                return options.inverse(this);
            } else {
                throw error;
            }
        }
        const { output } = options.hash;
        if (output) {
            switch (output) {
                case "first":
                    filtered = filtered.at(0);
                    break;
                case "last":
                    filtered = filtered.at(-1);
                    break;
            }
        }
        return options.fn ? options.fn(filtered) : filtered;
    } catch (error) {
        return "";
    }
}
