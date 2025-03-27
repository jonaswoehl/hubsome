import * as database from "../../database/index.js";
import * as config from "../../../config.js";
import * as locale from "../../locale/index.js";
import { markField, extendFieldData } from "../../database/field/shared.js";
import { getResourceUrl } from "../../route/site.js";

import { getParent, getChildren } from "../../database/shared/data.js";

import path from "path";
import {
    rebuildAliasMap,
    rebuildSiteMap
} from "../../../routes/frontend/site.js";
import { getLocalizableResources } from "../../locale/shared.js";

import { initializeCache as initializeMediaCache } from "./media.js";

const cache = new Map();
const cacheLocalized = {};

/**
 *
 * @param {string} key
 * @param {string | null} [localeRequested] e.g. de, en
 * @param {boolean} [clone] wether the found data should be cloned, otherwise a reference to the cache object is returned
 * @returns
 */
function get(key, localeRequested, clone) {
    try {
        if (arguments.length === 2 && typeof arguments[1] === "boolean") {
            localeRequested = null;
            clone = arguments[1];
        }
        if (localeRequested) {
            const supported = locale.request.getSupported();
            if (!supported.includes(localeRequested)) {
                throw `unsupported locale ${localeRequested} provided`;
            }
        }
        const result =
            localeRequested && locale.request.getDefault() !== localeRequested
                ? cacheLocalized[localeRequested].get(key)
                : cache.get(key);
        if (!result) {
            return null;
        }
        return clone ? structuredClone(result) : result;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {string} key
 * @param {any} value
 * @param {boolean} [clone]
 * @returns {object}
 */
function getResourceByKey(resource, key, value, clone) {
    try {
        const cacheCore = get(resource);
        if (cacheCore === null) {
            throw "cache is null";
        }
        const data = cacheCore.find(function (item) {
            return item[key] === value;
        });
        if (!data) {
            throw "item not found in cache";
        }
        return clone ? structuredClone(data) : data;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {object} data
 * @returns
 */
function addToResource(resource, data) {
    try {
        let cacheCore = get(resource);
        if (!cacheCore) {
            cacheCore = [];
        }
        cacheCore.push(data);
        cache.set(resource, cacheCore);
        return true;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {object} data
 * @returns
 */
function set(resource, data) {
    try {
        if (!resource) {
            throw "no resource provided";
        }
        if (Array.isArray(data) && data.length === 0) {
            data = null;
        }
        cache.set(resource, data);
        return true;
    } catch (error) {
        throw error;
    }
}

/**
 * fully empties the core cache
 */
function clear() {
    try {
        cache.clear();
        return true;
    } catch (error) {
        throw error;
    }
}

/**
 * rebuilds all cached locales
 * @returns {Promise<void>}
 */
async function buildLocaleCache() {
    const resourceToLocalize = getLocalizableResources();
    for (const resource of resourceToLocalize) {
        await cacheResourceLocale(resource);
    }
}

/**
 * rebuilds the locale cache for a given resource
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @returns {Promise<void>}
 */
async function cacheResourceLocale(resource) {
    const localeSupported = locale.request.getSupported();
    for (const localeItem of localeSupported) {
        const resourceData = get(resource, null, true);
        if (!resourceData) {
            return;
        }
        if (!cacheLocalized[localeItem]) {
            cacheLocalized[localeItem] = new Map();
        }
        cacheLocalized[localeItem].delete(resource);
        for (const item of resourceData) {
            try {
                await locale.localize.resource(item, resource, localeItem);
            } catch (error) {}
        }
        cacheLocalized[localeItem].set(resource, resourceData);
    }
}

/**
 * adds a recently created resource data object to the core cache
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {object} [options]
 * @param {boolean} [options.skip_extend]
 * @param {string} [options.resource_alias]
 * @returns {Promise<object>} the resource data object that was added to the cache
 */
async function addResource(resource, resourceUuid, options) {
    try {
        let resourcesInCache = cache.get(resource);
        if (!resourcesInCache) {
            console.log(`no ${resource} found in core cache`);
            cache.set(resource, []);
            resourcesInCache = cache.get(resource);
        }
        const resourceData = await database[resource].data.get(
            resourceUuid,
            options?.resource_alias ?? undefined
        );
        if (!resourceData) {
            throw `${resource} with uuid ${resourceUuid} not found in database`;
        }
        if (database[resource].shared?.extend) {
            await database[resource].shared.extend(resourceData, options);
            console.log(resourceData);
        } else {
            throw `no extend method found for ${resource}`;
        }
        resourcesInCache.push(resourceData);
        switch (resource) {
            case "file":
                initializeMediaCache();
                break;
        }
        return resourceData;
    } catch (error) {
        console.trace(error);
        throw error;
    }
}

/**
 * updates a recently updated resource data object in the core cache
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {object} [options]
 * @param {boolean} [options.skip_relations]
 * @param {string} [options.resource_alias]
 * @returns {Promise<void>}
 */
async function updateResource(resource, resourceUuid, options) {
    try {
        const resourceToSearch = options?.resource_alias ?? resource;
        const resourceData = await database[resource].data.get(
            resourceUuid,
            options?.resource_alias
        );
        if (!resourceData) {
            throw `${resourceToSearch} with uuid ${resourceUuid} not found in database`;
        }
        if (database[resource].shared?.extend) {
            await database[resource].shared.extend(resourceData);
        }
        const resourcesInCache = cache.get(resourceToSearch);
        const index = resourcesInCache.findIndex(function (item) {
            return item.uuid === resourceUuid;
        });
        if (index === -1) {
            throw `${resourceToSearch} with uuid ${resourceUuid} not found in cache`;
        }
        resourcesInCache[index] = resourceData;
        switch (resource) {
            case "article": {
                if (options?.skip_relations) {
                    break;
                }
                const parent = await getParent(resourceUuid, resource, "child");
                if (parent) {
                    await updateResource(resource, parent.uuid, {
                        skip_relations: true
                    });
                }
                const children = await getChildren(
                    resourceUuid,
                    resource,
                    "child"
                );
                if (children) {
                    for (const { uuid } of children) {
                        await updateResource(resource, uuid, {
                            skip_relations: true
                        });
                    }
                }
                break;
            }
            case "file": {
                if (options?.skip_relations) {
                    break;
                }
                const children = await getChildren(
                    resourceUuid,
                    resource,
                    "version"
                );
                if (children) {
                    for (const { uuid } of children) {
                        await updateResource(resource, uuid, {
                            skip_relations: true
                        });
                    }
                }
                break;
            }
        }
        cacheResourceLocale(resource);
        try {
            rebuildAliasMap();
        } catch (error) {}
    } catch (error) {
        throw error;
    }
}

/**
 * removes a resource data object from the core cache
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {object} [options]
 * @param {boolean} [options.skip_relations]
 * @returns {Promise<void>}
 */
async function removeResource(resource, resourceUuid, options) {
    try {
        const resourcesInCache = cache.get(resource);
        const index = resourcesInCache.findIndex(function (item) {
            return item.uuid === resourceUuid;
        });
        if (index === -1) {
            throw `${resource} with uuid ${resourceUuid} not found in cache`;
        }
        resourcesInCache.splice(index, 1);

        switch (resource) {
            case "article": {
                if (options?.skip_relations) {
                    break;
                }
                const parent = await getParent(resourceUuid, resource, "child");
                if (parent) {
                    await updateResource(resource, parent.uuid, {
                        skip_relations: true
                    });
                }
                const children = await getChildren(
                    resourceUuid,
                    resource,
                    "child"
                );
                if (children) {
                    for (const { uuid } of children) {
                        await updateResource(resource, uuid, {
                            skip_relations: true
                        });
                    }
                }
                break;
            }
            case "file": {
                if (options?.skip_relations) {
                    break;
                }
                const children = await getChildren(
                    resourceUuid,
                    resource,
                    "version"
                );
                if (children) {
                    for (const { uuid } of children) {
                        await removeResource(resource, uuid, {
                            skip_relations: true
                        });
                    }
                }
                break;
            }
        }
    } catch (error) {
        throw error;
    }
}

/**
 * initializes all app listeners and writes them to the core cache
 * @returns {Promise<void>}
 */
async function initializeListener() {
    try {
        const pathDirectory = path.join(
            config.app.root,
            `scripts/listener/index.js`
        );
        const listener = await import(pathDirectory);
        if (!listener.default) {
            throw "listener index.js is missing default export";
        }
        cache.delete("listener");
        cache.set("listener", listener.default);
    } catch (error) {
        throw error;
    }
}

/**
 * initializes a given resource to the core cache
 * @param {string} resource
 * @param {object} [options]
 * @param {boolean} [options.prefer_cache]
 * @returns {Promise<object | object[]>} if the settings are to be initialized, the settings object is returned, else an array of resource datasets
 */
async function initializeResource(resource, options) {
    const t0 = performance.now();
    let resourceData = null;
    switch (resource) {
        case "advisor":
        case "article":
        case "api":
        case "backup":
        case "business":
        case "cart":
        case "component":
        case "cookie":
        case "country":
        case "currency":
        case "division":
        case "extension":
        case "field":
        case "file":
        case "gender":
        case "global":
        case "locale":
        case "mailbox":
        case "member":
        case "membership":
        case "navigation":
        case "order":
        case "page":
        case "payment":
        case "payment_method":
        case "policy":
        case "post":
        case "promotion":
        case "role":
        case "script":
        case "share":
        case "tag":
        case "tax_rate":
        case "theme":
        case "template":
        case "token":
        case "unit":
        case "user": {
            resourceData = await database[resource].all.get();
            let increment = 1;
            if (resourceData && database[resource].shared?.extend) {
                for (const item of resourceData) {
                    const t0 = performance.now();
                    await database[resource].shared.extend(item, options);
                    cache.set(resource, resourceData);
                    console.log(
                        `extending ${resource} ${increment++} of ${resourceData.length} took ${performance.now() - t0} ms`
                    );
                }
            }
            break;
        }
        case "resource": {
            resourceData = await database.resource.all.get();
            if (resourceData) {
                for (const item of resourceData) {
                    cache.delete(item.code);
                    database.resource.shared.extend(item);
                    const resources = await database[item.template].all.get(
                        item.code
                    );
                    if (resources) {
                        for (const resourceItem of resources) {
                            try {
                                await database[item.template].shared.extend(
                                    resourceItem
                                );
                            } catch (error) {}
                            markField(item.code, resourceItem);
                            await extendFieldData(resourceItem);
                            try {
                                resourceItem.url = getResourceUrl(resourceItem);
                            } catch (error) {}
                            resourceItem._resource = item.template;
                            resourceItem._resource_alias = item.code;
                        }
                        cache.set(item.code, resources);
                    }
                }
            }
            break;
        }
        case "setting": {
            const settingCoreAccess = await database.setting.core.access.get();
            const settingCoreBrand = await database.setting.core.brand.get();
            if (settingCoreBrand.business.uuid) {
                settingCoreBrand.business = await database.business.data.get(
                    settingCoreBrand.business.uuid
                );
                await database.business.shared.extend(
                    settingCoreBrand.business
                );
            }
            const settingCoreLink = await database.setting.core.link.get();
            const settingCoreLanguage =
                await database.setting.core.language.get();
            if (settingCoreLanguage.available) {
                const languageAvailable = [];
                for (const uuid of settingCoreLanguage.available) {
                    const countryData = await database.country.data.get(uuid);
                    await database.country.shared.extend(countryData);
                    languageAvailable.push(countryData);
                }
                settingCoreLanguage.available = languageAvailable;
            }
            const settingCoreArticle =
                await database.setting.core.article.get();
            const settingCoreImage = await database.setting.core.image.get();
            const settingCoreLinkage =
                await database.setting.core.linkage.get();
            if (settingCoreLinkage.client) {
                for (const item of settingCoreLinkage.client) {
                    item.api = await database.api.data.get(item.api_uuid);
                    await database.api.shared.extend(item.api);
                }
            }
            const settingCoreRouter = await database.setting.core.router.get();
            const settingCoreSecurity =
                await database.setting.core.security.get();
            const settingCoreSeo = await database.setting.core.seo.get();
            const settingCoreSocial = await database.setting.core.social.get();
            const settingCoreStatus = await database.setting.core.status.get();
            const settingThemeView = await database.setting.theme.view.get();
            const settingCoreTerminology =
                await database.setting.core.terminology.get();
            resourceData = {
                core: {
                    access: settingCoreAccess,
                    article: settingCoreArticle,
                    brand: settingCoreBrand,
                    image: settingCoreImage,
                    language: settingCoreLanguage,
                    link: settingCoreLink,
                    linkage: settingCoreLinkage,
                    router: settingCoreRouter,
                    security: settingCoreSecurity,
                    seo: settingCoreSeo,
                    social: settingCoreSocial,
                    status: settingCoreStatus,
                    terminology: settingCoreTerminology
                },
                theme: {
                    view: settingThemeView
                }
            };
            break;
        }
    }
    switch (resource) {
        case "file":
            initializeMediaCache();
            break;
    }
    try {
        rebuildAliasMap();
    } catch (error) {}
    try {
        rebuildSiteMap();
    } catch (error) {}
    try {
        await cacheResourceLocale(resource);
    } catch (error) {}
    cache.delete(resource);
    cache.set(resource, resourceData);
    console.log(
        `initialized resource ${resource} within ${performance.now() - t0} ms`
    );
    return resourceData;
}

/**
 * initializes the whole core cache
 * @returns {Promise<void>}
 */
async function initialize() {
    try {
        await initializeListener();

        for (const resource of [
            "setting",
            "field",
            "advisor",
            "article",
            "api",
            "backup",
            "business",
            "cart",
            "component",
            "cookie",
            "country",
            "currency",
            "division",
            "extension",
            "file",
            "gender",
            "global",
            "locale",
            "mailbox",
            "member",
            "membership",
            "navigation",
            "order",
            "page",
            "payment",
            "payment_method",
            "policy",
            "post",
            "promotion",
            "role",
            "script",
            "share",
            "tag",
            "tax_rate",
            "theme",
            "template",
            "token",
            "unit",
            "user",
            "resource"
        ]) {
            await initializeResource(resource, {
                prefer_cache: true
            });
        }

        await buildLocaleCache();

        rebuildAliasMap();
        rebuildSiteMap();
    } catch (error) {
        throw error;
    }
}

export {
    cache,
    addToResource,
    get,
    set,
    getResourceByKey,
    clear,
    initialize,
    buildLocaleCache,
    initializeResource,
    addResource,
    updateResource,
    removeResource
};
