import type { Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

export function create(token: string): string {
    const setting = core.cache.core.get<Setting>("setting");
    const url = new URL("/signin", setting.core.link.root.url);
    url.searchParams.set("token", token);
    return url.toString()
}
