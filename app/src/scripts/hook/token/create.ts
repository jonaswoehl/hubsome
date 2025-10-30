import type { Token, TokenInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (
    tokenData: Omit<TokenInsert, "token">,
    validity?: number
): Promise<Token> {
    let length;
    switch (tokenData.type) {
        case "signin":
        case "preview":
        default:
            length = 20;
            break;
    }
    const token = shared.token.create(length);
    const uuid = await database.token.data.create({
        ...tokenData,
        token
    });
    core.cache.core.addResource("token", uuid);
    await core.cache.core.initializeResource("token");
    await core.cache.session.rebuild("backend");
    return core.cache.core.getResourceByKey<Token>("token", "uuid", uuid);
}
