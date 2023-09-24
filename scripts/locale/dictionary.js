import * as database from "../database/index.js";
import * as core from "../core/index.js";
import * as shared from "./shared.js";
import { initializeDatabaseLocale } from "../core/cache/core.js";
const locale = {
    shared: shared
}

/**
 * 
 * @returns 
 */
async function index() {
    try {
        await database.locale.data.updateLanguageAvailable();
        const pageAll = core.cache.core.get("page");
        if (pageAll) {
            for (const pageItem of pageAll) {
                await indexPage(pageItem)
            }
        }
        const articleAll = core.cache.core.get("article", false);
        if (articleAll) {
            for (const article of articleAll) {
                await indexArticle(article)
            }
        }
        await initializeDatabaseLocale();
        return
    } catch (error) {
        console.log(error)
        throw error
    }
}

/**
 * 
 * @param {array} fieldAll 
 * @param {string} resource 
 * @param {object} resourceData 
 * @param {map} localeExistingMap 
 */
async function localizeFields(fieldAll, resource, resourceData, localeExistingMap) {
    const localizeFields = locale.shared.getLocalizeFields(fieldAll, resource);
    for (const field of localizeFields) {
        if (resourceData[field.code] && resourceData[field.code] !== "") {
            const existingLocale = await database.locale.data.getByResourceAndLocale(resource, resourceData.uuid, field.code, "de", resourceData[field.code]);
            if (existingLocale) {
                continue
            }
            switch (field.type) {
                case "html":
                    for (const term of extractTermFromHtml(resourceData[field.code])) {
                        const exists = localeExistingMap ? [...localeExistingMap.values()].find(function(item) {
                            return item["de"] === term
                        }) : false;
                        if (exists) {
                            localeExistingMap.delete(exists)
                        }
                        const existingLocale = await database.locale.data.getByResourceAndLocale(resource, resourceData.uuid, field.code, "de", term);
                        if (existingLocale) {
                            continue
                        }
                        await database.locale.data.create(null, resource, resourceData.uuid, field.code, "de", term)
                    }
                    break;
                default:
                    await database.locale.data.create(null, resource, resourceData.uuid, field.code, "de", resourceData[field.code])
                    break;
            }

        }
    }
}

/**
 * 
 * @param {string} html 
 * @returns an array containing all localizable segments of the html string
 */
function extractTermFromHtml(html) {
    const elements = html.split(/<.*?>|{{.*?}}/gm);
    const filtered = elements.filter(function (item) {
        const regex = /[A-Z|a-z]/gm
        return regex.test(item)
    })
    if (filtered.length === 0) {
        return []
    }
    return filtered.map(function (item) {
        return item.replaceAll(/^[\n|\t|\s]*/gm, "")
    })
}

/**
 * 
 * @param {object} pageData 
 * @returns 
 */
async function indexPage(pageData) {
    // html
    const fieldAll = core.cache.core.get("field");
    const localeExistingMap = await getLocaleExistingMap("page", pageData.uuid);
    if (pageData.html !== null && pageData.html !== "") {
        const terms = extractTermFromHtml(pageData.html);
        for (const term of terms) {
            const existingLocale = await database.locale.data.getByResourceAndLocale("page", pageData.uuid, "html", "de", term);
            if (existingLocale) {
                const exists = localeExistingMap ? [...localeExistingMap.values()].find(function(item) {
                    return item["de"] === term
                }) : false;
                if (exists) {
                    localeExistingMap.delete(exists)
                    continue
                }
            }
            await database.locale.data.create(null, "page", pageData.uuid, "html", "de", term)
        }
    };
    if (!fieldAll) {
        return
    }
    await localizeFields(fieldAll, "page", pageData);
    await cleanUp(localeExistingMap);
}

/**
 * 
 * @param {object} articleData 
 * @returns 
 */
async function indexArticle(articleData) {
    if (articleData.parent) {
        return
    }
    const fieldAll = core.cache.core.get("field");
    const propertyToLocalize = ["description"];
    const localeExistingMap = await getLocaleExistingMap("article", articleData.uuid);
    for (const property of propertyToLocalize) {
        if (articleData[property] && articleData[property] !== "") {
            const terms = extractTermFromHtml(articleData[property]);
            for (const term of terms) {
                const existingLocale = await database.locale.data.getByResourceAndLocale("article", articleData.uuid, property, "de", term);
                if (existingLocale) {
                    const exists = localeExistingMap ? [...localeExistingMap.values()].find(function(item) {
                        return item["de"] === term
                    }) : false;
                    if (exists) {
                        localeExistingMap.delete(exists)
                        continue
                    }
                }
                await database.locale.data.create(null, "article", articleData.uuid, property, "de", term)
            }
        }
    }
    if (!fieldAll) {
        return
    }
    await localizeFields(fieldAll, "article", articleData, localeExistingMap);
    await cleanUp(localeExistingMap);
}

/**
 * 
 * @param {string} resource 
 * @param {string} resourceUuid 
 * @returns a map with the default locale term as key and the locale object as value
 */
async function getLocaleExistingMap(resource, resourceUuid) {
    const localeExisting = await database.locale.all.getByResource(resourceUuid, resource);
    const localeExistingMap = localeExisting ? new Set(localeExisting) : null;
    return localeExistingMap
}

/**
 * 
 * @param {map} localeExistingMap 
 * @returns 
 */
async function cleanUp(localeExistingMap) {
    if (!localeExistingMap || localeExistingMap.size === 0) {
        return
    }
    console.log(localeExistingMap)
    for (const localeData of localeExistingMap.values()) {
        await database.locale.data.remove(localeData)
    }
}

export {
    index,
    indexArticle,
    indexPage
}