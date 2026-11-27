import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

export const scope: HelperScope = "backend";

export default function (
    this: any,
    key: string,
    options: HelperOptions
): boolean {
    try {
        let context = this;
        if (options.hash.resource) {
            context = options.hash.resource;
        }
        if (context.version) {
            return true;
        }
        if (!context.parent) {
            return true;
        }
        return context[key] !== context.parent[key];
    } catch (error) {
        return false;
    }
}
