import * as database from "../database/index.js";
import * as file from "../file/index.js";
import * as locale from "../locale/index.js";
import * as route from "../route/index.js";
import * as core from "../core/index.js";
import * as config from "../../config.js";
import hook from "../hook/index.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} memberUuid
 * @param {object} context the object that will be extended with the member specific data (typically res.locals)
 * @returns {Promise<object>} the extended context object
 */
async function getMember(memberUuid, context) {
    try {
        // ----------
        // member
        // ----------
        context.session.member = core.cache.core
            .get("member")
            ?.find(function (item) {
                return item.uuid === memberUuid;
            });
        if (!context.session.member) {
            throw "member not found";
        }
        // ----------
        // membership
        // ----------
        context.session.member.membership =
            context.session.member.business !== null
                ? await database.membership.data.get(
                      context.session.member.business.membership_uuid
                  )
                : null;
        context.session.member.page = core.cache.core.get("page");
        context.session.member.post = core.cache.core.get("post");
        // articles
        const coreCacheArticle = core.cache.core.get("article");
        if (coreCacheArticle) {
            const articleAll = coreCacheArticle.filter(function (item) {
                return item.active === true;
            });
            // initialize the array that will hold all articles visible for the member
            const memberArticle = [];
            // iterate over all article to see if they have membership restrictions and if they are met by the member
            for (const articleItem of articleAll) {
                if (!articleItem.active) {
                    continue;
                }
            }
            for (const item of memberArticle) {
                item.file = {
                    media: {
                        custom: await database.file.all.getByPathRegex(
                            file.utility.createMediaPathRelative(
                                "article",
                                item.uuid,
                                "custom"
                            )
                        )
                    }
                };
            }
            // make the filtered articles available for the member
            context.session.member.article = memberArticle;
        }
        // ----------
        // cart
        // ----------
        context.session.member.cart =
            core.cache.core.get("cart")?.filter(function (cartItem) {
                return (
                    cartItem.resource === "member" &&
                    cartItem.resource_uuid === context.session.member.uuid
                );
            }) ?? null;
        // ----------
        // chat
        // ----------
        context.session.member.chat =
            core.cache.core.get("chat")?.filter(function (item) {
                return (
                    item.resource === "member" &&
                    item.resource_uuid === context.session.member.uuid
                );
            }) ?? null;
        return context;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {object} context the object that will be extended with the member specific data (typically res.locals)
 * @param {import("@hubsome/types").HTTPRequest} [req]
 * @returns the extended context object
 */
function getUser(context, req) {
    for (const resource of core.cache.core.cache.keys()) {
        try {
            context[resource] = structuredClone(core.cache.core.get(resource));
        } catch (error) {}
    }
    if (context.session.user) {
        context.session.user =
            core.cache.core.get("user")?.find(function (item) {
                return item.uuid === context.session.user.uuid;
            }) ?? null;
    }
    context.config = config;
    if (req) {
        updateSessionData(context, req);
    }
    return context;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} advisorUuid
 * @param {object} context the object that will be extended with the member specific data (typically res.locals)
 * @returns {Promise<object>} the extended context object
 */
async function getAdvisor(advisorUuid, context) {
    try {
        context.session.advisor = core.cache.core
            .get("advisor")
            ?.find(function (item) {
                return item.uuid === advisorUuid;
            });
        if (!context.session.advisor) {
            throw "advisor not found";
        }
        // ----------
        // articles
        // ----------
        context.session.advisor.article =
            core.cache.core.get("article")?.filter(function (item) {
                return item.active;
            }) ?? null;
        context.session.advisor.cart =
            core.cache.core.get("cart")?.filter(function (cartItem) {
                return (
                    cartItem.resource === "advisor" &&
                    cartItem.resource_uuid === context.session.advisor.uuid
                );
            }) ?? null;
        context.session.advisor.page = core.cache.core
            .get("page")
            ?.filter(function (item) {
                return hook["policy/verify"](
                    item,
                    context.session.advisor,
                    "advisor"
                );
            });
        context.session.advisor.post =
            core.cache.core.get("post")?.filter(function (item) {
                return hook["policy/verify"](
                    item,
                    context.session.advisor,
                    "advisor"
                );
            }) ?? null;
        return context;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {object} context the object that will be extended with the member specific data (typically res.locals)
 * @returns {Promise<object>} the extended context object
 */
async function getApi(context) {
    try {
        context.session.api.cart =
            core.cache.core.get("cart")?.filter(function (cartItem) {
                return (
                    cartItem.resource === "api" &&
                    cartItem.resource_uuid === context.session.api.uuid
                );
            }) ?? null;
        return context;
    } catch (error) {
        throw error;
    }
}

/**
 * get the shared context for non-backend routes (api, frontend)
 * @param {object} context the object that will be extended with the member specific data (typically res.locals)
 * @param {import("@hubsome/types").Environment} requestTarget
 * @param {object} [options]
 * @param {string} [options.locale]
 * @returns {Promise<object>} the extended context object
 */
async function getShared(context, requestTarget, options) {
    try {
        context.page = null;
        const page = core.cache.core.get("page", options?.locale);
        if (page) {
            const pagePublic = page.filter(function (pageItem) {
                return (
                    pageItem.published && hook["policy/verify"](pageItem, null)
                );
            });
            context.page = pagePublic;
        }
        context.post = null;
        const post = core.cache.core.get("post", options?.locale);
        if (post) {
            const postPublic = post.filter(function (postItem) {
                return (
                    postItem.published && hook["policy/verify"](postItem, null)
                );
            });
            context.post = postPublic;
        }

        // get all articles
        context.article =
            core.cache.core
                .get("article", options?.locale)
                ?.filter(function (articleItem) {
                    return (
                        articleItem.active &&
                        !articleItem.membership &&
                        hook["policy/verify"](articleItem, null)
                    );
                }) ?? null;

        context.promotion =
            core.cache.core.get("promotion")?.filter(function (item) {
                return item.active == true;
            }) ?? null;

        context.member = core.cache.core.get("member");
        context.division = core.cache.core.get("division");
        context.field = core.cache.core.get("field");
        context.global = core.cache.core.get("global");
        context.share = core.cache.core.get("share");
        context.advisor = core.cache.core.get("advisor");
        context.business = core.cache.core.get("business");
        context.order = core.cache.core.get("order");
        context.country = core.cache.core.get("country");
        context.currency = core.cache.core.get("currency");
        context.tax_rate = core.cache.core.get("tax_rate");
        context.gender = core.cache.core.get("gender");

        const setting = core.cache.core.get("setting");
        context.site = {
            name: setting.core.link.root.name,
            url: {
                root: setting.core.link.root
            }
        };

        const file = core.cache.core.get("file");
        context.file = null;
        if (file) {
            context.file = [];
            for (const fileItem of file) {
                if (fileItem.kind === "file") {
                    if (requestTarget !== "api") {
                        try {
                            const passes = hook["policy/verify"](
                                fileItem,
                                context.session.issuer.frontend,
                                context.session.issuer.frontend.resource
                            );
                            if (!passes) {
                                throw `not passing policy`;
                            }
                        } catch (error) {
                            continue;
                        }
                    }
                    context.file.push(fileItem);
                }
            }
        }
        // ----------
        // locale
        // ----------
        context.locale = core.cache.core.get("locale");

        if (context.session.guest) {
            context.session.guest.cart =
                core.cache.core.get("cart")?.filter(function (cartItem) {
                    return (
                        cartItem.resource === "guest" &&
                        cartItem.resource_uuid === context.session.guest.uuid
                    );
                }) ?? null;
        }
        const resource = core.cache.core.get("resource");
        if (resource) {
            for (const item of resource) {
                context[item.code] = core.cache.core.get(
                    item.code,
                    options?.locale
                );
            }
        }
        return context;
    } catch (error) {
        throw error;
    }
}

/**
 *
 * @param {object} context the object that will be extended with the member specific data (typically res.locals)
 * @param {object} [options]
 * @param {string} [options.locale]
 * @returns {Promise<object>} the extended context object
 */
async function getFrontendPublic(context, options) {
    try {
        const setting = core.cache.core.get("setting");
        context.brand = {
            business:
                core.cache.core.get("business")?.find(function (item) {
                    return item.uuid === setting.core.brand.business.uuid;
                }) ?? null,
            social: setting.core.social
        };
        context.core = {
            locale: {
                available: setting.core.language.available
            }
        };
        const coreCacheNavigation = core.cache.core.get("navigation");
        if (coreCacheNavigation) {
            for (const navigationItem of coreCacheNavigation) {
                if (!navigationItem.section) {
                    continue;
                }
                for (const sectionItem of navigationItem.section) {
                    if (!sectionItem.item) {
                        continue;
                    }
                    let iteration = 0;
                    for (const resourceItem of sectionItem.item) {
                        const cacheCorePage =
                            core.cache.core
                                .get("page", options?.locale, true)
                                ?.find(function (item) {
                                    return (
                                        item.published &&
                                        item.uuid === resourceItem.uuid
                                    );
                                }) ?? null;
                        if (cacheCorePage) {
                            Object.assign(resourceItem, cacheCorePage);
                        }
                        resourceItem.url = route.site.getUrl(
                            resourceItem,
                            context.connection?.request.locale
                        );
                        try {
                            locale.localize.resource(
                                cacheCorePage,
                                "page",
                                context.connection?.request.locale
                            );
                        } catch (error) {}
                        sectionItem.item[iteration] = resourceItem;
                        iteration++;
                    }
                }
            }
        }
        context.navigation = coreCacheNavigation;
        /*
        // get the active theme to retreive its config for the frontend
        const themeActive = core.cache.theme.get("data");
        const themeConfigCustom = themeActive !== null ? await database.theme.data.getConfigCustom(themeActive.uuid) : null;
        context.theme = {
            setting: {
                custom: themeConfigCustom
            }
        }
        */
        // ----------
        // cookie
        // ----------
        context.cookie = core.cache.core.get("cookie");
        context.setting = core.cache.core.get("setting");
        return context;
    } catch (error) {
        throw error;
    }
}

class ContextRequestInformationConnectionInit {
    constructor(req) {
        const queryDecoded = {};
        if (req?.query) {
            for (const key in req.query) {
                queryDecoded[key] = decodeURIComponent(req.query[key]);
            }
        }
        this.request = {
            original_url: req?.originalUrl ?? null,
            base_url: req?.baseUrl ?? null,
            path: req?.path ?? null,
            query: req?.query ? queryDecoded : null,
            resource: null,
            resource_uuid: null,
            resource_slug: null,
            locale: null,
            initial: true
        };
    }
}

/**
 *
 * @param {object} context
 * @param {import("@hubsome/types").HTTPRequest} req
 * @returns {object} the updated context object
 */
function updateSessionData(context, req) {
    context.session = {
        ...req.session,
        ...context.session,
        ...{
            id: req.sessionID
        }
    };
    return context;
}

/**
 *
 * @param {object} context
 * @param {import("@hubsome/types").HTTPRequest} req
 * @param {import("express").Response} res
 * @returns {Promise<object>} the extended context object
 */
async function getRequestInformation(context, req, res) {
    try {
        updateSessionData(context, req);
        // context.session.id = req.sessionID;
        context.connection.request.locale =
            res?.locals.connection.request.locale ?? null;
        context.site.url.path = req.path;
        context.site.url.base = req.baseUrl;

        const resource = ["advisor", "member"];
        // ----------
        // resource config
        // ----------
        for (const resourceItem of resource) {
            if ("session" in context && resourceItem in context.session) {
                context.session[resourceItem].config = await database[
                    resourceItem
                ].config.get(context.session[resourceItem].uuid);
            }
        }
        // ----------
        // cookie consent
        // ----------
        if (!req.session.cookie_consent) {
            // set the essential cookies as accepted by default
            req.session.cookie_consent = {
                submit: false,
                consent: null
            };
            const cookie = core.cache.core.get("cookie");
            const cookieEssential =
                cookie?.filter(function (cookieItem) {
                    return cookieItem.type === "essential";
                }) ?? null;
            // write the essential cookies as consented into the session
            if (cookieEssential) {
                req.session.cookie_consent.consent = cookieEssential.map(
                    function (cookieItem) {
                        return cookieItem.uuid;
                    }
                );
            }
        }
        // write the currently accepted cookies to res.locals
        context.session.cookie_consent = req.session.cookie_consent;
        // ----------
        // scripts depending on cookie consent
        // ----------
        const scriptCache = core.cache.core.get("script");
        context.session.script = null;
        if (scriptCache) {
            context.session.script = [...scriptCache].filter(
                function (scriptItem) {
                    if (!scriptItem.active) {
                        return false;
                    }
                    try {
                        if (scriptItem.cookie) {
                            for (const cookieItem of scriptItem.cookie) {
                                if (
                                    !context.session.cookie_consent.consent.includes(
                                        cookieItem.uuid
                                    )
                                ) {
                                    throw "cookie permission missing";
                                }
                            }
                        }
                        return true;
                    } catch (error) {
                        return false;
                    }
                }
            );
            if (context.session.script.length === 0) {
                context.session.script = null;
            }
        }
        return context;
    } catch (error) {
        throw error;
    }
}

export {
    getApi,
    getMember,
    getAdvisor,
    getFrontendPublic,
    getShared,
    getUser,
    getRequestInformation,
    ContextRequestInformationConnectionInit
};
