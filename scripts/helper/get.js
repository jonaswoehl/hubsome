import { filterByQuery } from "../shared/filter.js";

/**
 *
 * @param {string | object} context
 * @param {string} query
 * @param {import("@hubsome/types").HelperOptions} options
 * @returns {string | object | null}
 */
export default function (context, query, options) {
    try {
        if (typeof context === "string") {
            context = options.data.root[context];
        }
        if (!context) {
            throw `no context found`;
        }
        context = filterByQuery(context, query);
        const result = context?.length > 0 ? context.at(0) : null;
        if (!options.fn) {
            if (options.hash.key) {
                if (typeof result !== "object") {
                    throw `result is not of type object but of type ${typeof result}`;
                }
                return result[options.hash.key] ?? null;
            }
            return result ?? null;
        }
        return result ? options.fn(result) : options.inverse(this);
    } catch (error) {
        return null;
    }
}
