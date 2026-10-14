import type { Token } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";

/**
 * a `generic` token is a long lived secret an extension hands out for a purpose of its own, e.g. an
 * app password a calendar app signs in with. like an api access token it is never stored in plain
 * text (see `tokenTypeHashed` in scripts/database/token/data.ts): the `token` column holds its
 * sha-256, and the secret itself is only returned once, by `token/generic/create`.
 *
 * its `scope` tells the purposes apart, so a token handed out for one of them is never accepted for
 * another one - only a generic token has one
 */

/** the stored form of a generic token without its hash - what is handed to the caller */
export type GenericToken = Omit<Token, "token">;

export function toGenericToken(token: Token): GenericToken {
    const { token: _hash, ...rest } = token;
    return rest;
}

/** every generic token of a scope that has not yet expired, from the core cache */
export function getGenericTokenOfScope(scope: string): Token[] {
    const now = Date.now();
    return (core.cache.core.get<Token>("token") ?? []).filter(function (item) {
        return item.type === "generic"
            && item.scope === scope
            && (!item.expires_at || new Date(item.expires_at).getTime() > now);
    });
}
