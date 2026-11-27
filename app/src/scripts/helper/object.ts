import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

export const scope: HelperScope = "shared";

export default function (
    method: string,
    object: object,
    options: HelperOptions
): any {
    try {
        if (!object) {
            throw "no object provided";
        }
        if (typeof object !== "object") {
            throw "invalid object provided";
        }
        switch (method) {
            case "keys":
                if (options.hash.output) {
                    switch (options.hash.output) {
                        case "length":
                            return Object.keys(object).length;
                    }
                }
                return Object.keys(object);
            default:
                throw "unsupported method";
        }
    } catch (error) {
        return "";
    }
}
