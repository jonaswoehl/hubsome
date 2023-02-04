import * as database from "../database/index.js";
import * as localeRequest from "./request.js";
const locale = {
    request: localeRequest
}

/**
 * 
 * @param {Object} resourceData the resource object to be localized
 * @param {String} resource the type of the resource
 * @param {String} targetLocale language to which the resource should be localized
 * @returns 
 */
function resource(resourceData, resource, targetLocale) {
    return new Promise(async function(resolve, reject) {
        try {
            if (resourceData === undefined || resource === undefined) {
                throw "invalid input for localizing"
            }
            if (targetLocale === undefined) {
                const localeDefault = await locale.request.getDefault();
                targetLocale = localeDefault.language;
            }
            if (resourceData.html === null || resourceData.html === "") {
                throw `nothing to localize for ${resource} ${resourceData.uuid}`
            }
            const localeResource = await database.locale.all.getByResource(resourceData.uuid, resource);
            if (localeResource === null) {
                throw `no locale data for ${resource} ${resourceData.uuid}`
            }
            if (typeof localeResource[0] === "object" && targetLocale in localeResource[0] === false) {
                throw `locale ${targetLocale} not found in locale data for ${resource} ${resourceData.uuid}`
            }
            // sort by ascending character length to ensure the replacing is done by correct priority
            localeResource.sort(function(a, b) {
                return b.de.length - a.de.length
            })
            localeResource.forEach(function(localeItem) {
                resourceData.html = resourceData.html.replaceAll(localeItem.de, localeItem[targetLocale] !== null ? localeItem[targetLocale] : localeItem.de)
            })
            resolve()
        } catch(error) {
            reject(error)
        }
    })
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