import {
    updateCookieConsent,
    getBySessionId
} from "../../database/session/data.js";
const database = {
    session: {
        data: {
            getBySessionId,
            updateCookieConsent
        }
    }
};
import { get, rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            get,
            rebuild
        }
    }
};

/**
 * updates the consent cookies for a requested session
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {import("@hubsome/types").ResourceUUID[]} cookieArray
 * @returns {Promise<void>}
 */
export default async function (sessionId, cookieArray) {
    try {
        await database.session.data.updateCookieConsent(sessionId, cookieArray);
        await core.cache.session.rebuild("frontend", sessionId);
        const { data: sessionDatabase } =
            await database.session.data.getBySessionId(sessionId);
        const cacheSession = core.cache.session.get(sessionId, "frontend");
        cacheSession.session.cookie = sessionDatabase.cookie;
        cacheSession.session.cookie_consent = sessionDatabase.cookie_consent;
    } catch (error) {
        throw error;
    }
}
