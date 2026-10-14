import type { Token, TokenInsert, TokenType, TokenTypeHashed } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

/**
 * creates a token of a type stored in plain text. a hashed type (`TokenTypeHashed`) is created by a
 * hook of its own (`token/access/create`, `token/generic/create`) - the token returned here is read
 * back from the cache, which for a hashed type only holds the hash, so the token itself would be lost
 */
export default async function (
    tokenData: Omit<Extract<TokenInsert, { type: Exclude<TokenType, "generic"> }>, "token" | "type"> & {
        type: Exclude<TokenType, TokenTypeHashed>;
    },
    validity?: number
): Promise<Token> {
    if (database.token.data.isHashedType(tokenData.type as TokenType)) {
        throw `a token of type ${tokenData.type} is created by token/${tokenData.type}/create`;
    }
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
