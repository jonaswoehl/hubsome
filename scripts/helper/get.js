import { filterByQuery } from "../shared/filter.js";

export default function (context, query, options) {
    try {
        context = filterByQuery(context, query);
        const result = context?.length > 0 ? context.at(0) : null;
        if (!options.fn) {
            return result ?? ""
        }
        return result ? options.fn(result) : options.inverse(this)
    } catch(error) {
        throw error
    }
}