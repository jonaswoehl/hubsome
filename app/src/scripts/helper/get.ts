import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import { filterByQuery } from "@src/scripts/shared/filter.js";

export const scope: HelperScope = "shared";

export default function (
    this: any,
    context: string | Record<string, any> | Record<string, any>[] | null,
    query: string,
    options: HelperOptions
): string | Record<string, any> | null {
    try {
        if (typeof context === "string") {
            context = options.data.root[context];
        }
        if (!context) {
            throw `no context found`;
        }
        context = filterByQuery(context, query);
        const result = context?.length > 0 ? context?.at(0) : null;
        if (!options.fn) {
            if (options.hash.key) {
                if (typeof result !== "object") {
                    throw `result is not of type object but of type ${typeof result}`;
                }
                return result[options.hash.key] ?? null;
            }
            return result ?? null;
        }
        return result ? options.fn(result) : (options.inverse?.(this) ?? null);
    } catch (error) {
        return null;
    }
}
