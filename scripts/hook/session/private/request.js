import { get } from "../../../core/cache/core.js";
const core = {
    cache: {
        core: {
            get
        }
    }
}
import { getBySessionId, updateData } from "../../../database/session/data.js";

/**
 * 
 * @param {import("@hubsome/types").SessionId} sessionId 
 * @param {string} password 
 * @returns {Promise<boolean>} resolves to true if the private access is granted
 */
export default async function (sessionId, password) {
    /** @type {import("@hubsome/types").Setting} */
    const setting = core.cache.core.get("setting");
    const { data: sessionData } = await getBySessionId(sessionId);
    if (!setting.core.access.private.password || !Array.isArray(setting.core.access.private.password)) {
        return true
    }
    if (!setting.core.access.private.password.some(function(item) {
        return item.value === password
    })) {
        throw `no matching password found`
    }
    if (!sessionData.signin) {
        sessionData.signin = {
            private: false
        }
    }
    sessionData.signin.private = true;
    await updateData(sessionId, sessionData);
    return true
}