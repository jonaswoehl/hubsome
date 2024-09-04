import * as database from "../../database/index.js";
import * as config from "../../../config.js";
import * as locale from "../../locale/index.js";
import { markField, extendFieldData } from "../../database/field/shared.js";
import { getResourceUrl } from "../../route/site.js";

import { getParent, getChildren } from "../../database/shared/data.js";

import path from "path";
import { rebuildAliasMap, rebuildSiteMap } from "../../../routes/frontend/site.js";
import { getLocalizableResources } from "../../locale/shared.js";
import { resetIfInvalid } from "../../database/user/config.js";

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

async function initializeDatabaseAdvisor() {
    try {
        const advisor = await database.advisor.all.get();
        if (advisor) {
            for (const item of advisor) {
                await database.advisor.shared.extend(item);
            }
        }
        cache.delete("advisor");
        cache.set("advisor", advisor);
        return advisor
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseArticle() {
    try {
        const article = await database.article.all.get();
        if (article) {
            clearCacheOriginal("article");
            for (const item of article) {
                cacheOriginalItem("article", item)
                await getExtendedArticleData(item)
            }
        }
        cache.delete("article");
        cache.set("article", article);
        await cacheResourceLocale("article");
        try {
            rebuildAliasMap();
        } catch(error) {};
        return article
    } catch (error) {
        throw error
    }
}

function clearCacheOriginal(resource) {
    if (!cache.has("_original")) {
        cache.set("_original", {})
    }
    const cacheOriginal = cache.get("_original");
    cacheOriginal[resource] = []
    return true
}

function cacheOriginalItem(resource, item) {
    if (!cache.has("_original")) {
        cache.set("_original", {})
    }
    const cacheOriginal = cache.get("_original");
    if (!cacheOriginal[resource]) {
        cacheOriginal[resource] = []
    }
    cacheOriginal[resource].push(structuredClone(item));
    return true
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

async function cacheAllResources() {
    const resources = [
        "advisor",
        "api",
        "article",
        "business",
        "cart",
        "component",
        "cookie",
        "country",
        "currency",
        "division",
        "email",
        "event",
        "extension",
        "field",
        "file",
        "gender",
        "locale",
        "mailbox",
        "member",
        "membership",
        "navigation",
        "order",
        "page",
        "policy",
        "post",
        "promotion",
        "role",
        "script",
        "section",
        "tag",
        "user",
        "vacancy"
    ];
    const t0 = performance.now();
    for (const resource of resources) {
        cache.delete(resource)
        const resourceItems = await database[resource].all.get();
        if (!resourceItems) {
            continue
        }
        for (const resourceItem of resourceItems) {
            cacheOriginalItem(resource, resourceItem)
        }
        for (const resourceItem of resourceItems) {
            if (!database[resource].shared?.extend) {
                continue
            }
            // await database[resource].shared.extend(resourceItem)
        }
        cache.set(resource, resourceItems)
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

async function initializeDatabaseApi() {
    try {
        const api = await database.api.all.get();
        if (api) {
            for (const item of api) {
                await database.api.shared.extend(item)
            }
        }
        cache.delete("api");
        cache.set("api", api);
        return api
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseBackup() {
    try {
        const backup = await database.backup.all.get();
        if (backup) {
            for (const item of backup) {
                await database.backup.shared.extend(item)
            }
        }
        cache.delete("backup");
        cache.set("backup", backup);
        return backup
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseBusiness() {
    try {
        const business = await database.business.all.get();
        if (business) {
            for (const item of business) {
                await database.business.shared.extend(item)
            }
        }
        cache.delete("business");
        cache.set("business", business);
        try {
            rebuildAliasMap();
        } catch(error) {};
        return business
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseCart() {
    try {
        const cart = await database.cart.all.get();
        if (cart) {
            for (const cartItem of cart) {
                try {
                    await database.cart.shared.extendResource(cartItem)
                } catch(error) {}
            }
        }
        cache.delete("cart");
        cache.set("cart", cart);
        return cart
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseCookie() {
    try {
        const cookie = await database.cookie.all.get();
        if (cookie) {
            for (const cookieItem of cookie) {
                await database.cookie.shared.extend(cookieItem)
            }
        }
        cache.delete("cookie");
        cache.set("cookie", cookie);
        return cookie
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseComponent() {
    try {
        const component = await database.component.all.get();
        if (component) {
            for (const item of component) {
                database.component.shared.extend(item)
            }
        }
        cache.delete("component");
        cache.set("component", component);
        return component
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseCountry() {
    try {
        const country = await database.country.all.get();
        if (country) {
            for (const item of country) {
                database.country.shared.extend(item);
            }
        }
        cache.delete("country");
        cache.set("country", country);
        return country
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseCurrency() {
    try {
        const currency = await database.currency.all.get();
        if (currency) {
            for (const item of currency) {
                database.currency.shared.extend(item);
            }
        }
        cache.delete("currency");
        cache.set("currency", currency);
        return currency
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseDivision() {
    try {
        const division = await database.division.all.get();
        if (division) {
            for (const divisionItem of division) {
                await database.division.shared.extend(divisionItem)
            }
        }
        cache.delete("division");
        cache.set("division", division);
        return division
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseExtension() {
    try {
        const extension = await database.extension.all.get();
        if (extension) {
            for (const item of extension) {
                await database.extension.shared.extend(item)
            }
        }
        cache.delete("extension");
        cache.set("extension", extension);
        return extension
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseField() {
    try {
        const field = await database.field.all.get();
        if (field) {
            for (const item of field) {
                database.field.shared.extend(item)
            }
        }
        cache.delete("field");
        cache.set("field", field);
        return field
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseFile() {
    try {
        const file = await database.file.all.get();
        if (file) {
            for (const item of file) {
                await database.file.shared.extend(item)
            }
        }
        cache.delete("file");
        cache.set("file", file);
        return file
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseGender() {
    try {
        const gender = await database.gender.all.get();
        cache.delete("gender");
        cache.set("gender", gender);
        return gender
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseGlobal() {
    try {
        const global = await database.global.all.get();
        cache.delete("global");
        cache.set("global", global);
        return global
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseLocale() {
    try {
        const locale = await database.locale.all.get();
        cache.delete("locale");
        cache.set("locale", locale);
        return locale
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseMailbox() {
    try {
        const mailbox = await database.mailbox.all.get();
        if (mailbox) {
            for (const item of mailbox) {
                database.mailbox.shared.extend(item)
            }
        }
        cache.delete("mailbox");
        cache.set("mailbox", mailbox);
        return mailbox
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseMember() {
    try {
        const member = await database.member.all.get();
        if (member !== null) {
            for (const memberItem of member) {
                await database.member.shared.extend(memberItem)
            }
        }
        cache.delete("member");
        cache.set("member", member);
        try {
            rebuildAliasMap();
        } catch(error) {};
        return member
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseMembership() {
    try {
        const membership = await database.membership.all.get();
        if (membership) {
            for (const item of membership) {
                database.membership.shared.extend(item)
            }
        }
        cache.delete("membership");
        cache.set("membership", membership);
        return membership
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseNavigation() {
    try {
        const navigation = await database.navigation.all.getByType("frontend");
        if (navigation !== null) {
            for (const navigationItem of navigation) {
                await database.navigation.shared.extend(navigationItem)
            }
        }
        cache.delete("navigation");
        cache.set("navigation", navigation);
        return navigation
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseOrder() {
    try {
        const order = await database.order.all.get();
        if (order) {
            for (const orderItem of order) {
                await database.order.shared.extend(orderItem)
            }
        }
        cache.delete("order");
        cache.set("order", order);
        return order
    } catch (error) {
        throw error
    }
}

async function initializeDatabasePage() {
    try {
        const page = await database.page.all.get();
        if (page) {
            for (const pageItem of page) {
                await database.page.shared.extend(pageItem);
            }
        }
        cache.delete("page");
        cache.set("page", page);
        await cacheResourceLocale("page");
        try {
            rebuildSiteMap();
        } catch(error) {}
        return page
    } catch (error) {
        throw error
    }
}

async function initializeDatabasePolicy() {
    try {
        const policy = await database.policy.all.get();
        if (policy) {
            for (const policyItem of policy) {
                await database.policy.shared.extend(policyItem)
            }
        }
        cache.delete("policy");
        cache.set("policy", policy);
    } catch(error) {
        throw error
    }
}

async function initializeDatabasePost() {
    try {
        const post = await database.post.all.get();
        if (post) {
            for (const postItem of post) {
                await database.post.shared.extend(postItem);
            }
        }
        cache.delete("post");
        cache.set("post", post);
        await cacheResourceLocale("post");
        try {
            rebuildSiteMap();
        } catch(error) {}
        return post
    } catch (error) {
        throw error
    }
}

async function initializeDatabasePromotion() {
    try {
        const promotion = await database.promotion.all.get();
        if (promotion) {
            for (const item of promotion) {
                await database.promotion.shared.extend(item)
            }
        }
        cache.delete("promotion");
        cache.set("promotion", promotion);
        return promotion
    } catch(error) {
        throw error
    }
}

async function initializeDatabaseSetting() {
    try {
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
        const setting = {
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
        cache.delete("setting");
        cache.set("setting", setting);
        return setting
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseScript() {
    try {
        const script = await database.script.all.get();
        if (script) {
            for (const scriptItem of script) {
                await database.script.shared.extend(scriptItem)
            }
        }
        cache.delete("script");
        cache.set("script", script);
        return script
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseRole() {
    try {
        const role = await database.role.all.get();
        if (role) {
            for (const roleItem of role) {
                await database.role.shared.extend(roleItem);
            }
        }
        cache.delete("role");
        cache.set("role", role);
        return role
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseTag() {
    try {
        const tag = await database.tag.all.get();
        if (tag) {
            for (const item of tag) {
                database.tag.shared.extend(item)
            }
        }
        cache.delete("tag");
        cache.set("tag", tag);
        return tag
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseTaxRate() {
    try {
        const taxRate = await database.tax_rate.all.get();
        if (taxRate) {
            for (const item of taxRate) {
                database.tax_rate.shared.extend(item)
            }
        }
        cache.delete("tax_rate");
        cache.set("tax_rate", taxRate);
        return taxRate
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseTheme() {
    try {
        const theme = await database.theme.all.get();
        if (theme) {
            for (const themeItem of theme) {
                await database.theme.shared.extend(themeItem)
            }
        }
        cache.delete("theme");
        cache.set("theme", theme);
        return theme
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseToken() {
    try {
        const token = await database.token.all.get();
        cache.delete("token");
        cache.set("token", token);
        return token
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseShare() {
    try {
        const share = await database.share.all.get();
        if (share) {
            for (const shareItem of share) {
                await database.share.shared.extend(shareItem);
            }
        }
        cache.delete("share");
        cache.set("share", share);
        return share
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseUnit() {
    try {
        const unit = await database.unit.all.get();
        if (unit) {
            for (const unitItem of unit) {
                await database.unit.shared.extend(unitItem);
            }
        }
        cache.delete("unit");
        cache.set("unit", unit);
        return unit
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseUser() {
    try {
        const user = await database.user.all.get();
        if (user) {
            for (const userItem of user) {
                await database.user.shared.extend(userItem);
                const configReset = await resetIfInvalid(userItem.uuid, userItem.config);
                if (configReset) {
                    userItem.config = configReset
                }
            }
        }
        cache.delete("user");
        cache.set("user", user);
        return user
    } catch (error) {
        throw error
    }
}

async function initializeDatabaseVacancy() {
    try {
        const vacancy = await database.vacancy.all.get();
        if (vacancy) {
            for (const item of vacancy) {
                await database.vacancy.shared.extend(item)
            }
        }
        cache.delete("vacancy");
        cache.set("vacancy", vacancy);
        return vacancy
    } catch (error) {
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

async function initializeDatabaseResource() {
    const resource = await database.resource.all.get();
    if (resource) {
        for (const item of resource) {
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
    cache.delete("resource");
    cache.set("resource", resource);
    try {
        rebuildAliasMap();
    } catch(error) {}
    return resource
}

function log(resource) {
    console.log(`sucessfully cached resource ${resource}`)
}

async function initialize() {
    try {
        await initializeListener();
        // setting
        await initializeDatabaseSetting();

        // await cacheAllResources();

        // field
        await initializeDatabaseField();
        log("field")
        // advisor
        await initializeDatabaseAdvisor();
        log("advisor")
        // article
        await initializeDatabaseArticle();
        log("article")
        // api
        await initializeDatabaseApi();
        log("api")
        // backup
        await initializeDatabaseBackup();
        log("backup")
        // business
        await initializeDatabaseBusiness();
        log("business")
        // cart
        await initializeDatabaseCart();
        log("cart")
        // component
        await initializeDatabaseComponent();
        log("component")
        // cookie
        await initializeDatabaseCookie();
        log("cookie")
        // country
        await initializeDatabaseCountry();
        log("country")
        // currency
        await initializeDatabaseCurrency();
        log("currency")
        // division
        await initializeDatabaseDivision();
        log("division")
        // extension
        await initializeDatabaseExtension();
        log("extension")
        // file
        await initializeDatabaseFile();
        log("file")
        // gender
        await initializeDatabaseGender();
        log("gender")
        // global
        await initializeDatabaseGlobal();
        log("globale")
        // locale
        await initializeDatabaseLocale();
        log("locale")
        // mailbox
        await initializeDatabaseMailbox();
        log("mailbox")
        // member
        await initializeDatabaseMember();
        log("member")
        // membership
        await initializeDatabaseMembership();
        log("membership")
        // navigation
        await initializeDatabaseNavigation();
        log("navigation")
        // order
        await initializeDatabaseOrder();
        log("order")
        // page
        await initializeDatabasePage();
        log("page")
        // policy
        await initializeDatabasePolicy();
        log("policy")
        // post
        await initializeDatabasePost();
        log("post")
        // promotion
        await initializeDatabasePromotion();
        log("promotion")
        // role
        await initializeDatabaseRole();
        log("role")
        // script
        await initializeDatabaseScript();
        log("script")
        // share
        await initializeDatabaseShare();
        log("share")
        // tag
        await initializeDatabaseTag();
        log("tag")
        // tax_rate
        await initializeDatabaseTaxRate();
        log("tax_rate")
        // theme
        await initializeDatabaseTheme();
        log("theme")
        // token
        await initializeDatabaseToken();
        log("token")
        // user
        await initializeDatabaseUnit();
        log("unit")
        // user
        await initializeDatabaseUser();
        log("user")
        // vacancy
        await initializeDatabaseVacancy();
        log("vacancy")

        await initializeDatabaseResource();
        log("resource")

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
    initializeDatabaseAdvisor,
    initializeDatabaseApi,
    initializeDatabaseBackup,
    addDatabaseArticle,
    initializeDatabaseArticle,
    updateDatabaseArticle,
    initializeDatabaseBusiness,
    initializeDatabaseCart,
    initializeDatabaseComponent,
    initializeDatabaseCookie,
    initializeDatabaseCountry,
    initializeDatabaseCurrency,
    initializeDatabaseDivision,
    initializeDatabaseExtension,
    initializeDatabaseField,
    initializeDatabaseFile,
    initializeDatabaseGender,
    initializeDatabaseGlobal,
    initializeDatabaseLocale,
    initializeDatabaseMailbox,
    initializeDatabaseMember,
    initializeDatabaseMembership,
    initializeDatabaseNavigation,
    initializeDatabaseOrder,
    initializeDatabasePage,
    initializeDatabasePolicy,
    initializeDatabasePost,
    initializeDatabasePromotion,
    initializeDatabaseRole,
    initializeDatabaseScript,
    initializeDatabaseShare,
    initializeDatabaseSetting,
    initializeDatabaseTag,
    initializeDatabaseTheme,
    initializeDatabaseToken,
    initializeDatabaseUser,
    initializeDatabaseVacancy,
    initializeListener,
    initializeDatabaseResource,
    buildLocaleCache
}