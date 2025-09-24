import type {
    ResourceBase,
    ResourceIdentifier,
    SessionId,
    Setting,
    Token
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";

/**
 * validates if the token for a signin via email link is valid and updates the session store
 */
export default async function (
    sessionId: SessionId,
    token: string
): Promise<{
    issuer: ResourceBase;
    resource: ResourceIdentifier;
    token: Token;
}> {
    // verify the token
    // if it is invalid, throw an error
    try {
        await database.token.data.verify(token);
    } catch (error) {
        throw new shared.status.Status(403);
    }
    const tokenData = await database.token.data.getByToken(token);
    if (!tokenData) {
        throw `can not find token ${token}`;
    }
    const tokenExtended = await database.token.shared.extend(tokenData);
    // avoid tracking of signin event if the token was generated as part of the impersonation from the backend
    if (
        tokenExtended.config === null ||
        (typeof tokenExtended.config === "object" &&
            !tokenExtended.config.impersonate)
    ) {
        // create a record in the event table
        await database.event.data.create({
            resource: tokenExtended.resource,
            resource_uuid: tokenExtended.resource_uuid,
            event: "signin"
        });
    }
    const setting = core.cache.core.get<Setting>("setting");
    if (setting.core.security.session.signin.token.window_offset) {
        setTimeout(function () {
            // destroy the token after it was used successfully for signing in
            database.token.data.destroy(tokenExtended.resource, token);
        }, setting.core.security.session.signin.token.window_offset);
    } else {
        // destroy the token after it was used successfully for signing in
        await database.token.data.destroy(tokenExtended.resource, token);
    }
    // clear the cache for the session id in case one already exists (e.g. already signed in to the backend) and to force a rebuild
    core.cache.session.clearBySession(sessionId);
    session.registry.register(
        sessionId,
        tokenExtended.resource,
        tokenExtended.resource_uuid
    );
    const issuer = core.cache.core
        .get<ResourceBase>(tokenExtended.resource)
        ?.find(function (item) {
            return item.uuid === tokenExtended.resource_uuid;
        });
    if (!issuer) {
        throw `can not find ${tokenExtended.resource} with uuid ${tokenExtended.resource_uuid}`;
    }
    return {
        issuer,
        resource: tokenData.resource,
        token: tokenExtended
    };
}
