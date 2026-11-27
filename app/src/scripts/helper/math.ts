import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

export const scope: HelperScope = "shared";

export default function (
    method: string,
    input: number | string,
    options: HelperOptions
): number | void {
    try {
        switch (method) {
            case "round":
                if ("decimal" in options.hash === false) {
                    throw 'missing "decimal" parameter';
                }
                if (typeof input === "string") {
                    input = parseInt(input);
                }
                return parseFloat(input.toFixed(options.hash.decimal));
            default:
                throw "unsupported method";
        }
    } catch (error) {}
}
