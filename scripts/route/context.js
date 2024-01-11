import * as database from "../database/index.js";
import * as inject from "./inject.js";
import * as file from "../file/index.js";
import * as locale from "../locale/index.js";
import * as route from "../route/index.js";
import { cache as cacheCore } from "../core/cache/core.js";
import hook from "../hook/index.js";

// --------------------
//  @context is the object that will be extended with the member specific data (typically res.locals)
// --------------------
async function getMember(memberUuid, context) {
    try {
        // ----------
        // member
        // ----------
        context.session.member = cacheCore.get("member")?.find(function (item) {
            return item.uuid === memberUuid
        })
        if (!context.session.member) {
            throw "member not found"
        }
        // ----------
        // membership
        // ----------
        context.session.member.membership = context.session.member.business !== null ? await database.membership.data.get(context.session.member.business.membership_uuid) : null;
        // ----------
        // posts
        // ----------
        // get only the posts available for the membership
        context.session.member.post = null;
        if (context.session.member.membership !== null) {
            context.session.member.post = await database.post_has_resource.membership.getPost(context.session.member.business.membership_uuid);
        }
        // extend the post data
        if (context.session.member.post !== null && context.session.member.post.length > 0) {
            for (const item of context.session.member.post) {
                item.tag = await database.post_has_resource.tag.getTag(item.uuid);
                item.user = await database.post_has_resource.user.getUser(item.uuid);
            }
        }
        // ----------
        // inquiries
        // ----------
        // get all inquiries linked to the member
        let memberInquiry = null;
        const memberInquiryUuid = await database.inquiry_has_resource.member.getInquiryUuid(context.session.member.uuid);
        // make sure there is at least on inquiry to prevent crashes
        if (memberInquiryUuid !== null) {
            memberInquiry = [];
            const inquiry = cacheCore.get("inquiry");
            for (const cacheInquiryItem of inquiry) {
                if (memberInquiryUuid.includes(cacheInquiryItem.uuid)) {
                    memberInquiry.push(cacheInquiryItem)
                }
            }
        };
        context.session.member.inquiry = memberInquiry;
        // ----------
        // pages
        // ----------
        context.session.member.page = cacheCore.get("page");
        // ----------
        // posts
        // ----------
        context.session.member.post = cacheCore.get("post");
        // ----------
        // articles
        // ----------
        // get all articles
        const coreCacheArticle = cacheCore.get("article");
        if (coreCacheArticle) {
            const articleAll = coreCacheArticle.filter(function (item) {
                return item.active === true
            })
            // initialize the array that will hold all articles visible for the member
            const memberArticle = [];
            // iterate over all article to see if they have membership restrictions and if they are met by the member
            for (const articleItem of articleAll) {
                if (!articleItem.active) {
                    continue
                }
                // get all memberships linked to the article
                const articleMembership = await database.article_has_resource.membership.getMembership(articleItem.uuid);
                // if the article is not restricted to certain memberships, it can be visible for the member
                if (!articleMembership) {
                    memberArticle.push(articleItem)
                } else {
                    // if the article has membership restrictions, check if the member meets them
                    if (context.session.member.membership !== null && articleMembership.some(function (membershipItem) {
                        return membershipItem.uuid == context.session.member.business.membership_uuid
                    })) {
                        memberArticle.push(articleItem)
                    }
                }
            }
            for (const item of memberArticle) {
                item.file = {
                    media: {
                        custom: await database.file.all.getByPathRegex(file.utility.createMediaPathRelative("article", item.uuid, "custom"))
                    }
                }
            }
            // make the filtered articles available for the member
            context.session.member.article = memberArticle;
        }
        // ----------
        // cart
        // ----------
        const cacheCoreCart = cacheCore.get("cart");
        context.session.member.cart = cacheCoreCart.find(function (cartItem) {
            return cartItem.resource === "member" && cartItem.resource_uuid === context.session.member.uuid
        }) ?? null;
        // ----------
        // chat
        // ----------
        context.session.member.chat = null;
        const cacheCoreChat = cacheCore.get("chat");
        if (cacheCoreChat !== null) {
            context.session.member.chat = cacheCoreChat.filter(function (item) {
                return item.resource === "member" && item.resource_uuid === context.session.member.uuid
            })
        }
        return context
    } catch (error) {
        throw error
    }
}

function getUser(context, req) {
    for (const resource of cacheCore.keys()) {
        try {
            context[resource] = structuredClone(cacheCore.get(resource))
        } catch(error) {}
    }
    if (context.session.user) {
        context.session.user = cacheCore.get("user").find(function (item) {
            return item.uuid === context.session.user.uuid
        })
    }
    if (req) {
        updateSessionData(context, req);
    }
    return context
}

// --------------------
//  @context is the object that will be extended with the member specific data (typically res.locals)
// --------------------
async function getAdvisor(advisorUuid, context) {
    try {
        context.session.advisor = cacheCore.get("advisor")?.find(function (item) {
            return item.uuid === advisorUuid
        });
        if (!context.session.advisor) {
            throw "advisor not found"
        }
        // ----------
        // inquiries
        // ----------
        context.session.advisor.inquiry = await database.inquiry_has_resource.advisor.getInquiry(context.session.advisor.uuid);
        // ----------
        // articles
        // ----------
        context.session.advisor.article = cacheCore.get("article")?.filter(function (item) {
            return item.active
        });

        const cacheCoreCart = cacheCore.get("cart");
        context.session.advisor.cart = cacheCoreCart.find(function (cartItem) {
            return cartItem.resource === "advisor" && cartItem.resource_uuid === context.session.advisor.uuid
        }) ?? null;
        const pageAll = cacheCore.get("page").filter(function (item) {
            return item.published
        });
        context.page = pageAll
        context.session.advisor.page = pageAll.filter(function(item) {
            return hook["policy/verify"](item, context.session.advisor, "advisor")
        });
        const postAll = cacheCore.get("post");
        context.post = postAll;
        context.session.advisor.post = postAll.filter(function(item) {
            return hook["policy/verify"](item, context.session.advisor, "advisor")
        });;
        return context
    } catch (error) {
        throw error
    }
}

class PublicInjectInit {
    constructor(header, footer) {
        this.header = header;
        this.footer = footer;
    }
}

async function getApi(context) {
    try {
        const cacheCoreCart = cacheCore.get("cart");
        context.session.api.cart = cacheCoreCart.find(function (cartItem) {
            return cartItem.resource === "api" && cartItem.resource_uuid === context.session.api.uuid
        }) ?? null;
        return context
    } catch (error) {
        throw error
    }
}

/**
 * get the shared context for non-backend routes (api, frontend)
 * @param {*} context the context object that will be extended
 * @param {string} requestTarget "frontend" is implicit, "api" needs to be provided
 * @returns 
 */
async function getShared(context, requestTarget) {
    try {
        context.page = null;
        const page = cacheCore.get("page");
        if (page) {
            const pagePublic = page.filter(function (pageItem) {
                return pageItem.published && !pageItem.restricted && hook["policy/verify"](pageItem, null)
            });
            context.page = pagePublic;
        }
        context.post = null;
        const post = cacheCore.get("post");
        if (post) {
            const postPublic = post.filter(function (postItem) {
                return postItem.published && !postItem.restricted && hook["policy/verify"](postItem, null)
            });
            context.post = postPublic;
        }
        // ----------
        // articles
        // ----------
        // get all articles
        context.article = cacheCore.get("article")?.filter(function (articleItem) {
            return articleItem.active && !articleItem.membership && hook["policy/verify"](articleItem, null)
        }) ?? null;

        context.promotion = cacheCore.get("promotion")?.filter(function (item) {
            return item.active == true
        }) ?? null;

        // ----------
        // member
        // ----------
        context.member = cacheCore.get("member");
        // ----------
        // division
        // ----------
        context.division = cacheCore.get("division");
        // ----------
        // field
        // ----------
        context.field = cacheCore.get("field");
        // ----------
        // share
        // ----------
        context.share = cacheCore.get("share");
        // ----------
        // advisor
        // ----------
        context.advisor = cacheCore.get("advisor");
        // ----------
        // business
        // ----------
        context.business = cacheCore.get("business");
        // ----------
        // country
        // ----------
        context.country = cacheCore.get("country");

        const settingCoreLink = await database.setting.core.link.get();
        context.site = {
            name: settingCoreLink.root.name,
            url: {
                root: settingCoreLink.root
            }
        }
        // ----------
        // file
        // ----------
        const file = cacheCore.get("file");
        context.file = null;
        if (file) {
            context.file = [];
            for (const fileItem of file) {
                if (fileItem.kind === "file") {
                    if (requestTarget !== "api") {
                        try {
                            const passes = hook["policy/verify"](fileItem, context.session.issuer.frontend, context.session.issuer.frontend.resource);
                            if (!passes) {
                                throw `not passing policy`
                            }
                        } catch(error) {
                            continue
                        }
                    }
                    context.file.push(fileItem)
                }
            }
        }
        // ----------
        // locale
        // ----------
        context.locale = cacheCore.get("locale");
        // ----------
        // vacancy
        // ----------
        context.vacancy = cacheCore.get("vacancy")?.filter(function (item) {
            return item.active
        }) ?? null;


        const cacheCoreCart = cacheCore.get("cart");
        if (context.session.guest) {
            context.session.guest.cart = cacheCoreCart.find(function (cartItem) {
                return cartItem.resource === "guest" && cartItem.resource_uuid === context.session.guest.uuid
            }) ?? null;
        }

        return context
    } catch (error) {
        throw error
    }
}

// --------------------
//  @context is the object that will be extended with the member specific data (typically res.locals)
// --------------------
async function getFrontendPublic(context) {
    try {
        // get the business that runs the plattform and write it to the session for displaying purpose
        const coreBusinessUuid = await database.setting.core.brand.getBusiness();
        context.brand = {
            business: cacheCore.get("business")?.find(function (item) {
                return item.uuid === coreBusinessUuid
            }) ?? null,
            social: await database.setting.core.social.get()
        }
        context.core = {
            locale: {
                available: await database.setting.core.language.getAvailable()
            }
        }
        const coreCacheNavigation = cacheCore.get("navigation");
        if (coreCacheNavigation) {
            for (const navigationItem of coreCacheNavigation) {
                if (!navigationItem.section) {
                    continue
                }
                for (const sectionItem of navigationItem.section) {
                    if (!sectionItem.item) {
                        continue
                    }
                    let iteration = 0;
                    for (const resourceItem of sectionItem.item) {
                        const cacheCorePage = cacheCore.get("page")?.find(function (item) {
                            return item.published && item.uuid === resourceItem.uuid
                        });
                        if (cacheCorePage) {
                            Object.assign(resourceItem, cacheCorePage)
                        }
                        resourceItem.url = route.site.getUrl(resourceItem, context.connection?.request.locale);
                        try {
                            await locale.localize.resource(cacheCorePage, "page", context.connection?.request.locale);
                        } catch (error) { }
                        sectionItem.item[iteration] = resourceItem;
                        iteration++;
                    }
                }
            }
        }
        context.navigation = coreCacheNavigation;
        // get the active theme to retreive its config for the frontend
        const themeActive = await database.theme.data.getActive();
        const themeConfigCustom = themeActive !== null ? await database.theme.data.getConfigCustom(themeActive.uuid) : null;
        context.theme = {
            setting: {
                custom: themeConfigCustom
            }
        }
        context.inject = new PublicInjectInit(await inject.getHeader(), inject.getFooter());
        // ----------
        // cookie
        // ----------
        context.cookie = cacheCore.get("cookie");
        context.setting = cacheCore.get("setting");
        return context
    } catch (error) {
        throw error
    }
}

class ContextRequestInformationConnectionInit {
    constructor(req) {
        this.request = {
            original_url: req?.originalUrl ?? null,
            base_url: req?.baseUrl ?? null,
            path: req?.path ?? null,
            query: req?.query ?? null,
            resource: null,
            resource_uuid: null,
            resource_slug: null,
            locale: null,
            initial: true
        }
    }
}

function updateSessionData(context, req) {
    context.session = {
        ...req.session,
        ...context.session,
        ...{
            id: req.sessionID
        }
    };
    return context
}

async function getRequestInformation(context, req, res) {
    try {
        updateSessionData(context, req);
        // context.session.id = req.sessionID;
        context.connection.request.locale = res?.locals.connection.request.locale ?? null;

        context.site.url.path = req.path;
        context.site.url.base = req.baseUrl;

        const resource = ["advisor", "member"];
        let sessionResource = null;
        for (const resourceItem of resource) {
            if (resourceItem in req.session && "session" in context && resourceItem in context.session) {
                sessionResource = {
                    resource: resourceItem,
                    uuid: req.session[resourceItem].uuid
                }
            }
        };
        // ----------
        // resource config
        // ----------
        for (const resourceItem of resource) {
            if ("session" in context && resourceItem in context.session) {
                context.session[resourceItem].config = await database[resourceItem].config.get(context.session[resourceItem].uuid);
            }
        };
        // ----------
        // cookie consent
        // ----------
        if (!req.session.cookie_consent) {
            // set the essential cookies as accepted by default
            req.session.cookie_consent = {
                submit: false,
                consent: null
            }
            const cookie = cacheCore.get("cookie");
            const cookieEssential = cookie?.filter(function (cookieItem) {
                return cookieItem.type === "essential"
            }) ?? null;
            // write the essential cookies as consented into the session
            if (cookieEssential) {
                req.session.cookie_consent.consent = cookieEssential.map(function (cookieItem) {
                    return cookieItem.uuid
                })
            }
        }
        // write the currently accepted cookies to res.locals
        context.session.cookie_consent = req.session.cookie_consent;
        // ----------
        // scripts depending on cookie consent
        // ----------
        const scriptCache = cacheCore.get("script");
        context.session.script = null;
        if (scriptCache) {
            context.session.script = [...scriptCache].filter(function (scriptItem) {
                try {
                    if (scriptItem.cookie) {
                        for (const cookieItem of scriptItem.cookie) {
                            if (!context.session.cookie_consent.consent.includes(cookieItem.uuid)) {
                                throw "cookie permission missing"
                            }
                        };
                    }
                    return true
                } catch (error) {
                    return false
                }
            });
        }
        return context
    } catch (error) {
        throw error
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
}