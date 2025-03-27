import * as core from "../../../core/index.js";
import * as database from "../../../database/index.js";
import * as session from "../../../session/index.js";

/**
 *
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {import("@hubsome/types").ResourceUUID} issuerUuid
 * @param {import("@hubsome/types").ResourceIdentifier} issuerResource
 * @returns {Promise<void>}
 */
export default async function (sessionId, issuerUuid, issuerResource) {
    const issuerData = core.cache.core.getResourceByKey(
        issuerResource,
        "uuid",
        issuerUuid
    );
    const sessionData = await database.session.data.getBySessionId(sessionId);
    const sessionDataUpdated = await session.registry.registerIssuer(
        sessionData.data,
        issuerResource,
        issuerUuid,
        issuerResource === "user" ? "backend" : "frontend"
    );
    await database.session.data.updateData(sessionId, sessionDataUpdated);
    await database.event.data.create(issuerResource, issuerData.uuid, "signin");
    session.registry.register(sessionId, issuerResource, issuerUuid);
    const cacheOriginal = core.cache.session.get(sessionId, "frontend");
    cacheOriginal.session = sessionDataUpdated;
    await core.cache.session.rebuild("frontend", sessionId);
    const cache = core.cache.session.get(sessionId, "frontend");
}
