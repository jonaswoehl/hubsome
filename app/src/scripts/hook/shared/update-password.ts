import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import session from "@src/scripts/session/index.js";

/**
 * sets or clears the credential of a member, a user or a member template resource
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    password: string | null
): Promise<void> {
    if (typeof password === "string" && password.length === 0) {
        throw "an empty password can not be set - pass null to remove it instead";
    }
    await database.shared.data.updateProperty(
        resource,
        resourceUuid,
        "password",
        password === null ? null : await shared.credential.hash(password)
    );
    await core.cache.core.initializeResource(resource);
    const sessionIds = session.registry.getSessionIdsByResource(resourceUuid);
    for (const sessionId of sessionIds) {
        await core.cache.session.rebuild(
            resource === "user" ? "backend" : "frontend",
            sessionId
        );
    }
}
