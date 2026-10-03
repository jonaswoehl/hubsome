import type { Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/** where the link of a password reset email points by default */
export const pathDefault = "/password-reset";

/**
 * builds the link a password reset email carries
 */
export function create(token: string, path?: string | null): string {
    const setting = core.cache.core.get<Setting>("setting");
    const url = new URL(path || pathDefault, setting.core.link.root.url);
    url.searchParams.set("token", token);
    return url.toString();
}
