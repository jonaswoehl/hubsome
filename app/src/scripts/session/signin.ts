import type { Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { getPathLocal } from "@src/scripts/shared/redirect.js";

/** where the link of a password reset email points by default */
export const pathResetUrlDefault = "/password-reset";

/**
 * builds the link a signin email carries
 */
export function createUrl(token: string): string {
    const setting = core.cache.core.get<Setting>("setting");
    const url = new URL("/signin", setting.core.link.root.url);
    url.searchParams.set("token", token);
    return url.toString();
}

/**
 * builds the link a password reset email carries - to a page of the instance only: a path from outside (`?path=` of
 * `POST /password-reset`) that leads elsewhere is dropped, so a mail never sends a token to another site
 */
export function createResetUrl(token: string, path?: string | null): string {
    const setting = core.cache.core.get<Setting>("setting");
    const url = new URL(getPathLocal(path) ?? pathResetUrlDefault, setting.core.link.root.url);
    url.searchParams.set("token", token);
    return url.toString();
}
