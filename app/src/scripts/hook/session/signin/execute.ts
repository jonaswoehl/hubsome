import type {
    ResourceUUID,
    SessionId,
    SessionIssuer,
    SessionIssuerResource
} from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import database from "@src/scripts/database/index.js";
import session from "@src/scripts/session/index.js";
import webhook from "@src/scripts/webhook/index.js";

export default async function (
    sessionId: SessionId,
    issuerUuid: ResourceUUID,
    issuerResource: SessionIssuer
): Promise<void> {
    const issuerData = core.cache.core.getResourceByKey<SessionIssuerResource>(
        issuerResource,
        "uuid",
        issuerUuid
    );
    const sessionData = await database.session.data.getBySessionId(sessionId);
    if (!sessionData) {
        throw `can not find session with id ${sessionId}`;
    }
    const sessionDataUpdated = await session.registry.registerIssuer(
        sessionData.data,
        issuerResource,
        issuerUuid,
        issuerResource === "user" ? "backend" : "frontend"
    );
    await database.session.data.updateData(sessionId, sessionDataUpdated);
    const eventUuid = await database.event.data.create({
        resource: issuerResource,
        resource_uuid: issuerData.uuid,
        created_by: issuerData.uuid,
        event: "signin"
    });
    webhook.dispatch.dispatchEventByUuid(eventUuid);
    session.registry.register(sessionId, issuerResource, issuerUuid);
    // a user signs in to the backend, everybody else to the frontend - the cache of that side is built anew
    const target = issuerResource === "user" ? "backend" : "frontend";
    const cacheOriginal = core.cache.session.get(sessionId, target);
    if (!cacheOriginal) {
        throw `session with id ${sessionId} not found in cache`;
    }
    await core.cache.session.rebuild(target, sessionId, {
        session_data_updated: sessionDataUpdated
    });
}
