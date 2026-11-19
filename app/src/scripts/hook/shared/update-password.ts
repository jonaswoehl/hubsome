import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import session from "@src/scripts/session/index.js";
import twoFactorRemove from "@src/scripts/hook/two-factor/remove.js";

/**
 * sets or clears the credential of a member, a user or a member template resource - clearing it removes the second
 * factor of the account as well.
 *
 * every other signin of the account ends with it: its sessions in other browsers and the tokens of its apps and
 * devices - whoever knew the former password, or took over a session with it, is out
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    password: string | null,
    options?: {
        /** the session of the request that changes it - it stays signed in */
        session_keep?: string | null;
    }
): Promise<void> {
    if (typeof password === "string" && password.length === 0) {
        throw "an empty password can not be set - pass null to remove it instead";
    }
    if (typeof password === "string" && password.length < config.signin.password.length_min) {
        throw new shared.status.Status(400, `a password needs at least ${config.signin.password.length_min} characters`);
    }
    // without a password there is no signin left that a second factor could guard
    if (password === null) {
        await twoFactorRemove(resource, resourceUuid);
    }
    await database.shared.data.updateProperty(
        resource,
        resourceUuid,
        "password",
        password === null ? null : await shared.credential.hash(password)
    );
    await core.cache.core.initializeResource(resource);
    // no session of the account is the usual case of a reset - getSessionIdsByResource throws then
    let sessionIds: string[] = [];
    try {
        sessionIds = session.registry.getSessionIdsByResource(resourceUuid);
    } catch {}
    for (const sessionId of sessionIds.filter(item => item !== options?.session_keep)) {
        await session.registry.destroySession(sessionId);
    }
    // the member tokens of its apps and devices
    await database.token.data.destroyByResource(resource, resourceUuid, "access");
    for (const sessionId of sessionIds.filter(item => item === options?.session_keep)) {
        await core.cache.session.rebuild(
            resource === "user" ? "backend" : "frontend",
            sessionId
        );
    }
}
