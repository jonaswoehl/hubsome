import type { EventHookOptions, ResourceIdentifier, ResourceUUID, TokenType } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { getMemberTokenSessionKey } from "@src/scripts/route/context.js";

import { recordEvent } from "../event/shared.js";

/**
 * the token types worth a place in the history: credentials somebody created on purpose, which last -
 * every other type is short-lived and created on its own (signin links, passkey challenges, ...)
 */
const tokenTypeRecorded: TokenType[] = ["access", "generic"];

/**
 * deletes a token of any type
 */
export default async function (
    tokenUuid: ResourceUUID,
    /** for the token types recorded (see `tokenTypeRecorded`) - `event: false` records nothing */
    options?: EventHookOptions
): Promise<void> {
    const tokenData = await database.token.data.get(tokenUuid);
    await database.token.data.remove(tokenUuid);
    await core.cache.core.removeResource("token", tokenUuid);
    await core.cache.core.initializeResource("token");
    
    /**
     * the resources whose cached records list their tokens - their cache is rebuilt along with the token
     * cache, so a deleted token disappears from them as well (e.g. `API.token`)
     */
    const resourceListingToken: ResourceIdentifier[] = ["api"];

    if (tokenData && resourceListingToken.includes(tokenData.resource)) {
        await core.cache.core.initializeResource(tokenData.resource);
    }
    // a revoked member token gets no answer from its context any more
    if (tokenData?.type === "access" && tokenData.resource !== "api") {
        core.cache.session.clearBySession(getMemberTokenSessionKey(tokenUuid), "frontend");
    }
    await core.cache.session.rebuild("backend");
    if (tokenData && tokenTypeRecorded.includes(tokenData.type)) {
        await recordEvent({
            resource: tokenData.resource,
            resource_uuid: tokenData.resource_uuid,
            event: "token/delete",
            data: {
                token_uuid: tokenData.uuid,
                type: tokenData.type,
                ...(tokenData.type === "generic" ? { scope: tokenData.scope ?? null } : {}),
                name: tokenData.name ?? null
            }
        }, options?.event);
    }
}
