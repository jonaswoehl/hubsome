import type { HelperScope } from "@types";

export const scope: HelperScope = "shared";

export default function () {
    const string = Array.from(arguments);
    let result = "";
    if (string.length > 0) {
        string.pop();
        for (const item of string) {
            if (!item) {
                continue;
            }
            result += item;
        }
    }
    return result;
}
