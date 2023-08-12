import * as core from "../../../../core/index.js";
import * as locale from "../../../../locale/index.js";
import { filterInternalProperty, extendExtensionData } from "../../../../../routes/api/shared.js";
import { filterByQuery } from "../../../../shared/filter.js";

export default async function (apiData, sessionId, query) {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            query = arguments[1];
        }
        const { 
            reference_number: referenceNumber,
            uuid,
            locale: localeRequest
        } = query;
        if (!referenceNumber && !uuid) {
            throw "missing identifier of type 'reference_number' or 'uuid'"
        }
        const identifierType = uuid ? "uuid" : "reference_number";
        const identifier = query[identifierType];
        if (apiData?.article && !apiData.article.some(function(item) {
            if (item[identifierType] === identifier) {
                return true
            }
            if (item.version) {
                return item.children.some(function(child) {
                    return child[identifierType] === identifier
                })
            }
            return false
        })) {
            throw `access to article with ${identifierType} ${identifier} denied`
        }
        const articleData = core.cache.core.getResourceByKey("article", identifierType, identifier, true);
        function passesFilterQuery(articleData) {
            if (!apiData?.config.resource.article.filter?.query) {
                return true
            }
            const filterResult = filterByQuery(Array.of(articleData), apiData.config.resource.article.filter.query);
            return filterResult ? true : false
        }
        if (!passesFilterQuery(articleData)) {
            throw `access to article with ${identifierType} ${identifier} denied`
        }
        if (localeRequest) {
            await locale.localize.resource(articleData, "article", localeRequest)
        }
        const t2 = performance.now();
        await extendExtensionData(articleData, "article", {
            reference_number: referenceNumber,
            locale: localeRequest
        }, sessionId);
        console.log(`[routes/api][extendExtensionData] extending all extensions took ${performance.now() - t2} ms`)
        const t1 = performance.now();
        if (apiData) {
            filterInternalProperty(apiData, articleData);
        }
        console.log(`[routes/api][filterInternalProperty] done after ${performance.now() - t1} ms`)
        return articleData
    } catch(error) {
        console.log("ERROR AT GET", error)
        throw error
    }
}