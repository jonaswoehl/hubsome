import type { Cookie, ResourceUUID, SessionId } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { getConsent } from "@src/scripts/database/cookie/shared.js";

/**
 * updates the consent cookies for a requested session - the uuids of cookies that are not offered (inactive or
 * unknown) are dropped, the necessary ones are always consented to, see `getConsent`
 */
export default async function (
    sessionId: SessionId,
    cookieArray: ResourceUUID[]
): Promise<void> {
    const cookieAll = core.cache.core.get<Cookie>("cookie");
    await database.session.data.updateCookieConsent(sessionId, getConsent(cookieAll, cookieArray));
    await core.cache.session.rebuild("frontend", sessionId);
    const session = await database.session.data.getBySessionId(sessionId);
    if (!session) {
        throw `can not find session data for session id ${sessionId}`;
    }
    const { data: sessionData } = session;
    const cacheSession = core.cache.session.get(sessionId, "frontend");
    if (!cacheSession) {
        throw `no session cache found for session id ${sessionId}`;
    }
    // cacheSession.session.cookie = sessionData.cookie;
    cacheSession.session.cookie_consent = sessionData.cookie_consent;
}
