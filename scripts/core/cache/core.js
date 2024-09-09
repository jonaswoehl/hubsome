import * as database from "../../database/index.js";
import * as config from "../../../config.js";
import * as locale from "../../locale/index.js";
import { markField, extendFieldData } from "../../database/field/shared.js";
import { getResourceUrl } from "../../route/site.js";

import { getParent, getChildren } from "../../database/shared/data.js";

import path from "path";
import { rebuildAliasMap, rebuildSiteMap } from "../../../routes/frontend/site.js";
import { getLocalizableResources } from "../../locale/shared.js";

const cache = new Map();
const cacheLocalized = {};

function get(key, localeRequested, clone) {
    try {
        if (arguments.length === 2 && typeof arguments[1] === "boolean") {
            localeRequested = null;
            clone = arguments[1];
        }
        if (localeRequested) {
            const supported = locale.request.getSupported();
            if (!supported.includes(localeRequested)) {
                throw `unsupported locale ${localeRequested} provided`
            }
        }
        const result = localeRequested && locale.request.getDefault() !== localeRequested ? cacheLocalized[localeRequested].get(key) : cache.get(key);
        if (!result) {
            return null
        }
        return clone ? structuredClone(result) : result;
    } catch (error) {
        throw error
    }
}

function getResourceByKey(resource, key, value, clone) {
    try {
        const cacheCore = get(resource, false);
        if (cacheCore === null) {
            throw "cache is null"
        }
        const data = cacheCore.find(function (item) {
            return item[key] === value
        });
        if (!data) {
            console.log(arguments)
            throw "item not found in cache"
        };
        return clone ? structuredClone(data) : data
    } catch (error) {
        throw error
    }
}

function addToResource(resource, data) {
    try {
        let cacheCore = get(resource, false);
        if (!cacheCore) {
            cacheCore = [];
        }
        cacheCore.push(data);
        cache.set(resource, cacheCore)
        return true
    } catch (error) {
        throw error
    }
}

function set(resource, data) {
    try {
        if (!resource) {
            throw "no resource provided"
        }
        if (Array.isArray(data) && data.length === 0) {
            data = null
        }
        cache.set(resource, data);
        return true
    } catch(error) {
        throw error
    }
}

function clear() {
    try {
        cache.clear();
        return true
    } catch (error) {
        throw error
    }
}

async function buildLocaleCache() {
    const resourceToLocalize = getLocalizableResources();
    for (const resource of resourceToLocalize) {
        await cacheResourceLocale(resource)
    }
    return true
}

async function cacheResourceLocale(resource) {
    const localeSupported = locale.request.getSupported();
    for (const localeItem of localeSupported) {
        const resourceData = get(resource, null, true);
        if (!resourceData) {
            return
        }
        if (!cacheLocalized[localeItem]) {
            cacheLocalized[localeItem] = new Map();
        }
        cacheLocalized[localeItem].delete(resource);
        for (const item of resourceData) {
            try {
                await locale.localize.resource(item, resource, localeItem)
            } catch(error) {}
        }
        cacheLocalized[localeItem].set(resource, resourceData)
    }
    return true
}

async function addDatabaseArticle(articleUuid) {
    try {
        let articleCached = cache.get("article");
        if (!articleCached) {
            cache.set("article", [])
            articleCached = cache.get("article");
        }
        const articleData = await getExtendedArticleData(articleUuid);
        articleCached.push(articleData);
        return articleData
    } catch(error) {
        throw error
    }
}

async function getExtendedArticleData(articleUuid) {
    const articleData = typeof articleUuid === "string" ? await database.article.data.get(articleUuid) : articleUuid;
    const fieldArticle = await database.field.all.getByResource("article");
    if (!articleData) {
        throw `article with uuid ${articleUuid} not found in database`
    }
    await database.article.shared.extend(articleData);
    database.field.shared.segmentField("article", articleData, fieldArticle);
    return articleData
}

async function updateDatabaseArticle(articleUuid, single) {
    try {
        const articleData = await getExtendedArticleData(articleUuid);
        const articleCached = cache.get("article");
        const index = articleCached.findIndex(function(item) {
            return item.uuid === articleUuid
        });
        if (index === -1) {
            throw `article with uuid ${articleUuid} not found in cache`
        }
        articleCached[index] = articleData;
        if (single) {
            return
        }
        const parent = await getParent(articleUuid, "article", "child");
        if (parent) {
            await updateDatabaseArticle(parent.uuid, true);
        }
        const children = await getChildren(articleUuid, "article", "child");
        if (children) {
            for (const { uuid } of children) {
                await updateDatabaseArticle(uuid, true);
            }
        }
        await cacheResourceLocale("article");
        try {
            rebuildAliasMap();
        } catch(error) {};
        return articleData
    } catch(error) {
        throw error
    }
}

async function initializeListener(themeData) {
    try {
        const pathDirectory = path.join(config.app.root, `scripts/listener/index.js`);
        const listener = await import(pathDirectory);
        if (!listener.default) {
            throw "listener index.js is missing default export"
        }
        cache.delete("listener");
        cache.set("listener", listener.default);
        return listener.default
    } catch(error) {
        throw error
    }
}

function log(resource) {
    console.log(`sucessfully cached resource ${resource}`)
}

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
        case "policy":
        case "post":
        case "promotion":
        case "role":
        case "script":
        case "share":
        case "tag":
        case "tax_rate":
        case "theme":
        case "token":
        case "unit":
        case "user":
        case "vacancy": {
            resourceData = await database[resource].all.get();
            if (resourceData && database[resource].shared?.extend) {
                for (const item of resourceData) {
                    await database[resource].shared.extend(item);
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
                    const resources = await database[item.template].all.get(item.code);
                    if (resources) {
                        for (const resourceItem of resources) {
                            markField(item.code, resourceItem);
                            await extendFieldData(resourceItem);
                            try {
                                resourceItem.url = getResourceUrl(resourceItem);
                            } catch(error) {};
                            resourceItem._resource = item.template;
                            resourceItem._resource_alias = item.code;
                        }
                        cache.set(item.code, resources)
                    }
                }
            }
            break;
        }
        case "setting": {
            const settingCoreAccess = await database.setting.core.access.get();
            const settingCoreBrand = await database.setting.core.brand.get();
            if (settingCoreBrand.business.uuid) {
                settingCoreBrand.business = await database.business.data.get(settingCoreBrand.business.uuid);
                await database.business.shared.extend(settingCoreBrand.business);
            }
            const settingCoreLink = await database.setting.core.link.get();
            const settingCoreLanguage = await database.setting.core.language.get();
            if (settingCoreLanguage.available) {
                const languageAvailable = [];
                for (const uuid of settingCoreLanguage.available) {
                    const countryData = await database.country.data.get(uuid);
                    await database.country.shared.extend(countryData);
                    languageAvailable.push(countryData)
                }
                settingCoreLanguage.available = languageAvailable;
            }
            const settingCoreArticle = await database.setting.core.article.get();
            const settingCoreImage = await database.setting.core.image.get()
            const settingCoreLinkage = await database.setting.core.linkage.get();
            if (settingCoreLinkage.client) {
                for (const item of settingCoreLinkage.client) {
                    item.api = await database.api.data.get(item.api_uuid);
                    await database.api.shared.extend(item.api);
                }
            }
            const settingCoreRouter = await database.setting.core.router.get();
            const settingCoreSecurity = await database.setting.core.security.get();
            const settingCoreSeo = await database.setting.core.seo.get();
            const settingCoreSocial = await database.setting.core.social.get();
            const settingCoreStatus = await database.setting.core.status.get();
            const settingThemeView = await database.setting.theme.view.get();
            const settingCoreTerminology = await database.setting.core.terminology.get();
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
            }
            break;
        }
    }
    try {
        rebuildAliasMap();
    } catch(error) {};
    try {
        rebuildSiteMap();
    } catch(error) {};
    try {
        await cacheResourceLocale(resource);
    } catch(error) {};
    cache.delete(resource);
    cache.set(resource, resourceData);
    console.log(`initialized resource ${resource} within ${performance.now() - t0} ms`)
    return resourceData
}

async function initialize() {
    try {
        await initializeListener();
        
        await initializeResource("setting");
        await initializeResource("field");

        await initializeResource("advisor");
        await initializeResource("article");
        await initializeResource("api");
        await initializeResource("backup");
        await initializeResource("business");
        await initializeResource("cart");
        await initializeResource("component");
        await initializeResource("cookie");
        await initializeResource("country");
        await initializeResource("currency");
        await initializeResource("division");
        await initializeResource("extension");
        await initializeResource("file");
        await initializeResource("gender");
        await initializeResource("global");
        await initializeResource("locale");
        await initializeResource("mailbox");
        await initializeResource("member");
        await initializeResource("membership");
        await initializeResource("order");
        await initializeResource("page");
        await initializeResource("policy");
        await initializeResource("post");
        await initializeResource("promotion");
        await initializeResource("role");
        await initializeResource("script");
        await initializeResource("share");
        await initializeResource("tag");
        await initializeResource("tax_rate");
        await initializeResource("theme");
        await initializeResource("token");
        await initializeResource("unit");
        await initializeResource("user");
        await initializeResource("vacancy");
        await initializeResource("resource");

        await buildLocaleCache();
        log("locale")

        rebuildAliasMap();
        rebuildSiteMap();
        return
    } catch (error) {
        throw error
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
    addDatabaseArticle,
    updateDatabaseArticle,
    initializeListener,
    buildLocaleCache,
    initializeResource
}