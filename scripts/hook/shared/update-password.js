import { updateProperty } from "../../database/shared/data.js";
const database = {
    shared: {
        data: {
            updateProperty
        }
    }
}

import { initializeDatabaseResource, initializeDatabaseAdvisor, initializeDatabaseMember, initializeDatabaseUser } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

import { encrypt } from "../../shared/password.js";

import { getSessionIdsByResource } from "../../session/registry.js";
const session = {
    registry: {
        getSessionIdsByResource
    }
}

export default async function (resource, resourceUuid, password) {
    console.log(arguments)
    await database.shared.data.updateProperty(resource, resourceUuid, "password", encrypt(password));
    switch (resource) {
        case "advisor":
            await initializeDatabaseAdvisor();
            break;
        case "member":
            await initializeDatabaseMember();
            break;
        case "user":
            await initializeDatabaseMember();
            break;
    }
    const sessionIds = session.registry.getSessionIdsByResource(resourceUuid);
    for (const sessionId of sessionIds) {
        await core.cache.session.rebuild(resource === "user" ? "backend" : "frontend", sessionId)
    }
    return true
}