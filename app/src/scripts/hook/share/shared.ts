import type { ShareLink, Setting, Share } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";

/**
 * a share together with the token that opens it and its public link
 */
export async function toShareLink(shareData: Share): Promise<ShareLink | null> {
    const tokenData = await database.token.data.get(shareData.token_uuid);
    if (!tokenData) {
        return null;
    }
    const setting = core.cache.core.get<Setting>("setting");
    return {
        ...shareData,
        token: tokenData.token,
        url: `${setting.core.link.root.url ?? ""}/share?token=${encodeURIComponent(tokenData.token)}`
    };
}
