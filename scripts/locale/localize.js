import * as database from "../database/index.js";
import * as localeRequest from "./request.js";
import * as localeShared from "./shared.js";

const locale = {
    request: localeRequest,
    shared: localeShared
}

/**
 * 
 * @param {Object} resourceData the resource object to be localized
 * @param {String} resource the type of the resource
 * @param {String} targetLocale language to which the resource should be localized
 * @returns 
 */
async function resource(resourceData, resource, targetLocale) {
        try {
            const t0 = performance.now()
            if (resourceData === undefined || resource === undefined) {
                throw "invalid input for localizing"
            }
            if (targetLocale === undefined) {
                const localeDefault = await locale.request.getDefault();
                targetLocale = localeDefault.language;
            }
            let searchUuid = resourceData.uuid;
            switch (resource) {
                case "article":
                    if (resourceData.parent !== null) {
                        searchUuid = resourceData.parent.uuid
                    }
                    break;
            }
            const localeResource = await database.locale.all.getByResource(searchUuid, resource);
            if (localeResource === null) {
                throw `no locale data for ${resource} ${resourceData.uuid}`
            }
            // sort by ascending character length to ensure the replacing is done by correct priority
            localeResource.sort(function(a, b) {
                return b.de.length - a.de.length
            })
            if (typeof localeResource[0] === "object" && targetLocale in localeResource[0] === false) {
                throw `locale ${targetLocale} not found in locale data for ${resource} ${resourceData.uuid}`
            }
            const propertyRoot = [];
            switch (resource) {
                case "article":
                    propertyRoot.push("description");
                    break;
                case "page":
                    propertyRoot.push("html");
                    break;
            }
            const resourceLocalized = localize(propertyRoot, resourceData, resource, targetLocale, localeResource);
            console.log(`[scripts/locale/localize] localized ${resource} within ${performance.now() - t0} ms`)
            return resourceLocalized
        } catch(error) {
            console.log(error)
            throw error
        }
}

function localize(propertyToLocalize, resourceData, resource, targetLocale, localeResource) {
    const localizeField = locale.shared.getLocalizeFields(null, resource) ?? [];
    const propertyToProcess = [...propertyToLocalize, ...localizeField];
    for (const property of propertyToProcess) {
        if (resourceData[property] === null || resourceData[property] === "") {
            console.log(`nothing to localize for property ${property}`)
            continue
        }
        for (const localeItem of localeResource) {
            resourceData[property] = resourceData[property].replaceAll(localeItem.de, localeItem[targetLocale] !== null ? localeItem[targetLocale] : localeItem.de)
        }
    }
    return resourceData
}

function resourceByProperty(resourceData, resource, property, targetLocale) {
    return new Promise(async function(resolve, reject) {
        try {
            switch (resource) {
                case "country":
                    resourceData[property] = await database.locale.data.getByResourceAndLocale("country", resourceData.uuid, property, targetLocale, resourceData[property]);
                    break;
            }
            resolve(resourceData)
        } catch(error) {
            reject(error)
        }
    })
}

export {resource, resourceByProperty}