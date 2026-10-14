import type { API, Article, SessionId } from "@types";

import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import { extendExtensionData } from "@src/routes/api/shared.js";
import hook from "@src/scripts/hook/index.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    query: Record<string, any>
): Promise<Article | null> {
    if (arguments.length === 2) {
        apiData = null;
        sessionId = arguments[0];
        query = arguments[1];
    }
    const { reference_number, uuid, locale: localeRequest } = query;
    if (!reference_number && !uuid) {
        throw "missing identifier of type 'reference_number' or 'uuid'";
    }
    if (!query.uuid && query.reference_number) {
        getProperty("uuid", "reference_number");
    }
    if (!query.reference_number && query.uuid) {
        getProperty("reference_number", "uuid");
    }
    function getProperty(propertySearch: string, propertyAvailable: string) {
        const articleData = core.cache.core.getResourceByKey<Article>(
            "article",
            propertyAvailable,
            query[propertyAvailable]
        );
        query[propertySearch] = articleData[propertySearch as keyof Article];
    }
    const identifierType = uuid ? "uuid" : "reference_number";
    const identifier = query[identifierType];
    const articleData = core.cache.core.getResourceByKey<Article>(
        "article",
        identifierType,
        identifier,
        true
    );
    const articleAvailable = await hook["api/route/article/list"](
        apiData,
        sessionId,
        query
    );
    if (!articleAvailable) {
        throw "no articles available this api";
    }
    if (!articleAvailable.includes(articleData.uuid)) {
        throw `access to article with ${identifierType} ${identifier} denied`;
    }
    if (localeRequest) {
        try {
            locale.localize.resource(articleData, "article", localeRequest);
        } catch (error) {}
    }
    await extendExtensionData(articleData, "article", query, sessionId);
    return apiData
        ? hook["utility/filter-internal-property"](articleData, apiData, { resource: "article" })
        : articleData;
}
