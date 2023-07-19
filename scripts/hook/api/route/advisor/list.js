import * as core from "../../../../core/index.js";

export default async function (apiData, sessionId, query) {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            query = arguments[1];
        }
        const uuid = new Set();
        const { advisor } = core.cache.session.get(sessionId);
        if (!advisor) {
            return null
        }
        console.log(advisor)
        for (const item of advisor) {
            uuid.add(item.uuid)
        }
        return [...uuid]
    } catch(error) {
        throw error
    }
}