import * as core from "../../../../core/index.js";

export default async function (apiData, sessionId, query) {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            query = arguments[1];
        }
        const uuid = new Set();
        if (apiData?.article) {
            for (const item of apiData.article) {
                uuid.add(item.uuid)
                if (item.version) {
                    for (const child of item.children) {
                        uuid.add(child.uuid);
                    }
                }
            }
        } else {
            const { article } = core.cache.session.get(sessionId);
            for (const item of article) {
                uuid.add(item.uuid)
            }
        }
        return [...uuid]
    } catch(error) {
        throw error
    }
}