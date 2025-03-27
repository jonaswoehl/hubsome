import * as core from "../../../../core/index.js";
import { filterByQuery } from "../../../../shared/filter.js";

export default async function (apiData, sessionId, query) {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            query = arguments[1];
        }
        const advisorValid = new Set();
        const { advisor } = core.cache.session.get(
            sessionId,
            apiData ? "api" : "frontend"
        );
        if (!advisor) {
            return null;
        }
        for (const item of advisor) {
            advisorValid.add(item);
        }
        if (apiData.config.resource.advisor.filter?.query) {
            const filtered = filterByQuery(
                advisorValid.size > 0 ? [...advisorValid] : advisor,
                apiData.config.resource.advisor.filter.query
            );
            advisorValid.clear();
            if (filtered) {
                for (const item of filtered) {
                    advisorValid.add(item);
                }
            }
        }
        return advisorValid.size > 0
            ? [...advisorValid].map(function (item) {
                  return item.uuid;
              })
            : null;
    } catch (error) {
        throw error;
    }
}
