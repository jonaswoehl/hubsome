import type { APIToken, Token } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/**
 * an `access` token is the key a client authenticates against an api with, as a `Bearer`. it is never
 * stored in plain text (see `tokenTypeHashed` in scripts/database/token/data.ts): the `token` column
 * holds its sha-256, and the secret itself is only returned once, by `token/access/create` - a lost
 * one is replaced rather than shown again. an api can hold several, so a client can be moved to a
 * new token before the old one is revoked - through `token/delete`, like any other token
 */

/** the stored form of an access token without its hash - what is handed to the caller */
export function toAccessToken(token: Token): APIToken {
    const { token: _hash, ...rest } = token;
    return rest;
}

/** every access token of an api that has not yet expired, from the core cache - newest first */
export function getAccessTokenOfApi(apiUuid?: string): Token[] {
    const now = Date.now();
    return (core.cache.core.get<Token>("token") ?? [])
        .filter(function (item) {
            return item.type === "access"
                && item.resource === "api"
                && (!apiUuid || item.resource_uuid === apiUuid)
                && (!item.expires_at || new Date(item.expires_at).getTime() > now);
        })
        .sort((first, second) => new Date(second.created_at).getTime() - new Date(first.created_at).getTime());
}

/** after a token was created or removed - the api lists its tokens, and so does the backend session */
export async function refreshAccessTokenCache(): Promise<void> {
    for (const resource of ["api", "token"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
