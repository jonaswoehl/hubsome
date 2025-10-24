import type { Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

export function create(token: string): URL {
    const setting = core.cache.core.get<Setting>("setting");
    return new URL(`/signin/${token}`, setting.core.link.root.url);
}
