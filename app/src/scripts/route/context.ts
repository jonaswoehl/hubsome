import database from "../database/index.js";
import file from "../file/index.js";
import locale from "../locale/index.js";
import route from "./index.js";
import core from "../core/index.js";
import * as config from "@src/config.js";
import hook from "../hook/index.js";
import type {
    Article,
    Cart,
    Cookie,
    HTTPRequest,
    File,
    Member,
    Navigation,
    Page,
    Post,
    ResourceIdentifier,
    ResourceUUID,
    SessionCache,
    SessionConnection,
    SessionMember,
    Subscription,
    Setting,
    User,
    Guest,
    Resource,
    HTTPResponse,
    Script,
    SharedTemplate,
    ResourceTable,
    SessionIssuerResourceFrontend,
    Locale
} from "@src/types/index.js";

export async function getMember(
    memberUuid: ResourceUUID,
    context: SessionCache,
    /** a custom resource built on the member template, defaults to the `member` table  
     * its dataset is stored under `session.member` all the same, see session/member-template.ts#getSessionSlot */
    resource: ResourceIdentifier = "member"
): Promise<SessionCache> {
    // ----------
    // member
    // ----------
    const member: SessionMember | undefined = core.cache.core.get<Member>(resource)?.find(item => item.uuid === memberUuid);
    if (!member) {
        throw "member not found";
    }
    context.session.member = member;
    // the pages and posts a policy (their own or one of their collections) opens for this member, in the
    // language of the request - the public context only holds those without a policy
    const locale = context.connection?.request?.locale ?? context.session.locale ?? undefined;
    const passes = function (item: Page | Post) {
        return item.published && hook["policy/verify"](item, member, resource);
    };
    context.page = core.cache.core.get<Page>("page", locale)?.filter(passes) ?? null;
    context.post = core.cache.core.get<Post>("post", locale)?.filter(passes) ?? null;
    member.page = core.cache.core.get<Page>("page")?.filter(passes) ?? [];
    member.post = core.cache.core.get<Post>("post")?.filter(passes) ?? [];
    // articles
    const coreCacheArticle = core.cache.core.get("article");
    if (coreCacheArticle) {
        const articleAll = coreCacheArticle.filter(function (item) {
            return item.active === true;
        });
        // initialize the array that will hold all articles visible for the member
        const memberArticle: Article[] = [];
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
        member.article = memberArticle;
    }
    // ----------
    // cart
    // ----------
    member.cart =
        core.cache.core.get<Cart>("cart")?.filter(function (cartItem) {
            return (
                cartItem.resource === resource &&
                cartItem.resource_uuid === member.uuid
            );
        }) ?? null;
    // ----------
    // subscriptions - only the ones of this member, e.g. for a theme that lets a paid membership in
    // ----------
    member.subscription =
        core.cache.core.get<Subscription>("subscription")?.filter(function (item) {
            return item.resource === resource && item.resource_uuid === member.uuid;
        }) ?? [];
    return context;
}

export function getUser(context: SessionCache, req?: HTTPRequest) {
    for (const resource of core.cache.core.cache.keys()) {
        try {
            context[resource as ResourceTable] = structuredClone(
                core.cache.core.get(resource)
            );
        } catch (error) { }
    }
    if (context.session.user) {
        context.session.user =
            core.cache.core.get<User>("user")?.find(function (item) {
                return item.uuid === context.session.user?.uuid;
            }) ?? undefined;
    }
    if (req) {
        updateSessionData(context, req);
    }
    return context;
}

export async function getApi(context: SessionCache): Promise<SessionCache> {
    if (!context.session.api) {
        throw "can not find api object in session cache";
    }
    context.session.api.cart =
        core.cache.core.get<Cart>("cart")?.filter(function (cartItem) {
            return (
                cartItem.resource === "api" &&
                cartItem.resource_uuid === context.session.api?.uuid
            );
        }) ?? null;
    return context;
}

/**
 * get the shared context for non-backend routes (api, frontend)
 */
export async function getShared(
    context: SessionCache,
    requestTarget?: "api" | "frontend" | null,
    options?: {
        locale?: string | null;
    }
) {
    context.config = {
        ...config
    };
    context.page = null;
    const page = core.cache.core.get<Page>("page", options?.locale);
    if (page) {
        const pagePublic = page.filter(function (pageItem) {
            return pageItem.published && hook["policy/verify"](pageItem);
        });
        context.page = pagePublic;
    }
    context.post = null;
    const post = core.cache.core.get<Post>("post", options?.locale);
    if (post) {
        const postPublic = post.filter(function (postItem) {
            return postItem.published && hook["policy/verify"](postItem);
        });
        context.post = postPublic;
    }

    // get all articles
    context.article =
        core.cache.core
            .get<Article>("article", options?.locale)
            ?.filter(function (articleItem) {
                return (
                    articleItem.active &&
                    !articleItem.membership &&
                    hook["policy/verify"](articleItem)
                );
            }) ?? null;

    context.promotion =
        core.cache.core.get("promotion")?.filter(function (item) {
            return item.active == true;
        }) ?? null;

    context.member = core.cache.core.get("member");
    context.field = core.cache.core.get("field");
    context.global = core.cache.core.get("global");
    context.share = core.cache.core.get("share");
    context.business = core.cache.core.get("business");
    context.order = core.cache.core.get("order");
    context.country = core.cache.core.get("country");
    context.currency = core.cache.core.get("currency");
    context.tax_rate = core.cache.core.get("tax_rate");
    context.gender = core.cache.core.get("gender");

    const setting = core.cache.core.get<Setting>("setting");
    context.site = {
        name: setting.core.link.root.name,
        url: {
            root: setting.core.link.root
        }
    };

    const sessionIssuer = context.session.issuer?.[requestTarget ?? "frontend"];

    if (sessionIssuer?.resource === "setup") {
        throw "session issuer is setup"
    }
    if (sessionIssuer && "uuid" in sessionIssuer === false) {
        throw "session issuer uuid missing in session context object"
    }

    const file = core.cache.core.get<File>("file");
    const issuerData = (() => {
        try {
            if (!sessionIssuer?.resource || !sessionIssuer.uuid) {
                console.log(sessionIssuer)
                throw "no issuer resource and/or uuid defined"
            }
            return core.cache.core.getResourceByKey<SessionIssuerResourceFrontend>(
                sessionIssuer.resource,
                "uuid",
                sessionIssuer.uuid
            )
        } catch (error) {
            return null
        }
    })();
    ;
    context.file = null;
    if (file) {
        context.file = [];
        for (const fileItem of file) {
            if (fileItem.kind === "file") {
                if (requestTarget !== "api") {
                    try {
                        const passes = hook["policy/verify"](
                            fileItem,
                            issuerData ?? undefined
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
    context.locale = core.cache.core.get<Locale>("locale");

    if (context.session.guest) {
        context.session.guest = core.cache.core.getResourceByKey<Guest>("guest", "uuid", context.session.guest.uuid);
        context.session.guest.cart =
            core.cache.core.get<Cart>("cart")?.filter(function (cartItem) {
                return (
                    cartItem.resource === "guest" &&
                    cartItem.resource_uuid === context.session.guest?.uuid
                );
            }) ?? null;
    }
    const resource = core.cache.core.get<Resource>("resource");
    if (resource) {
        for (const item of resource) {
            context[item.code as ResourceTable] =
                core.cache.core.get<SharedTemplate>(item.code, options?.locale);
        }
    }
    return context;
}

export async function getFrontendPublic(
    context: SessionCache,
    options?: {
        locale?: string | null;
    }
) {
    const coreCacheNavigation = core.cache.core.get<Navigation>("navigation");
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
                            .get<Page>("page", options?.locale, true)
                            ?.find(function (item) {
                                return (
                                    item.published &&
                                    item.uuid === resourceItem.uuid
                                );
                            }) ?? null;
                    if (cacheCorePage) {
                        Object.assign(resourceItem, cacheCorePage);
                        try {
                            if (!context.connection?.request.locale) {
                                throw "no locale found";
                            }
                            locale.localize.resource(
                                cacheCorePage,
                                "page",
                                context.connection?.request.locale
                            );
                        } catch (error) { }
                    }
                    resourceItem.url = route.site.getUrl(
                        resourceItem,
                        context.connection?.request.locale
                    );
                    sectionItem.item[iteration] = resourceItem;
                    iteration++;
                }
            }
        }
    }
    context.navigation = coreCacheNavigation;
    // ----------
    // cookie
    // ----------
    context.cookie = core.cache.core.get<Cookie>("cookie");
    context.setting = core.cache.core.get<Setting>("setting");
    return context;
}

export class ContextRequestInformationConnectionInit
    implements SessionConnection {
    request: SessionConnection["request"];
    constructor(req?: HTTPRequest) {
        const queryDecoded: Record<string, string> = {};
        if (req?.query) {
            for (const key in req.query) {
                queryDecoded[key] = decodeURIComponent(
                    req.query[key]?.toString() ?? ""
                );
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
            resource_alias: null,
            locale: null,
            initial: true,
            param: null,
            site: null
        };
    }
}

/**
 * transfers the most recent session data from the request object to the context object (typically res.locals)
 */
function updateSessionData(context: SessionCache, req: HTTPRequest) {
    context.session = {
        ...{
            id: req.session.id,
            locale: req.session.locale,
            cookie_consent: req.session.cookie_consent,
            signin: req.session.signin
        },
        ...context.session
    };
    // for (const target of ["frontend", "backend", "api"] as const) {
    //     if (!context.session.issuer?.[target]) {
    //         context.session.issuer = {
    //             ...context.session.issuer,
    //             ...{
    //                 [target]: null
    //             }
    //         }
    //     }
    //     // check if the resource type and identifier are stored in the session object
    //     // only does not apply in setup mode, if the frontend site was not opened yet
    //     if (!req.session.issuer?.[target]) {
    //         continue
    //     }
    //     // context.session.issuer[target] = core.cache.core.getResourceByKey(req.session.issuer[target].resource, "uuid", req.session.issuer[target].uuid)
    // }
    return context;
}

export async function getRequestInformation(
    context: SessionCache,
    req: HTTPRequest,
    res: HTTPResponse
) {
    updateSessionData(context, req);
    // context.session.id = req.sessionID;
    context.connection.request.locale =
        res?.locals.connection.request.locale ?? null;
    context.site.url.path = req.path;
    context.site.url.base = req.baseUrl;
    // ----------
    // cookie consent
    // ----------
    if (!req.session.cookie_consent) {
        // set the essential cookies as accepted by default
        req.session.cookie_consent = {
            submit: false,
            consent: null
        };
        const cookie = core.cache.core.get<Cookie>("cookie");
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
    const scriptCache = core.cache.core.get<Script>("script");
    context.session.script = null;
    if (scriptCache) {
        context.session.script = [...scriptCache].filter(function (scriptItem) {
            if (!scriptItem.active) {
                return false;
            }
            try {
                if (scriptItem.cookie) {
                    for (const cookieItem of scriptItem.cookie) {
                        if (
                            !context.session.cookie_consent.consent?.includes(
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
        });
        if (context.session.script.length === 0) {
            context.session.script = null;
        }
    }
    return context;
}
