import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import session from "@src/scripts/session/index.js";

export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    password: string
): Promise<void> {
    await database.shared.data.updateProperty(
        resource,
        resourceUuid,
        "password",
        shared.password.encrypt(password)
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
