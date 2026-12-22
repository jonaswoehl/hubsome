import type { Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/**
 * the address of the website without a slash at its end, e.g. `https://example.com` - for a path to be added to it
 */
export function getRootUrl(): string {
    return String(core.cache.core.get<Setting>("setting").core.link.root.url ?? "").replace(/\/+$/, "");
}
