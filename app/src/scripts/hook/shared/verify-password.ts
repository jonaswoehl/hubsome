import type { ResourceIdentifier, ResourceUUID } from "@src/types/index.js";

import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import shared from "@src/scripts/shared/index.js";
import { verify } from "@src/scripts/shared/credential.js";
import { attemptValid } from "@src/scripts/shared/attempt-limit.js";

/**
 * whether a password is the current one of an account somebody is signed in to - e.g. before the account changes
 * it or removes its second factor. it signs nobody in and answers no account, unlike `session/signin/validate`.
 * the tries count like those of a signin (`signin.password.attempt_limit`), against the account and the session
 */
export default async function (
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID,
    password: string,
    sessionId?: string
): Promise<boolean> {
    const { attempt_limit: limit } = config.signin.password;
    if (
        !attemptValid(`password:verify:${resource}:${resourceUuid}`, limit.address, limit.window_ms) ||
        (sessionId && !attemptValid(`signin:password:session:${sessionId}`, limit.session, limit.window_ms))
    ) {
        throw new shared.status.Status(429, "too many attempts - try again later");
    }
    if (typeof password !== "string" || password.length === 0) {
        return false;
    }
    const stored = await database.member.data.getCredentialByUuid(resourceUuid, resource);
    return (await verify(password, stored)).valid;
}
