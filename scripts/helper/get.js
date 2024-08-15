import { filterByQuery } from "../shared/filter.js";

export default function (context, query, options) {
    try {
        if (typeof context === "string") {
            context = options.data.root[context]
        }
        if (!context) {
            throw `no context found`
        }
        context = filterByQuery(context, query);
        const result = context?.length > 0 ? context.at(0) : null;
        if (!options.fn) {
            if (options.hash.key) {
                if (typeof result !== "object") {
                    throw `result is not of type object but of type ${typeof result}`
                }
                return result[options.hash.key] ?? ""
            }
            return result ?? ""
        }
        return result ? options.fn(result) : options.inverse(this)
    } catch(error) {
        console.log(error)
        return ""
    }
}