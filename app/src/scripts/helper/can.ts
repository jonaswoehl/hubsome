import type { HelperScope } from "@types";
import type { HelperOptions } from "@types";

import { filterByQuery } from "@src/scripts/shared/filter.js";

export const scope: HelperScope = "backend";

/**
 * checks whether the role of the signed in user grants access to a component.
 * usage:
 * {{#if (can "page")}} - true if the role has the component with the code `page`
 * {{#if (can permission)}} - an empty permission always passes, e.g. for items without a component
 */
export default function (
    permission: string | HelperOptions | undefined,
    options?: HelperOptions
): boolean {
    if (arguments.length === 1) {
        options = permission as HelperOptions;
        permission = undefined;
    }
    if (!permission) {
        return true;
    }
    const component = options?.data?.root?.session?.user?.role?.component;
    if (!component) {
        return false;
    }
    return (filterByQuery<unknown[]>(component, `code:${permission}`)?.length ?? 0) > 0;
}
