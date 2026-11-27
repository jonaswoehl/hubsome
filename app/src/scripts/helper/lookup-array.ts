import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

export const scope: HelperScope = "shared";

export default function (
    array: any[],
    key: string,
    value: any,
    options: HelperOptions
): string | void {
    try {
        if (!Array.isArray(array)) {
            throw "expecting array as input";
        }
        if (Array.isArray(array)) {
            const result = array.find(function (item) {
                if (typeof item !== "object") {
                    return false;
                }
                return item[key] === value;
            });
            if (!result) {
                return;
            }
            if (options.fn) {
                return options.fn(result);
            }
            return result;
        }
    } catch (error) {}
}
