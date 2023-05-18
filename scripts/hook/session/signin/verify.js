import * as core from "../../../core/index.js";
import * as database from "../../../database/index.js";
import * as session from "../../../session/index.js";
import * as shared from "../../../shared/index.js";

export default async function(sessionId, token) {
    try {
        // verify the token
        // if it is invalid, throw an error
        try {
            await database.token.data.verify(token);
        } catch(error) {
            throw new shared.status.Status(403)
        }
        const tokenData = await database.token.data.getByToken(token);
        // avoid tracking of signin event if the token was generated as part of the impersonation from the backend
        if (tokenData.config === null || (typeof tokenData.config === "object" && !tokenData.config.impersonate)) {
            // create a record in the event table
            await database.event.data.create(tokenData.resource, tokenData.resource_uuid, "signin");
        }
        // destroy the token after it was used successfully for signing in
        await database.token.data.destroy(tokenData.resource, token);
        // clear the cache for the session id in case one already exists (e.g. already signed in to the backend) and to force a rebuild
        core.cache.session.clearBySession(sessionId);
        session.registry.register(sessionId, tokenData.resource, tokenData.resource_uuid);
        const issuer = await database[tokenData.resource].data.get(tokenData.resource_uuid);
        return {
            issuer: issuer,
            resource: tokenData.resource,
            token: tokenData
        }
    } catch(error) {
        throw error
    }
}