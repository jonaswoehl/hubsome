import type { SessionId, Setting } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { StatusError } from "@src/scripts/shared/status.js";

/**
 * resolves to true if the private access is granted - a wrong password throws a `StatusError` 401 with the reason
 * `private_password_invalid`
 */
export default async function (
    sessionId: SessionId,
    password: string
): Promise<boolean> {
    const setting = core.cache.core.get<Setting>("setting");
    const session = await database.session.data.getBySessionId(sessionId);
    if (!session) {
        throw `session with id ${sessionId} not found`;
    }
    const { data: sessionData } = session;
    if (
        !setting.core.access.private.password ||
        !Array.isArray(setting.core.access.private.password)
    ) {
        return true;
    }
    if (
        !setting.core.access.private.password.some(function (item) {
            return item.value === password;
        })
    ) {
        throw new StatusError(401, "private_password_invalid", "The password is not correct.");
    }
    if (!sessionData.signin) {
        sessionData.signin = {
            private: false
        };
    }
    sessionData.signin.private = true;
    await database.session.data.updateData(sessionId, sessionData);
    const sessionCached = core.cache.session.get(sessionId, "frontend");
    if (!sessionCached) {
        throw `can not find session with id ${sessionId} in cache`;
    }
    sessionCached.session.signin = sessionData.signin;
    core.cache.session.set(sessionId, sessionCached, "frontend");
    await core.cache.session.rebuild("frontend", sessionId);
    return true;
}
