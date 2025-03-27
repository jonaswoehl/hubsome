import * as database from "../database/index.js";
import * as core from "../core/index.js";
import * as shared from "./shared.js";
import { initializeResource } from "../core/cache/core.js";
const locale = {
    shared
};

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceToIndex] only index the locales of the given resource
 * @returns {Promise<void>}
 */
async function index(resourceToIndex) {
    try {
        await database.locale.data.updateLanguageAvailable();
        const resources = shared.getLocalizableResources();
        for (const resource of resources) {
            if (resourceToIndex && resource !== resourceToIndex) {
                continue;
            }
            const resourceAll = core.cache.core.get(resource);
            if (!resourceAll) {
                continue;
            }
            for (const item of resourceAll) {
                switch (resource) {
                    case "article":
                        await indexArticle(item);
                        break;
                    default:
                        await indexSite(resource, item);
                        break;
                }
            }
        }
        await initializeResource("locale");
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").Field[]} fieldAll
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {object} resourceData
 * @param {Set<string>} localeExistingMap
 * @returns {Promise<void>}
 */
async function localizeFields(
    fieldAll,
    resource,
    resourceData,
    localeExistingMap
) {
    const localizeFields = locale.shared.getLocalizeFields(fieldAll, resource);
    if (!localizeFields) {
        return;
    }
    const localeDefault = locale.shared.getDefault();
    for (const field of localizeFields) {
        if (resourceData[field.code] && resourceData[field.code] !== "") {
            for (const term of extractTermsFromString(
                resourceData[field.code]
            )) {
                const exists = localeExistingMap
                    ? [...localeExistingMap.values()].find(function (item) {
                          return item[localeDefault] === term;
                      })
                    : false;
                if (exists) {
                    localeExistingMap.delete(exists);
                    continue;
                }
                await database.locale.data.create(
                    {
                        resource,
                        resource_uuid: resourceData.uuid,
                        resource_property: field.code
                    },
                    localeDefault,
                    term
                );
            }
        }
    }
}

/**
 *
 * @param {string} string
 * @returns {string[]}
 */
function extractTermsFromString(string) {
    const regexHtml = /<.*?>|{{.*?}}/gm;
    if (!regexHtml.test(string)) {
        return [string];
    }
    const elements = string.split(regexHtml);
    const filtered = elements.filter(function (item) {
        const regex = /[A-Z|a-z]/gm;
        return regex.test(item);
    });
    if (filtered.length === 0) {
        return [];
    }
    return filtered.map(function (item) {
        return item.replaceAll(/^[\n|\t|\s]*/gm, "");
    });
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").Site | import("@hubsome/types").Template} item
 * @returns {Promise<void>}
 */
async function indexSite(resource, item) {
    // html
    const fieldAll = core.cache.core.get("field");
    const localeExistingMap = await getLocaleExistingMap(resource, item.uuid);
    const localeDefault = locale.shared.getDefault();
    const propertytoLocalize = shared.getLocalizeProperties(resource);
    for (const property of propertytoLocalize ?? []) {
        if (item[property] !== null && item[property] !== "") {
            const terms = extractTermsFromString(item[property]);
            for (const term of terms) {
                const existingLocale =
                    await database.locale.data.getByResourceAndLocale(
                        resource,
                        item.uuid,
                        property,
                        localeDefault,
                        term
                    );
                if (existingLocale) {
                    const exists = localeExistingMap
                        ? [...localeExistingMap.values()].find(function (item) {
                              return item[localeDefault] === term;
                          })
                        : false;
                    if (exists && localeExistingMap) {
                        localeExistingMap.delete(exists);
                        continue;
                    }
                }
                await database.locale.data.create(
                    {
                        resource,
                        resource_uuid: item.uuid,
                        resource_property: property
                    },
                    localeDefault,
                    term
                );
            }
        }
    }
    if (!fieldAll || !localeExistingMap) {
        return;
    }
    await localizeFields(fieldAll, resource, item, localeExistingMap);
    await cleanUp(localeExistingMap);
}

/**
 *
 * @param {import("@hubsome/types").Article} articleData
 * @returns {Promise<void>}
 */
async function indexArticle(articleData) {
    if (articleData.parent) {
        return;
    }
    const fieldAll = core.cache.core.get("field");
    const propertyToLocalize = ["description"];
    const localeExistingMap = await getLocaleExistingMap(
        "article",
        articleData.uuid
    );
    const localeDefault = locale.shared.getDefault();
    for (const property of propertyToLocalize) {
        if (articleData[property] && articleData[property] !== "") {
            const terms = extractTermsFromString(articleData[property]);
            for (const term of terms) {
                const existingLocale =
                    await database.locale.data.getByResourceAndLocale(
                        "article",
                        articleData.uuid,
                        property,
                        localeDefault,
                        term
                    );
                if (existingLocale) {
                    const exists = localeExistingMap
                        ? [...localeExistingMap.values()].find(function (item) {
                              return item[localeDefault] === term;
                          })
                        : false;
                    if (exists && localeExistingMap) {
                        localeExistingMap.delete(exists);
                        continue;
                    }
                }
                await database.locale.data.create(
                    {
                        resource: "article",
                        resource_uuid: articleData.uuid,
                        resource_property: property
                    },
                    localeDefault,
                    term
                );
            }
        }
    }
    if (!fieldAll || !localeExistingMap) {
        return;
    }
    await localizeFields(fieldAll, "article", articleData, localeExistingMap);
    await cleanUp(localeExistingMap);
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @returns {Promise<Set<string>|null>}
 */
async function getLocaleExistingMap(resource, resourceUuid) {
    const localeExisting = await database.locale.all.getByResource(
        resourceUuid,
        resource
    );
    const localeExistingMap = localeExisting ? new Set(localeExisting) : null;
    return localeExistingMap;
}

/**
 *
 * @param {Set<string>} localeExistingMap
 * @returns {Promise<void>}
 */
async function cleanUp(localeExistingMap) {
    if (!localeExistingMap || localeExistingMap.size === 0) {
        return;
    }
    for (const localeData of localeExistingMap.values()) {
        await database.locale.data.remove(localeData);
    }
}

export { index, indexArticle, indexSite };
