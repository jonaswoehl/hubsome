import * as core from "../../../../core/index.js";

export default async function (apiData, sessionId, query) {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            query = arguments[1];
        }
        const uuid = new Set();
        const cacheSession = core.cache.session.get(sessionId);
        for (const item of cacheSession.article) {
            uuid.add(item.uuid)
        }
        return [...uuid]
    } catch(error) {
        throw error
    }
}