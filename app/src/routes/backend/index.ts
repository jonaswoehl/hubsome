import type { Resource, Setting, HTTPRequest, HTTPResponse } from "@types";

import express, { type NextFunction } from "express";
const router = express.Router();

import core from "@src/scripts/core/index.js";
import { ContextRequestInformationConnectionInit } from "@src/scripts/route/context.js";
import database from "@src/scripts/database/index.js";
import route from "@src/scripts/route/index.js";
import session from "@src/scripts/session/index.js";
import shared from "@src/scripts/shared/index.js";
import { clearSessionListener } from "@src/scripts/socket/connection.js";

import apiRoute from "./api.js";
import webhookRoute from "./webhook.js";
import articleRoute from "./article.js";
import backupRoute from "./backup.js";
import businessRoute from "./business.js";
import cartRoute from "./cart.js";
import collectionRoute from "./collection.js";
import cookieRoute from "./cookie.js";
import countryRoute from "./country.js";
import currencyRoute from "./currency.js";
import shareRoute from "./share.js";
import fieldRoute from "./field.js";
import fileRoute from "./file.js";
import globalRoute from "./global.js";
import localeRoute from "./locale.js";
import mailboxRoute from "./mailbox.js";
import aiInstanceRoute from "./ai_instance.js";
import aiRoute from "./ai.js";
import meRoute from "./me.js";
import memberRoute from "./member.js";
import membershipRoute from "./membership.js";
import { getChartRange, getDashboard } from "@src/scripts/view/dashboard.js";
import navigationRoute from "./navigation.js";
import orderRoute from "./order.js";
import pageRoute from "./page.js";
import paymentRoute from "./payment.js";
import paymentMethodRoute from "./payment_method.js";
import policyRoute from "./policy.js";
import postRoute from "./post.js";
import promotionRoute from "./promotion.js";
import subscriptionRoute from "./subscription.js";
import voucherRoute from "./voucher.js";
import resourceRoute from "./resource.js";
import memberAccessRoute from "./member-access.js";
import roleRoute from "./role.js";
import { getBackendPageKey, isBackendPageAllowed } from "@src/scripts/session/backend-access.js";
import scriptRoute from "./script.js";
import settingRoute from "./setting.js";
import setupRoute from "./setup.js";
import signinRoute from "./signin.js";
import tagRoute from "./tag.js";
import taxRateRoute from "./tax_rate.js";
import templateRoute from "./template.js";
import unitRoute from "./unit.js";
import userRoute from "./user.js";
import { getBackendLocale } from "@src/scripts/locale/backend.js";

router.use(
    "/{*path}",
    function (req: HTTPRequest, res: HTTPResponse, next: NextFunction): void {
        // initialize the connection object for further access
        res.locals.connection = new ContextRequestInformationConnectionInit(
            req
        );
        next();
    }
);

// check if the user has an active and signed in session
router.use(function (req: HTTPRequest, res: HTTPResponse, next): void {
    const setting = core.cache.core.get<Setting>("setting");
    if (!setting.core.status.setup.complete) {
        res.locals.session.issuer = {
            backend: {
                resource: "setup"
            }
        };
        return next();
    }
    // if the user is already signed
    if (!req.session.user && (req.path === "/" || req.path !== "/signin")) {
        // ignore special cases to prevent infinite loops
        // case "/" is when the user filled out the sign in form and was redirected to the email confirmation
        // case "/signin" is when the user comes from the signin email with the signin link
        // redirect to the landing page to enforce the sign in
        return res.redirect(`/${setting.core.link.backend.namespace}/signin`);
    }
    next();
});

router.use(function (req: HTTPRequest, res: HTTPResponse, next) {
    if (
        req.session.issuer?.backend?.resource !== "setup" &&
        req.session.signin?.backend &&
        req.session.issuer?.backend?.uuid
    ) {
        session.registry.register(
            req.sessionID,
            req.session.issuer.backend.resource,
            req.session.issuer.backend.uuid
        );
    }
    next();
});

router.use(function (req: HTTPRequest, res: HTTPResponse, next) {
    const contextCached = core.cache.session.get(
        req.sessionID,
        "backend",
        false
    );
    if (!contextCached || contextCached._clear) {
        route.context.getUser(res.locals, req);
        core.cache.session.set(req.sessionID, res.locals, "backend");
    } else {
        contextCached.connection = res.locals.connection;
        res.locals = contextCached;
    }
    // the context is shared by the requests of a session - another one may have set its connection until this one renders
    const { connection } = res.locals;
    // the data a route renders its view with (e.g. api_native_resource of api/edit) is kept with the page - a refresh by
    // a listener (client.refresh) renders the view from it
    const render = res.render.bind(res);
    res.render = function (view: string, options?: object | ((error: Error, html: string) => void), callback?: (error: Error, html: string) => void) {
        res.locals.connection = connection;
        session.clientPage.register({
            session_id: req.sessionID,
            target: "backend",
            connection,
            view_data: options && typeof options === "object" ? options : null
        });
        return render(view, options as object, callback);
    } as HTTPResponse["render"];
    next();
});

// the language of the backend, by the config of the user or their browser - kept apart from
// `connection.request.locale`, which is the one of the frontend
router.use(function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
    res.locals.connection.request.locale_backend = getBackendLocale(
        res.locals.session?.user?.config,
        req.headers["accept-language"]
    );
    next();
});

// a new page visit invalidates the listener uuids of the session that belong to no page,
// since they were bound to dom elements that no longer exist after navigation/refresh
router.use(function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
    clearSessionListener(req.sessionID, "backend");
    next();
});

router.use(
    "/{*path}",
    function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
        const setting = core.cache.core.get<Setting>("setting");
        if (setting.core.status.setup.complete || shared.path.getWildcardPath(req) === "setup") {
            return next();
        }
        return res.redirect(`/${setting.core.link.backend.namespace}/setup`);
    }
);

// the uuid of the item a page shows goes into a filter of the views (`uuid:<uuid>`) - so it is a uuid and nothing
// else, no operator (e.g. REGEX:) and no further condition
router.use(function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
    const { uuid } = req.query;
    // empty: the page shows that there is no such item
    if (uuid !== undefined && uuid !== "" && !shared.uuid.verify(uuid)) {
        return res.sendStatus(400);
    }
    next();
});

// the pages the role of the user holds no component for
// the listeners of a page are registered as it is rendered, so this keeps them from the user as well
router.use(function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
    const setting = core.cache.core.get<Setting>("setting");
    if (!setting.core.status.setup.complete || !req.session.user) {
        return next();
    }
    // the pages below the settings by their entry of the settings, e.g. setting/core
    if (isBackendPageAllowed(req.session.user.uuid, getBackendPageKey(req.path))) {
        return next();
    }
    // the profile is open to every user - and where a role without the dashboard lands after its signin
    return res.redirect(`/${setting.core.link.backend.namespace}/me`);
});

router.use("/setup", setupRoute);

// dashboard
router.get("/", async function (req: HTTPRequest, res) {
    res.render("site/index", {
        dashboard: await getDashboard(req.session?.id, getChartRange(req.query.days))
    });
});

router.use("/article", articleRoute);
router.use("/api", apiRoute);
router.use("/webhook", webhookRoute);
router.use("/business", businessRoute);
router.use("/backup", backupRoute);
router.use("/cart", cartRoute);
router.use("/collection", collectionRoute);
router.use("/cookie", cookieRoute);
router.use("/country", countryRoute);
router.use("/currency", currencyRoute);
router.use("/share", shareRoute);
router.use("/field", fieldRoute);
router.use("/file", fileRoute);
router.use("/global", globalRoute);
router.use("/locale", localeRoute);
router.use("/mailbox", mailboxRoute);
router.use("/ai_instance", aiInstanceRoute);
router.use("/ai", aiRoute);
router.use("/me", meRoute);
router.use("/member", memberRoute);
router.use("/membership", membershipRoute);
router.use("/member-access", memberAccessRoute);
router.use("/navigation", navigationRoute);
router.use("/order", orderRoute);
router.use("/page", pageRoute);
router.use("/payment", paymentRoute);
router.use("/payment_method", paymentMethodRoute);
router.use("/policy", policyRoute);
router.use("/post", postRoute);
router.use("/promotion", promotionRoute);
router.use("/subscription", subscriptionRoute);
router.use("/voucher", voucherRoute);
router.use("/resource", resourceRoute);
router.use("/role", roleRoute);
router.use("/script", scriptRoute);
router.use("/signin", signinRoute);
router.use("/tag", tagRoute);
router.use("/tax_rate", taxRateRoute);
router.use("/template", templateRoute);
router.use("/unit", unitRoute);
router.use("/user", userRoute);
router.use("/setting", settingRoute);

router.use(
    "/:resource{/:action}",
    function (req: HTTPRequest, res: HTTPResponse, next: NextFunction) {
        const resourceAvailable: Resource[] = core.cache.core.get("resource");
        const resourceRequest = resourceAvailable?.find(function (item) {
            return item.code === req.params.resource;
        }) ?? null;
        if (!resourceRequest) {
            return next();
        }
        switch (req.params.action) {
            case "edit":
                res.render(`site/${resourceRequest.template}/edit`, {
                    _resource: resourceRequest
                });
                break;
            case undefined:
                res.render(`site/${resourceRequest.template}/index`, {
                    _resource: resourceRequest
                });
                break;
            default:
                return next();
        }
    }
);

export default router;
