import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import { filterByQuery } from "@src/scripts/shared/filter.js";

export const scope: HelperScope = "shared";

export default function (
    this: any,
    item: any,
    query: string,
    options: HelperOptions
): string | Record<string, any> | null {
    try {
        let filtered: Record<string, any> | null = null;
        try {
            filtered = filterByQuery<Record<string, any>>(item, query, {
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
