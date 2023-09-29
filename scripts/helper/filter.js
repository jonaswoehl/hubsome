import { filterByQuery } from "../shared/filter.js";

export default function (item, query, options) {
    try {
        let filtered = filterByQuery(item, query, { query_separator: options.hash.query_separator });
        if (!filtered) {
            return options.inverse ? options.inverse(this) : ""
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
        return options.fn ? options.fn(filtered) : filtered
    } catch(error) {
        console.log(error)
        return ""
    }
}