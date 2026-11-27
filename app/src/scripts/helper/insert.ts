import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

export const scope: HelperScope = "shared";

export default function (
    this: any,
    target: string,
    options: HelperOptions
): void {
    const { overwrite } = options.hash;
    if (!options.data.root.insert) {
        options.data.root.insert = {};
    }
    if (
        !overwrite &&
        target in options.data.root.insert &&
        typeof options.data.root.insert[target] === "string"
    ) {
        options.data.root.insert[target] += options.fn(this);
    } else {
        options.data.root.insert[target] = options.fn(this);
    }
}
