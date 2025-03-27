import { updateProperty } from "../../database/shared/data.js";
const database = {
    shared: {
        data: {
            updateProperty
        }
    }
};

import { initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

import { encrypt } from "../../shared/password.js";

import { getSessionIdsByResource } from "../../session/registry.js";
const session = {
    registry: {
        getSessionIdsByResource
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {string} password
 * @returns {Promise<void>}
 */
export default async function (resource, resourceUuid, password) {
    await database.shared.data.updateProperty(
        resource,
        resourceUuid,
        "password",
        encrypt(password)
    );
    await initializeResource(resource);
    const sessionIds = session.registry.getSessionIdsByResource(resourceUuid);
    for (const sessionId of sessionIds) {
        await core.cache.session.rebuild(
            resource === "user" ? "backend" : "frontend",
            sessionId
        );
    }
}
