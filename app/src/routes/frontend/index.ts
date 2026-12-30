import type {
    Extension,
    Guest,
    HTTPRequest,
    HTTPResponse
} from "@types";

import express, { type NextFunction } from "express";
const router = express.Router();

import * as config from "@src/config.js";
import route from "@src/scripts/route/index.js";
import locale from "@src/scripts/locale/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import hook from "@src/scripts/hook/index.js";
import session from "@src/scripts/session/index.js";
import { clearSessionListener } from "@src/scripts/socket/connection.js";
import siteRoute from "@src/routes/frontend/site.js";
import { renderShare } from "@src/scripts/route/share.js";
import { applyMemberAccessToContext } from "@src/scripts/member-access/context.js";
import feedRoute from "@src/routes/frontend/feed.js";
import sitemapRoute from "@src/routes/frontend/sitemap.js";
import robotsRoute from "@src/routes/frontend/robots.js";
import llmsRoute from "@src/routes/frontend/llms.js";
import aiCatalogRoute from "@src/routes/frontend/ai-catalog.js";
import { getPathLocal } from "@src/scripts/shared/redirect.js";
import { isPrivateActive, isPrivateLocked } from "@src/scripts/session/private.js";

export const sessionContext = {};
export const sessionExpress = {};

export let requestsPerMinute = 0;
let lastMinute = Math.floor(Date.now() / 60000);

router.use((req: HTTPRequest, res: HTTPResponse, next) => {
    const currentMinute = Math.floor(Date.now() / 60000);
    if (currentMinute > lastMinute) {
        requestsPerMinute = 0;
        lastMinute = currentMinute;
    }
    requestsPerMinute++;
    next();
});

router.use(
    "/favicon.ico",
    (req: HTTPRequest, res: HTTPResponse, next: NextFunction) => res.status(404)
);

// private mode: what lists the content of the website is not found without the password, whatever its own setting says -
// and with it no cache on the way keeps it for others
router.use(
    ["/sitemap.xml", "/llms.txt", "/feed.xml", "/rss.xml", "/.well-known/ai-catalog.json", "/.well-known/mcp/server-card.json"],
    (req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
        if (!isPrivateActive()) {
            return next();
        }
        res.set("Cache-Control", "private, no-store");
        if (isPrivateLocked(req.session)) {
            return res.sendStatus(404);
        }
        next();
    }
);

router.use("/sitemap.xml", sitemapRoute);

router.use("/robots.txt", robotsRoute);

// for ai agents, ahead of the language of the request like the files above
router.use("/llms.txt", llmsRoute);
router.use("/.well-known", aiCatalogRoute);
// the posts for feed readers
router.use(feedRoute);

// initialize the connection object that will hold request information
router.use("/{*path}", (req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
        // initialize the connection object for further access
        res.locals.connection = new route.context.ContextRequestInformationConnectionInit(req);
        next();
    }
);

// an app waits for this signin - once the session is signed in, whatever page
// the theme sends the member to after the signin, it goes on to hand the app its code
router.use((req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
    if (req.method === "GET" && req.session.app_authorize && req.session.signin?.frontend && req.session.issuer?.frontend?.resource !== "guest") {
        return res.redirect("/signin/authorize/continue");
    }
    next();
});

// a visitor was sent from a restricted page to the signin - once the session is signed in,
// the page opens again, whichever page the theme sends the member to after the signin. a signin of an app waiting
// above goes first
router.use((req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
    const pending = req.session.signin_return;
    if (!pending || req.method !== "GET") {
        return next();
    }
    const signedIn = req.session.signin?.frontend && req.session.issuer?.frontend?.resource !== "guest";
    const expired = Date.now() - pending.created_at > config.signin.return_ms;
    if (!signedIn && !expired) {
        return next();
    }
    delete req.session.signin_return;
    const path = getPathLocal(pending.path);
    if (expired || !path || path === req.originalUrl) {
        return next();
    }
    return res.redirect(path);
});

router.use(async (req: HTTPRequest, res: HTTPResponse, next) => {
    if (!req.session.signin?.frontend && !req.session.guest) {
        try {
            const guestData = core.cache.core.getResourceByKey<Guest>("guest", "session_id", req.sessionID);
            await session.registry.registerIssuer(
                req.session,
                "guest",
                guestData.uuid,
                "frontend"
            );
        } catch(error) {
            const guestData = await hook["guest/create"]({
                session_id: req.sessionID
            });
            await session.registry.registerIssuer(
                req.session,
                "guest",
                guestData.uuid,
                "frontend"
            );
        }
    }
    next();
});

// update the object based session registry store based on the database based session store
router.use((req: HTTPRequest, res: HTTPResponse, next) => {
    if (!req.session.issuer?.frontend?.uuid) {
        throw "can not determine frontend session issuer";
    }
    session.registry.register(
        req.sessionID,
        req.session.issuer.frontend.resource,
        req.session.issuer.frontend.uuid
    );
    next();
});

// detect the appropriate locale and redirect, if necessary
router.use("/{*path}", async (req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
        // initialize the connection object for further access
        const returnedLocale = locale.request.getCurrent(req, res);
        if (typeof returnedLocale !== "string") {
            return;
        }
        res.locals.connection.request.locale = returnedLocale;
        next();
    }
);

// --------------------------------------------------
// data defined in res.locals is available in every route from here
// data in req.session should not be used anymore from here
// --------------------------------------------------
router.use(async (req: HTTPRequest, res: HTTPResponse, next) => {
    res.locals.session = Object.assign(res.locals.session, req.session);
    // the context is in the language of the request - the preview of the content leaves the one of the session as it is
    if (res.locals.connection.request.locale) {
        res.locals.session.locale = res.locals.connection.request.locale;
    }
    try {
        const { connection } = res.locals;
        // get the cached context for the session id of the request
        const contextCached = core.cache.session.get(
            req.sessionID,
            "frontend",
            false
        );
        // no context is cached yet, build the cache - anew as well when the language changed, as the
        // context holds the resources in the language it was built for
        const localeChanged = contextCached?.connection?.request?.locale !== res.locals.connection.request.locale;
        if (!contextCached || contextCached._clear || localeChanged) {
            await route.context.getFrontendPublic(res.locals, {
                locale: res.locals.connection.request.locale
            });
            await route.context.getShared(res.locals, "frontend", {
                locale: res.locals.connection.request.locale
            });
            // only make the following data available when the member is signed in
            if (req.session.signin && req.session.member) {
                // a member or a custom resource built on the member template
                const issuerResource = req.session.issuer?.frontend?.resource;
                await route.context.getMember(
                    req.session.member.uuid,
                    res.locals,
                    issuerResource && session.memberTemplate.isMemberTemplate(issuerResource)
                        ? issuerResource
                        : "member"
                );
            }
            // only what the member (or a guest) may read of the resources with rules
            const issuerFrontend = req.session.issuer?.frontend;
            applyMemberAccessToContext(
                res.locals,
                req.session.signin && req.session.member
                    ? { resource: issuerFrontend?.resource && session.memberTemplate.isMemberTemplate(issuerFrontend.resource) ? issuerFrontend.resource : "member", uuid: req.session.member.uuid }
                    : null
            );
            // write the compiled context to the cache identified by the session id
            core.cache.session.set(req.sessionID, res.locals, "frontend");
        } else {
            // res.locals needs to have priority in order to reflect request level information, e.g. locale
            contextCached.connection = res.locals.connection;
            // the language of the request is always the one of the session
            if (res.locals.connection.request.locale) {
                contextCached.session.locale = res.locals.connection.request.locale;
            }
            res.locals = contextCached;
        }
        // update the cache with request specific information
        await route.context.getRequestInformation(res.locals, req, res);
        res.locals.connection = connection;
        next();
    } catch (error) {
        console.trace(error);
        res.render("status", {
            error: new shared.status.Status(503)
        });
    }
});

// keeps the page as it is rendered, so its listeners render it again and not the one another tab opened since
router.use((req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
    // the context is shared by the requests of a session - another one may have set its connection until this one renders
    const { connection } = res.locals;
    const { path, base } = res.locals.site.url;
    const render = res.render.bind(res);
    res.render = function (view: string, options?: Record<string, any> | ((error: Error, html: string) => void), callback?: (error: Error, html: string) => void) {
        res.locals.connection = connection;
        // what a route adds to the context (e.g. the share, the status) - a refresh sets the rest itself
        const { layout, compile, data, slug, title, ...viewData } = options && typeof options === "object" ? options : {};
        session.clientPage.register({
            session_id: req.sessionID,
            target: "frontend",
            connection,
            site_url: { path, base },
            inject: res.locals.inject ?? null,
            view,
            view_data: viewData
        });
        return render(view, options as object, callback);
    } as HTTPResponse["render"];
    next();
});

// a new page visit invalidates the listener uuids of the session that belong to no page,
// since they were bound to dom elements that no longer exist after navigation/refresh
router.use((req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
    clearSessionListener(req.sessionID, "frontend");
    next();
});

router.use("{/:locale}/e/:extension_uuid", async (req: HTTPRequest, res: HTTPResponse, next: NextFunction) => {
    try {
        const cacheExtension = core.cache.core.get<Extension>("extension");
        if (cacheExtension === null) {
            throw "no extensions found";
        }
        const extension =
            core.cache.core
                .get<Extension>("extension")
                ?.find(function (item) {
                    return item.uuid === req.params.extension_uuid;
                }) ?? null;
        if (!extension) {
            throw "extension not found";
        }
        const extensionImport = await extension.get(extension.code);
        const extensionContext = await core.context.extension.get(
            extension.code,
            res.locals.session.id
        );
        if (!extensionImport.router) {
            throw "no router method defined";
        }
        res.locals._extension = {
            utility: extensionContext
        };
        extensionImport.router(req, res, next);
    } catch (error) {
        res.status(500).send(error);
    }
});

// handling of functional routes
// a share link resolved by the functional share route is rendered here,
// once the session and the context of the page are set up - anything else passes on to the site route
router.use(renderShare);
router.use("/", siteRoute);

export default router;
