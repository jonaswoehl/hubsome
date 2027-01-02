import type { HelperOptions, HelperScope } from "@types";

import { getInstanceAllowed } from "@src/scripts/ai/service.js";

export const scope: HelperScope = "backend";

/**
 * whether an active ai instance answers the signed in user, for the functions of the ai - whether their role has them is
 * up to `can`.
 * usage:
 * {{#if (aiAvailable)}}
 */
export default function (options: HelperOptions): boolean {
    return getInstanceAllowed(options?.data?.root?.session?.user?.uuid ?? null).length > 0;
}
