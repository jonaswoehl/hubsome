/**
 * the operands of a filter query - where several begin at the same position, the longest is listed first
 * (`!::` before `!:`, `::` before `:`)
 */
export const filterOperand = [":REGEX:", "!::", "!:", "::", "<:", ">:", "<", ">", ":"] as const;
export type FilterOperand = (typeof filterOperand)[number];

/**
 * the operand of a condition of a filter query: the first one after the key, the longest at that position. the
 * value is everything after it, so it may hold operands itself (`url:https://…`, `time:10:30`)
 */
export function findFilterOperand(condition: string): { operand: FilterOperand; index: number } | null {
    let result: { operand: FilterOperand; index: number } | null = null;
    for (const operand of filterOperand) {
        const index = condition.indexOf(operand);
        if (index !== -1 && (!result || index < result.index)) {
            result = { operand, index };
        }
    }
    return result;
}

export function filterByQuery<T>(
    data: any,
    query: string,
    options?: {
        /** allows setting a custom query separator
         * the defaults are `,` and `, `
         */
        query_separator?: string;
    }
): (T extends void ? any : T)[] | null {
    try {
        if (!data) {
            throw "invalid data";
        }
        if (!query) {
            throw "missing query";
        }
        if (!Array.isArray(data)) {
            data = [data];
        }
        // strip away the whitespaces and get multiple filter options if present
        const filterItems = query.split(
            options?.query_separator ?? /,(?=[^,].*:)/gm
        );
        // check if multiple filter options where found
        if (filterItems.length > 0) {
            // filter for each filter option one by one
            // the order of the filter queries matters
            for (const item of filterItems) {
                // `a:1, b:2` as well as `a:1,b:2` - the space after the comma is no part of the key
                filterContext(data, item.trimStart());
            }
        } else {
            // only filter once
            filterContext(data, query);
        }

        /**
         * shared function that applies the detected filter
         */
        function filterContext(contextModified: any[], filterQuery: string) {
            // get each key and value of the individual filter query
            let method: string | null;
            const regexMethod = /^(?!TYPE_)[A-Z].*?(?=\()/gm;
            if (regexMethod.test(filterQuery)) {
                method =
                    filterQuery.match(regexMethod)?.[0].toLowerCase() ?? null;
                filterQuery = filterQuery
                    .replace(regexMethod, "")
                    .replace(/^\(|\)$/gm, "");
            }

            const found = findFilterOperand(filterQuery);
            if (!found) {
                throw `no operand found in filter query ${filterQuery}`;
            }
            const { operand, index: operandIndex } = found;

            let key: any = filterQuery.slice(0, operandIndex);
            let value: any = filterQuery.slice(operandIndex + operand.length);
            switch (value) {
                case "true":
                case "false":
                    if (/true|false/g.test(value)) {
                        value = value === "true";
                    }
                    break;
                case "null":
                    value = null;
                    break;
            }
            const itemType: (string | null)[] = [];
            const regexType = /(?<=TYPE_).*?(?=\()/gm;
            if (regexType.test(key)) {
                itemType.push(
                    key
                        .match(regexType)?.[0]
                        .toLowerCase()
                        .replace(/^\(|\)$/gm, "")
                );
                key = key.match(/(?<=\().*?(?=\))/gm)?.[0] ?? "";
            } else {
                itemType.push(null);
            }
            if (regexType.test(value)) {
                itemType.push(
                    value
                        .match(regexType)?.[0]
                        .toLowerCase()
                        .replace(/^\(|\)$/gm, "")
                );
                value = value.match(/(?<=\().*?(?=\))/gm)?.[0] ?? "";
            } else {
                itemType.push(null);
            }
            // enable the use of booleans by converting them from type "string" to "boolean"
            let level = null;
            if (/\./g.test(key)) {
                level = key.split(".");
                applyFilter(contextModified, level);
            } else {
                applyFilter(contextModified, key);
            }

            function applyFilter(
                contextModified: any[],
                key: string[] | string
            ) {
                // filtering
                data = contextModified.filter(function (item) {
                    if (
                        Array.isArray(key) &&
                        key[0] !== undefined &&
                        typeof item[key[0]] === "object"
                    ) {
                        // ----------
                        // multi dimensional filters
                        // ----------
                        try {
                            let object = item[key[0]];
                            // start with an offset of one index since the [0] is the identifier of the root object
                            for (const keyItem of key.slice(1)) {
                                // check if the current level is present as object key in the current iteration
                                if (method && Array.isArray(object)) {
                                    switch (method) {
                                        case "some":
                                            return object.some(function (item) {
                                                return item[keyItem] == value;
                                            });
                                    }
                                }
                                if (keyItem in object) {
                                    // overwrite the root object for the next iteration step
                                    object = object[keyItem];
                                } else {
                                    // exit the iterations to return false for the filter item
                                    throw "not found";
                                }
                            }
                            // when all keys where processed, the array item can be marked as true to remain in the filter
                            return processResult(object, value);
                        } catch (error) {
                            // an error was thrown which means that the filter does not apply, so "false" can be returned
                            return false;
                        }
                    } else {
                        // ----------
                        // one dimensional filter
                        // ----------
                        if (typeof key !== "string") {
                            throw `key is of type ${typeof key}`;
                        }
                        return processResult(item[key], value);
                    }

                    /**
                     * evaluates the result of the operand operation
                     */
                    function processResult(item: any, value: any): boolean {
                        if (value === undefined) {
                            return true;
                        }
                        const [keyType, valueType] = itemType;
                        if (keyType) {
                            switch (keyType) {
                                case "date":
                                    item = new Date(item);
                                    break;
                                case "int":
                                    item = parseInt(item);
                                    break;
                            }
                        }
                        if (valueType) {
                            switch (valueType) {
                                case "date":
                                    value = new Date(value);
                                    break;
                                case "int":
                                    value = parseInt(value);
                                    break;
                            }
                        }
                        switch (operand) {
                            case ":REGEX:":
                                const regex = new RegExp(value, "gm");
                                return regex.test(item);
                            case ":":
                                return item == value;
                            case "::":
                                return item === value;
                            case ">":
                                return item > value;
                            case "<":
                                return item < value;
                            case ">:":
                                return item >= value;
                            case "<:":
                                return item <= value;
                            case "!:":
                                return item != value;
                            case "!::":
                                return item !== value;
                            default:
                                throw "no operand found";
                        }
                    }
                });
            }
        }
        return data.length > 0 ? data : null;
    } catch (error) {
        throw error;
    }
}

export function removeCircularReferences(
    object: Record<string, any> | null,
    replacer?: Function
) {
    "use strict";

    // Make a deep copy of an object or array, assuring that there is at most
    // one instance of each object or array in the resulting structure. The
    // duplicate references (which might be forming cycles) are replaced with
    // an object of the form

    //      {"$ref": PATH}

    // where the PATH is a JSONPath string that locates the first occurance.

    // So,

    //      const a = [];
    //      a[0] = a;
    //      return JSON.stringify(JSON.decycle(a));

    // produces the string '[{"$ref":"$"}]'.

    // If a replacer function is provided, then it will be called for each value.
    // A replacer function receives a value and returns a replacement value.

    // JSONPath is used to locate the unique object. $ indicates the top level of
    // the object or array. [NUMBER] or [STRING] indicates a child element or
    // property.

    const objects = new WeakMap(); // object to path mappings

    return (function derez(value, path) {
        // The derez function recurses through the object, producing the deep copy.
        let old_path; // The path of an earlier occurance of value
        let nu: Record<string, any> | any[]; // The new object or array
        // If a replacer function was provided, then call it to get a replacement value.
        if (replacer !== undefined) {
            value = replacer(value);
        }
        // typeof null === "object", so go on if this value is really an object but not
        // one of the weird builtin objects.
        if (
            typeof value === "object" &&
            value !== null &&
            !(value instanceof Boolean) &&
            !(value instanceof Date) &&
            !(value instanceof Number) &&
            !(value instanceof RegExp) &&
            !(value instanceof String)
        ) {
            // If the value is an object or array, look to see if we have already
            // encountered it. If so, return a {"$ref":PATH} object. This uses an
            // ES6 WeakMap.
            old_path = objects.get(value);
            if (old_path !== undefined) {
                return { $ref: old_path };
            }
            // Otherwise, accumulate the unique value and its path.
            objects.set(value, path);
            // If it is an array, replicate the array.
            if (Array.isArray(value)) {
                nu = [];
                value.forEach(function (element, i) {
                    (nu as any[])[i] = derez(element, path + "[" + i + "]");
                });
            } else {
                // If it is an object, replicate the object.
                nu = {} as Record<string, any>;
                Object.keys(value).forEach(function (name) {
                    (nu as Record<string, any>)[name] = derez(
                        (value as Record<string, any>)[name],
                        path + "[" + JSON.stringify(name) + "]"
                    );
                });
            }
            return nu;
        }
        return value;
    })(object, "$");
}
