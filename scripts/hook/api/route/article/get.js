import * as core from "../../../../core/index.js";
import * as locale from "../../../../locale/index.js";
import {
    filterInternalProperty,
    extendExtensionData
} from "../../../../../routes/api/shared.js";
import { filterByQuery } from "../../../../shared/filter.js";
import listArticle from "./list.js";

/**
 *
 * @param {import("@hubsome/types").API} apiData
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {object} query
 * @returns {Promise<import("@hubsome/types").Article | null>}
 */
export default async function (apiData, sessionId, query) {
    try {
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
        function getProperty(propertySearch, propertyAvailable) {
            const articleData = core.cache.core.getResourceByKey(
                "article",
                propertyAvailable,
                query[propertyAvailable]
            );
            query[propertySearch] = articleData[propertySearch];
        }
        const identifierType = uuid ? "uuid" : "reference_number";
        const identifier = query[identifierType];
        const articleData = core.cache.core.getResourceByKey(
            "article",
            identifierType,
            identifier,
            true
        );
        const articleAvailable = await listArticle(apiData, sessionId, query);
        if (!articleAvailable) {
            throw "no articles available this api";
        }
        if (!articleAvailable.includes(articleData.uuid)) {
            throw `access to article with ${identifierType} ${identifier} denied`;
        }
        if (localeRequest) {
            try {
                await locale.localize.resource(
                    articleData,
                    "article",
                    localeRequest
                );
            } catch (error) {}
        }
        const t2 = performance.now();
        await extendExtensionData(articleData, "article", query, sessionId);
        const t1 = performance.now();
        if (apiData) {
            filterInternalProperty(apiData, articleData);
        }
        return articleData;
    } catch (error) {
        throw error;
    }
}
