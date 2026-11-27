import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import Handlebars from "handlebars";

import { filterByQuery } from "@src/scripts/shared/filter.js";
import { sortByQuery } from "@src/scripts/shared/sort.js";

export const scope: HelperScope = "shared";

export default function (context: any, options: HelperOptions): string {
    try {
        let result = "";
        if (!context) {
            return result;
        }
        const isObject = typeof context === "object";
        const objectKeys = isObject ? Object.keys(context) : null;
        if (isObject) {
            context = Object.values(context);
        }
        if (context && context.length > 0) {
            let data;
            if (options.data) {
                data = Handlebars.create().createFrame(options.data);
            }
            // make sure that the filter hash was provided and that it looks valid (format [key]:[value] or [key]: [value])
            if (options.hash.filter) {
                context = filterByQuery(context, options.hash.filter, {
                    query_separator: options.hash.query_separator
                });
            }
            // after all filtering is done
            if (context && options.hash.sort) {
                context = sortByQuery(context, options.hash.sort);
            }
            if (!context || context.length === 0) {
                return "";
            }
            if (options.hash.limit && options.hash.limit < context.length) {
                context.length = options.hash.limit;
            }
            let iteration = 0;
            while (iteration < context.length) {
                data.index = iteration;
                data.last = false;
                data.first = false;
                if (iteration == 0) {
                    data.first = true;
                }
                if (iteration == context.length - 1) {
                    data.last = true;
                }
                if (isObject && objectKeys) {
                    data.key = objectKeys[iteration];
                }
                result += options.fn(context[iteration], {
                    data: data
                });
                iteration++;
            }
        }
        return result;
    } catch (error) {
        return options.fn(error);
    }
}
