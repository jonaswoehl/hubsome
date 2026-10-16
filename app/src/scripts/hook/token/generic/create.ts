import type { EventHookOptions, ResourceIdentifier, ResourceUUID, Setting, Token } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";

import { type GenericToken, toGenericToken } from "./shared.js";
import { recordEvent } from "../../event/shared.js";

/** a token handed in by the caller has to be at least this long to be worth anything as a secret */
const tokenLengthMin = 16;

/**
 * creates a generic token for a resource - see ./shared.ts. the returned `token` is the only time the
 * secret is available in plain text
 */
export default async function (tokenData: {
    resource: ResourceIdentifier;
    resource_uuid: ResourceUUID;
    /** what the token is for - `token/generic/verify` only accepts it for the same scope */
    scope: string;
    /** what the token is called, e.g. the device it is used on */
    name?: string | null;
    /** whatever else the caller wants to keep along with the token */
    config?: Record<string, any> | null;
    expires_at?: Date | null;
    /**
     * the secret to use instead of a generated one, e.g. in a format that is easier to type - it has
     * to be random enough on its own
     */
    token?: string;
}, options?: EventHookOptions): Promise<{ token: string; data: GenericToken }> {
    if (!tokenData.scope) {
        throw "a generic token needs a scope";
    }
    if (tokenData.token !== undefined && tokenData.token.length < tokenLengthMin) {
        throw `a generic token needs at least ${tokenLengthMin} characters`;
    }
    const setting = core.cache.core.get<Setting>("setting");
    const token = tokenData.token ?? shared.token.create(setting.core.security.token.length);
    const uuid = await database.token.data.create({
        resource: tokenData.resource,
        resource_uuid: tokenData.resource_uuid,
        type: "generic",
        // stored as its hash - see `tokenTypeHashed`
        token,
        name: tokenData.name ?? null,
        scope: tokenData.scope,
        config: tokenData.config ?? null,
        ...(tokenData.expires_at ? { expires_at: tokenData.expires_at } : {})
    });
    await core.cache.core.initializeResource("token");
    // recorded on what the token belongs to
    await recordEvent({
        resource: tokenData.resource,
        resource_uuid: tokenData.resource_uuid,
        event: "token/create",
        data: {
            token_uuid: uuid,
            type: "generic",
            scope: tokenData.scope,
            name: tokenData.name ?? null,
            expires_at: tokenData.expires_at ?? null
        }
    }, options?.event);
    const created = core.cache.core.getResourceByKey<Token>("token", "uuid", uuid);
    return { token, data: toGenericToken(created) };
}
