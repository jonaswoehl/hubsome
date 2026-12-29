import file from "../file/index.js";
import locale from "../locale/index.js";
import route from "./index.js";
import core from "../core/index.js";
import * as config from "@src/config.js";
import { register } from "../session/registry.js";
import { create as createUuid } from "../shared/uuid.js";
import { isPublished, isVisibleTo } from "../shared/visibility.js";
import { getPublishedTag, withoutUnpublishedTag, withoutUnpublishedTagAll } from "../shared/tag.js";
import { getConsent, getOffered } from "../database/cookie/shared.js";
import { getMemberAccess, getMemberAccessResources } from "../member-access/rules.js";
import { getThemeContext } from "../theme/option-context.js";
import type {
    Article,
    Cart,
    ClientUUID,
    Cookie,
    PaymentMethod,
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
import type { BearerMember } from "@src/routes/api/shared.js";

/** the order of two texts, e.g. the paths of files - an empty value first */
function compareText(a: unknown, b: unknown): number {
    return String(a ?? "").localeCompare(String(b ?? ""));
}

export async function getMember(
    memberUuid: ResourceUUID,
    context: SessionCache,
    /** a custom resource built on the member template, defaults to the `member` table  
     * its dataset is stored under `session.member` all the same */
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
    // the pages and posts a policy (their own or one of their collections) opens for this member - `@root.page` and
    // `@root.post` are filtered for them by the member access, see `applyMemberAccessToContext`
    const reader = { item: member as unknown as Record<string, unknown> & { uuid: ResourceUUID }, resource };
    const pagePasses = (item: Page) => isVisibleTo("page", item as unknown as Record<string, unknown>, reader);
    const postPasses = (item: Post) => isVisibleTo("post", item as unknown as Record<string, unknown>, reader);
    member.page = withoutUnpublishedTagAll(core.cache.core.get<Page>("page")?.filter(pagePasses) ?? []);
    member.post = withoutUnpublishedTagAll(core.cache.core.get<Post>("post")?.filter(postPasses) ?? []);
    // the articles this member sees: published and let in by their policies, like `@root.article` - with their custom
    // media, read from the files of the cache. copies, so the articles of the cache stay as they are
    const coreCacheArticle = core.cache.core.get<Article>("article");
    if (coreCacheArticle) {
        const articleVisible = coreCacheArticle
            .filter(item => isVisibleTo("article", item as unknown as Record<string, unknown>, reader));
        // the custom media of every article, read once - the files below `/article/<uuid>/custom`
        const mediaPath = new Map(articleVisible.map(item => [
            item.uuid,
            file.utility.createMediaPathRelative("article", item.uuid, "custom")
        ]));
        const custom = new Map<ResourceUUID, File[]>();
        for (const fileItem of core.cache.core.get<File>("file") ?? []) {
            const uuid = typeof fileItem.path === "string" ? fileItem.path.split("/")[2] : undefined;
            const path = uuid ? mediaPath.get(uuid) : undefined;
            if (!uuid || !path || !fileItem.path.startsWith(path) || !isPublished("file", fileItem as unknown as Record<string, unknown>)) {
                continue;
            }
            custom.set(uuid, [...(custom.get(uuid) ?? []), fileItem]);
        }
        member.article = articleVisible.map(function (item) {
            const media = (custom.get(item.uuid) ?? [])
                .sort((a, b) => compareText(a.type, b.type) || compareText(a.path, b.path) || compareText(a.name, b.name));
            return { ...item, file: { media: { custom: media.length > 0 ? media : null } } } as Article;
        });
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
    // what a theme may read of the configuration - not the database (its credentials) and not the keys
    const { 
        database: _database, 
        secret: _secret, 
        ...configPublic 
    } = config;
    context.config = configPublic;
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
    // ----------
    // resources
    // ----------
    // every resource with rules (of an admin, an extension or hubsome), custom or of hubsome - one without holds
    // nothing. for the frontend as they are: what a member or a guest reads of them is filtered afterwards, see
    // `applyMemberAccessToContext`. an api key is not bound to the member access - it gets what a resource shows
    // nobody signed in (`isVisible`)
    const target = context as unknown as Record<string, unknown>;
    for (const code of getMemberAccessResources()) {
        if (getMemberAccess(code).source === "none") {
            target[code] = null;
            continue;
        }
        const items = core.cache.core.get<Record<string, unknown>>(code, options?.locale);
        if (!items) {
            target[code] = items;
            continue;
        }
        let itemsVisible = items;
        if (requestTarget === "api") {
            itemsVisible = code === "file"
                ? items.filter(item => item.kind === "file" && isPublished(code, item))
                : items.filter(item => isVisibleTo(code, item, null));
        }
        // the tags not published - neither as a list nor among the tags of an item (e.g. a page)
        if (code === "tag") {
            itemsVisible = getPublishedTag(itemsVisible as unknown as { uuid: ResourceUUID }[]) as unknown as Record<string, unknown>[];
        }
        target[code] = withoutUnpublishedTagAll(itemsVisible);
    }
    // the active theme with the values of its options - an api key reads the settings instead
    if (requestTarget !== "api") {
        context.theme = getThemeContext(context);
    }
    return context;
}

export async function getFrontendPublic(
    context: SessionCache,
    options?: {
        locale?: string | null;
    }
) {
    // a copy: the items get the page and the url in the language of this request, the navigation of the cache is shared by
    // every session
    const navigation = core.cache.core.get<Navigation>("navigation", null, true);
    if (navigation) {
        for (const navigationItem of navigation) {
            if (!navigationItem.section) {
                continue;
            }
            for (const sectionItem of navigationItem.section) {
                if (!sectionItem.item) {
                    continue;
                }
                let iteration = 0;
                for (const resourceItem of sectionItem.item) {
                    const cacheCorePageFound =
                        core.cache.core
                            .get<Page>("page", options?.locale)
                            ?.find(function (item) {
                                return (
                                    item.published &&
                                    item.uuid === resourceItem.uuid
                                );
                            }) ?? null;
                    if (cacheCorePageFound) {
                        // a copy of this page only, not of all of them - this runs for every item of every session
                        const cacheCorePage = structuredClone(cacheCorePageFound);
                        Object.assign(resourceItem, withoutUnpublishedTag(cacheCorePage));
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
    context.navigation = navigation;
    // ----------
    // cookie
    // ----------
    // the cookies offered for consent - the inactive ones never reach the website
    context.cookie = getOffered(core.cache.core.get<Cookie>("cookie"));
    // ----------
    // payment methods
    // ----------
    // the active ones, for the checkout of a theme - what the buyer reads of them, never their config (the keys)
    context.payment_method = (core.cache.core.get<PaymentMethod>("payment_method", options?.locale) ?? [])
        .filter(item => item.active)
        .map(item => ({
            uuid: item.uuid,
            code: item.code,
            name: item.name,
            type: item.type,
            description_html: item.description_html ?? null,
            description_css: item.description_css ?? null,
            description_js: item.description_js ?? null,
            _resource: "payment_method"
        }));
    // a theme, and the html of a page, render whatever is in the context - not the passwords of the private mode or
    // the tokens of the linkage, which the server checks and sends itself
    const setting = core.cache.core.get<Setting>("setting");
    context.setting = {
        ...setting,
        core: {
            ...setting.core,
            access: { ...setting.core.access, private: { ...setting.core.access.private, password: null } },
            linkage: { ...setting.core.linkage, server: null, client: null }
        }
    };
    return context;
}

export class ContextRequestInformationConnectionInit
    implements SessionConnection {
    client_uuid: SessionConnection["client_uuid"];
    request: SessionConnection["request"];
    constructor(req?: HTTPRequest) {
        this.client_uuid = createUuid() as ClientUUID;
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
    // for every request, as the context is shared by the pages of a session: only a page of the preview shows its draft
    context.theme = getThemeContext(context);
    // ----------
    // cookie consent
    // ----------
    // what the visitor chose, of the cookies still offered - and every necessary cookie, which cannot be declined: on
    // the first request (nothing chosen yet), as well as one marked as necessary or switched on after they chose
    const cookieAll = core.cache.core.get<Cookie>("cookie");
    if (!req.session.cookie_consent) {
        req.session.cookie_consent = {
            submit: false,
            consent: null
        };
    }
    // the choice itself stays as it is - a cookie switched off for a while is consented to again once it is back
    context.session.cookie_consent = {
        ...req.session.cookie_consent,
        consent: getConsent(cookieAll, req.session.cookie_consent.consent)
    };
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

/** 
 * a member token is answered from a context of its own, held in the frontend session cache under this key 
 */
export function getMemberTokenSessionKey(tokenUuid: ResourceUUID): string {
    return `member_token:${tokenUuid}`;
}

/** 
 * how long the context of a member token stays cached without a request - its next request builds it anew 
 */
const memberTokenIdleMs = 60 * 60 * 1000;

/** 
 * the language of a request with a member token - `?locale=`, else `Accept-Language`, else the default 
 */
function getMemberTokenLocale(req: HTTPRequest): string {
    const requested = typeof req.query?.locale === "string"
        ? req.query.locale
        : req.headers["accept-language"]?.split(",").map(item => item.split(";")[0]?.trim().split("-")[0]).find(Boolean);
    return requested && locale.request.isLocaleSupported(requested) ? requested : locale.request.getDefault();
}

/**
 * the session context of a member token: a request with it is answered as if the member were signed in in the
 * browser, so every endpoint of an extension sees the member (`session.issuer.frontend`, `session.member`). it has no
 * row in `session` - it is rebuilt with every other session, dropped after an hour without a request and when the
 * token is revoked (hook token/delete)
 */
export async function getMemberToken(member: BearerMember, req: HTTPRequest): Promise<SessionCache> {
    const requestLocale = getMemberTokenLocale(req);
    const cached = core.cache.session.get(member.session_key, "frontend", false);
    if (cached && !cached._clear && cached.connection?.request?.locale === requestLocale) {
        core.cache.session.touch(member.session_key);
        return cached;
    }
    const setting = core.cache.core.get("setting");
    const connection = new ContextRequestInformationConnectionInit(req);
    connection.request.locale = requestLocale;
    const context = {
        connection,
        config,
        setting,
        site: {
            name: setting.core.link.root.name,
            url: { root: setting.core.link.root }
        },
        session: {
            id: member.session_key,
            locale: requestLocale,
            cookie_consent: {},
            signin: { frontend: true },
            issuer: { frontend: { resource: member.resource, uuid: member.uuid } },
            member: { uuid: member.uuid }
        }
    } as unknown as SessionCache;
    await core.cache.session.buildForMember(member.uuid, context, { locale: requestLocale }, member.resource);
    core.cache.session.set(member.session_key, context, "frontend", { idleMs: memberTokenIdleMs });
    // known to the registry like a browser session, so what rebuilds the sessions of a member rebuilds this one too
    register(member.session_key, member.resource, member.uuid);
    return context;
}
