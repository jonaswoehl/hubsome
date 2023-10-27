import { updateCookieConsent, getBySessionId } from "../../database/session/data.js"
const database = {
    session: {
        data: {
            getBySessionId,
            updateCookieConsent
        }
    }
}
import { get, rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            get,
            rebuild
        }
    }
}

export default async function (sessionId, cookieArray) {
    try {
        await database.session.data.updateCookieConsent(sessionId, cookieArray);
        await core.cache.session.rebuild("frontend", sessionId);
        const { data: sessionDatabase } = await database.session.data.getBySessionId(sessionId);
        const cacheSession = core.cache.session.get(sessionId, "frontend");
        cacheSession.session.cookie = sessionDatabase.cookie;
        cacheSession.session.cookie_consent = sessionDatabase.cookie_consent;
        return true
    } catch(error) {
        throw error
    }
}