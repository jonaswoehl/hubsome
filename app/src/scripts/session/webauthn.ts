import type { Setting } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

export interface RelyingParty {
    rpID: string;
    rpName: string;
    origin: string;
}

/**
 * derives the WebAuthn relying party configuration from the instances settings
 */
export function getRelyingParty(): RelyingParty {
    const setting = core.cache.core.get<Setting>("setting");
    const { url, name } = setting.core.link.root;
    return {
        rpID: new URL(url).hostname,
        rpName: name,
        origin: url
    };
}
