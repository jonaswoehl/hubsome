import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

export const scope: HelperScope = "shared";

export default function (
    method:
        | "at"
        | "new"
        | "length"
        | "some"
        | "filter"
        | "findIndex"
        | "includes"
        | "from"
        | "concat"
        | "join"
        | "sum",
    array: any[],
    options: HelperOptions
): any {
    try {
        if (
            !Array.isArray(array) &&
            !["concat", "from", "new"].includes(method)
        ) {
            throw "input is no array";
        }
        switch (arguments.length) {
            case 2:
                options = arguments[1];
                break;
        }
        switch (method) {
            case "at":
                return array.at(options.hash.index);
            case "new":
                return new Array(array).fill(options.hash.fill ?? null);
            case "length":
                return array.length;
            case "some":
                return array.some(function (item) {
                    if (!item) {
                        return false;
                    }
                    if (options.hash.regex) {
                        const regex = new RegExp(options.hash.regex, "g");
                        if (!options.hash.key) {
                            return regex.test(item);
                        }
                        return regex.test(item[options.hash.key]);
                    }
                    if (options.hash.key) {
                        return item[options.hash.key] == options.hash.match;
                    }
                    return item === options.hash.match;
                });
            case "filter":
                const filtered = array.filter(function (item) {
                    if (options.hash.regex) {
                        const regex = new RegExp(options.hash.regex);
                        return regex.test(item);
                    }
                    return item[options.hash.key] === options.hash.match;
                });
                if ("index" in options.hash) {
                    if (filtered.length < options.hash.index + 1) {
                        throw "array length smaller than index";
                    }
                    return filtered[options.hash.index];
                }
                return filtered;
            case "findIndex":
                return array.findIndex(function (item) {
                    return item == options.hash.match;
                });
            case "includes":
                return array.includes(options.hash.match);
            case "from":
                array = [...arguments].slice(1, -1);
                options = arguments[arguments.length - 1];
                return array;
            case "concat":
                // only add non-empty items to the list
                array = (arguments[1] ?? []).concat(
                    ...[...arguments].slice(2, -1).filter(item => item !== null && item !== undefined)
                );
                options = arguments[arguments.length - 1];
                return array;
            case "join":
                if (!options.hash.separator) {
                    throw "missing separator";
                }
                return array.join(options.hash.separator);
            case "sum":
                if (!options.hash.key) {
                    throw "missing key property";
                }
                let result = 0;
                for (const item of array) {
                    let current = item;
                    for (const layer of options.hash.key.split(".")) {
                        if (layer in current) {
                            result += current[layer];
                        } else {
                            current = current[layer.split(".").at(0)];
                        }
                    }
                }
                return result;
        }
    } catch (error) {
        return "";
    }
}
