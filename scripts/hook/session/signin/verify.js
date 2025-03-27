import * as core from "../../../core/index.js";
import * as database from "../../../database/index.js";
import * as session from "../../../session/index.js";
import * as shared from "../../../shared/index.js";

/**
 * validates if the token for a signin via email link is valid and updates the session store
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {string} token
 * @returns {Promise<{issuer:object,resource:import("@hubsome/types").ResourceIdentifier,token:import("@hubsome/types").Token}>}
 */
export default async function (sessionId, token) {
    try {
        // verify the token
        // if it is invalid, throw an error
        try {
            await database.token.data.verify(token);
        } catch (error) {
            throw new shared.status.Status(403);
        }
        const tokenData = await database.token.data.getByToken(token);
        // avoid tracking of signin event if the token was generated as part of the impersonation from the backend
        if (
            tokenData.config === null ||
            (typeof tokenData.config === "object" &&
                !tokenData.config.impersonate)
        ) {
            // create a record in the event table
            await database.event.data.create(
                tokenData.resource,
                tokenData.resource_uuid,
                "signin"
            );
        }
        const setting = core.cache.core.get("setting");
        if (setting.core.security.session.signin.token.window_offset) {
            setTimeout(function () {
                // destroy the token after it was used successfully for signing in
                database.token.data.destroy(tokenData.resource, token);
            }, setting.core.security.session.signin.token.window_offset);
        } else {
            // destroy the token after it was used successfully for signing in
            await database.token.data.destroy(tokenData.resource, token);
        }
        // clear the cache for the session id in case one already exists (e.g. already signed in to the backend) and to force a rebuild
        core.cache.session.clearBySession(sessionId);
        session.registry.register(
            sessionId,
            tokenData.resource,
            tokenData.resource_uuid
        );
        const issuer = core.cache.core
            .get(tokenData.resource)
            .find(function (item) {
                return item.uuid === tokenData.resource_uuid;
            });
        return {
            issuer: issuer,
            resource: tokenData.resource,
            token: tokenData
        };
    } catch (error) {
        throw error;
    }
}
