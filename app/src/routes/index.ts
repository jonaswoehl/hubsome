import type { Application } from "express";
import type { HTTPRequest, HTTPResponse, Page, Post, ResourceBase, Setting } from "@types";

import express from "express";
import type { ServerResponse } from "http";
import cors from "cors";
import path from "path";

import * as config from "@src/config.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { getResourceByKey } from "@src/scripts/core/cache/core.js";
import { getAssetRoot, getScript, getStylesheet, type AssetEnvironment } from "@src/scripts/shared/asset-version.js";

import backendRoute from "@src/routes/backend/index.js";
import frontendRoute from "@src/routes/frontend/index.js";
import apiRoute from "@src/routes/api/index.js";
import { routeApiVersion } from "@src/routes/api/shared.js";
import { apiVersionCurrent, apiVersionSupported } from "@src/scripts/api/version.js";
import mcpRoute from "@src/routes/mcp/index.js";
import { getRequestRedirect } from "@src/scripts/route/redirect-watch.js";
import signinRoute from "@src/routes/functional/signin.js";
import passkeyRoute from "@src/routes/functional/passkey.js";
import shareRoute from "@src/routes/functional/share.js";
import signupRoute from "@src/routes/functional/signup.js";
import passwordResetRoute from "@src/routes/functional/password-reset.js";
import signoutRoute from "@src/routes/functional/signout.js";
import downloadRoute from "@src/routes/functional/download.js";
import errorRoute from "@src/routes/functional/error.js";
import pwaRoute from "@src/routes/functional/pwa.js";

const mediaDirectory = `/${config.app.media.directory}`;

/**
 * allows cross-origin requests only between the http and https of this instance
 * (e.g. loading `https://<host>:<httpsPort>/@hubsome/socket.js` as a module script,
 * or a font referenced via `@font-face`, from a page served via `http://<host>:<httpPort>`)  
 * any other origin is rejected, so CORS stays closed for everything else.
 */
function sameInstanceCorsOptions(
    req: express.Request,
    callback: (error: Error | null, options?: cors.CorsOptions) => void
) {
    const { origin } = req.headers;
    let originAllowed = false;
    if (origin) {
        try {
            const originUrl = new URL(origin);
            const originPort = originUrl.port || (originUrl.protocol === "https:" ? "443" : "80");
            originAllowed = originUrl.hostname === req.hostname && [config.app.port.http, config.app.port.https].map(String).includes(originPort);
        } catch {
            originAllowed = false;
        }
    }
    callback(null, { origin: originAllowed });
}

/** whether a request asks for a versioned asset (`?v=<hash>`) */
function isVersioned(url: string | undefined): boolean {
    return /[?&]v=[^&]+/.test(url ?? "");
}

/**
 * a versioned asset is kept by the browser for `ASSET_CACHE` seconds without asking
 * again - its url changes with its content, so it is immutable. one without a version keeps the default of
 * express.static (asked for on every page)
 */
function setAssetCache(res: ServerResponse, _pathFile: string) {
    if (config.app.asset.cache > 0 && isVersioned(res.req?.url)) {
        res.setHeader("Cache-Control", `public, max-age=${config.app.asset.cache}, immutable`);
    }
}

/**
 * serves the minified stylesheets and scripts of the backend or the theme - before
 * express.static, which serves everything else (and a script that is not minified):
 * - a stylesheet with the versions in its references to fonts, icons and other stylesheets, minified if asked for
 * - a script minified if asked for (`MINIFY`, `setting.asset.minify` of the theme)
 * its version is its etag, so one without a version in its url is answered with 304 as long as it did not change
 */
function serveAsset(environment: AssetEnvironment) {
    return async function (req: express.Request, res: express.Response, next: express.NextFunction) {
        if (req.method !== "GET" && req.method !== "HEAD") {
            return next();
        }
        try {
            const stylesheet = /\.css$/i.test(req.path);
            if (stylesheet && config.app.asset.cache === 0 && !config.performance.minify) {
                return next();
            }
            const asset = stylesheet
                ? await getStylesheet(environment, req.path)
                : await getScript(environment, req.path);
            if (!asset) {
                return next();
            }
            const etag = `"${asset.version}"`;
            res.setHeader("Content-Type", stylesheet ? "text/css; charset=utf-8" : "text/javascript; charset=utf-8");
            res.setHeader("ETag", etag);
            res.setHeader(
                "Cache-Control",
                config.app.asset.cache > 0 && isVersioned(req.originalUrl)
                    ? `public, max-age=${config.app.asset.cache}, immutable`
                    : "public, max-age=0"
            );
            if (req.headers["if-none-match"] === etag) {
                return res.status(304).end();
            }
            res.send(asset.content);
        } catch (error) {
            next(error);
        }
    };
}

/**
 * serves the files of `assets/` of the active theme, which may change while the app runs (hook `theme/set-active`) -
 * express.static is bound to one directory, so it is made anew for another theme
 */
function serveThemeAsset(): express.RequestHandler {
    let root: string | null = null;
    let handler: express.RequestHandler;
    return function (req, res, next) {
        const rootActive = getAssetRoot("frontend");
        if (rootActive !== root) {
            root = rootActive;
            handler = express.static(root, { setHeaders: setAssetCache });
        }
        handler(req, res, next);
    };
}

/**
 * the views express keeps in production (`view cache`), by the engine they are rendered with: it finds a view by its name
 * only, and a view stays with the directory and the engine it was first rendered with - a new engine (another theme, a
 * partial changed in the backend) starts without any
 */
const viewCache = new WeakMap<Parameters<Application["engine"]>[1], Record<string, unknown>>();

/**
 * sets the views directory and the engine of the app and keeps them for the response - both are settings of the whole
 * app, so a request of the other side (frontend / backend) that arrives while this one awaits (e.g. a database query
 * before `res.render`) would switch them, and the view would be looked up in the wrong directory
 */
function useViewEngine(
    app: Application,
    res: express.Response,
    views: string,
    engine: Parameters<Application["engine"]>[1]
) {
    const apply = function () {
        app.set("views", views);
        app.engine(".hbs", engine);
        let cache = viewCache.get(engine);
        if (!cache) {
            cache = Object.create(null) as Record<string, unknown>;
            viewCache.set(engine, cache);
        }
        (app as Application & { cache: Record<string, unknown> }).cache = cache;
    };
    apply();
    const render = res.render.bind(res);
    res.render = function (view: string, options?: object | ((error: Error, html: string) => void), callback?: (error: Error, html: string) => void) {
        apply();
        return render(view, options as object, callback);
    } as express.Response["render"];
}

/**
 * sets the backend engine based on the route defined in the database settings
 */
export function initializeBackendEngine(app: Application) {
    const setting: Setting = core.cache.core.get("setting");
    app.use(
        `/${setting.core.link.backend.namespace}/${config.app.asset.directory}`,
        cors(sameInstanceCorsOptions),
        serveAsset("backend"),
        express.static(getAssetRoot("backend"), { 
            setHeaders: setAssetCache
        })
    );
    app.get(`/${setting.core.link.backend.namespace}/manifest.webmanifest`, pwaRoute.manifest);
    app.get(`/${setting.core.link.backend.namespace}/service-worker.js`, pwaRoute.serviceWorker);
    app.use(
        `/${setting.core.link.backend.namespace}`,
        function (req, res, next) {
            useViewEngine(app, res, path.join(config.app.root, "views"), core.engine.backend.engine);
            backendRoute(req, res, next);
        }
    );
}

export default function (app: Application) {
    // Set the file extension of views to look up to .hbs
    app.set("view engine", ".hbs");
    app.use(
        "/assets",
        cors(sameInstanceCorsOptions),
        serveAsset("frontend"),
        serveThemeAsset()
    );

    // handles app specific request, e.g. chrome dev tools
    app.use("{/*prefix}/.well-known/appspecific", function (req, res, next) {
        res.status(200).json({});
    });

    app.set("views", path.join(config.app.root, "views"));
    app.set("trust proxy", config.app.trust_proxy);
    // nested query parameters (e.g. `filter[name]=x`) are parsed into objects - express 4 did so by
    // default, express 5 only parses flat ones unless told otherwise
    app.set("query parser", "extended");
    // an error thrown as `Error` (e.g. a TypeError) would be sent as `{}` by `res.json` - it is sent as its
    // message instead, like the errors thrown as a string
    app.set("json replacer", function (key: string, value: unknown) {
        return value instanceof Error ? value.message : value;
    });
    app.use(function (req: HTTPRequest, res: HTTPResponse, next) {
        // create a shallow copy of the session object to prevent overloading the session store with the extended information
        // @ts-ignore
        // empty for an api endpoint answered without a session - see `session` of `api.register`
        res.locals.session = req.session ? structuredClone(req.session) : {};
        next();
    });

    // static routes
    app.use(
        `/${config.app.runtime.alias}`,
        cors(sameInstanceCorsOptions),
        // minified under their own url while MINIFY is on. no version in the url:
        // they are imported by their url in inline scripts as well, so they are revalidated (etag) instead
        serveAsset("runtime"),
        // the backend may have the same path (`@hubsome` by default) - without this its start page would be redirected to
        // the one with a trailing slash, as the directory of the runtime
        express.static(getAssetRoot("runtime"), { redirect: false })
    );
    app.use("/:request_resource", function (req, res, next) {
        // mark request as media request
        switch (req.params.request_resource) {
            case "assets":
                res.locals.request_resource = "asset";
                break;
            case "media":
                res.locals.request_resource = "media";
                break;
        }
        next();
    });
    app.use(
        mediaDirectory,
        function (req, res, next) {
            try {
                // the path as express.static resolves it below - decoded and normalized, so neither `//`, `%2F`
                // nor `..` leads past this check to the media of another item
                const [resource, uuid] = path.posix.normalize(decodeURIComponent(req.path)).split("/").slice(1);
                switch (resource) {
                    case "core":
                        return next();
                    case undefined:
                    case "":
                        throw "no resource provided";
                    default:
                        if (!uuid) {
                            throw "no item provided";
                        }
                        const resourceData = getResourceByKey<ResourceBase>(
                            resource,
                            "uuid",
                            uuid
                        );
                        switch (resourceData._resource) {
                            case "page":
                            case "post":
                                if (
                                    (resourceData as Page | Post).restricted &&
                                    !res.locals.session.signin?.frontend
                                ) {
                                    throw `page is restricted and issuer not signed in`;
                                }
                                break;
                            default:
                                break;
                        }
                        const passes = hook["policy/verify"](
                            resourceData,
                            res.locals.session.issuer?.frontend,
                            res.locals.session.issuer?.frontend?.resource
                        );
                        if (!passes) {
                            throw `media not allowed for resource`;
                        }
                        next();
                        break;
                }
            } catch (error) {
                return res.sendStatus(404);
            }
        }
    );
    app.use(
        mediaDirectory,
        express.static(
            path.join(
                config.app.root,
                config.app.media.path,
                config.app.media.directory
            ),
            {
                // an uploaded document that can run script (html, svg) runs it in a sandbox of its own - not on
                // the origin of the backend
                setHeaders: function (res, pathFile) {
                    if (/\.(html?|xhtml|svgz?|xml)$/i.test(pathFile)) {
                        res.setHeader("Content-Security-Policy", "sandbox");
                    }
                    // a versioned media (`?v=`) changes its url with its
                    // content, so the browser keeps it without asking again on every page. private, as the media of
                    // an item may be limited by its policies - no shared cache keeps it for others
                    if (config.app.asset.cache > 0 && isVersioned(res.req?.url)) {
                        res.setHeader("Cache-Control", `private, max-age=${config.app.asset.cache}, immutable`);
                    }
                }
            }
        )
    );

    app.use(function (req, res, next) {
        // catch all static files that were not found on the disk
        switch (res.locals.request_resource) {
            case "asset":
            case "media":
                return res.sendStatus(404);
            default:
                return next();
        }
    });

    app.use("/signin", signinRoute);
    app.use("/passkey", passkeyRoute);
    // both with and without a language prefix: a link `/share?token=…` is redirected by the locale
    // detection of the frontend to `/<locale>/share?token=…` (it takes the first path segment for the
    // language), and it is that second request that gets rendered
    app.use("/share", shareRoute);
    // express 5 takes no pattern for a parameter, so the language prefix is checked here
    app.use("/:locale/share", function (req, res, next) {
        if (!/^[a-z]{2}$/.test(req.params.locale ?? "")) {
            return next();
        }
        return shareRoute(req, res, next);
    });
    app.use("/signup", signupRoute);
    app.use("/password-reset", passwordResetRoute);
    app.use("/signout", signoutRoute);
    app.use("/download", downloadRoute);
    app.use("/error", errorRoute);
    for (const version of apiVersionSupported) {
        app.use(`/api/v${version}`, routeApiVersion(version), apiRoute);
    }
    app.use("/api", routeApiVersion(apiVersionCurrent), apiRoute);
    app.use("/mcp", mcpRoute);

    initializeBackendEngine(app);
    // ----------
    // frontend
    // ----------
    // needs to be at the end, otherwise all requests are caught by the "/" route
    app.use("/", function (req, res, next) {
        // set the default views path to the /views directory inside the currently active theme folder and the
        // express handlebars instance dedicated to the frontend - kept for every render of this response
        useViewEngine(
            app,
            res,
            path.join(
                config.app.root,
                config.app.theme.path,
                config.app.theme.directory,
                core.cache.theme.active.file.name,
                "views"
            ),
            core.engine.frontend.engine
        );
        // proceed to the next middleware which does the actual routing
        next();
    });

    app.use(function (req, res, next) {
        if (core.boot.maintenanceMode) {
            if (req.originalUrl !== "/") {
                return res.redirect("/");
            }
            return res.render("maintenance", {
                status: core.boot.maintenanceStatus
            });
        }
        // the maintenance mode set in the backend: visitors get the view with 503, so search engines come back later -
        // a user signed in to the backend sees the website as it is
        const maintenance = core.cache.core.get<Setting>("setting")?.core.status.maintenance;
        if (maintenance?.active && !req.session?.signin?.backend) {
            res.status(503).set("Retry-After", "3600");
            return res.render("maintenance", {
                status: core.boot.maintenanceStatus,
                maintenance: { 
                    active: true, 
                    message: maintenance.message ?? null 
                }
            });
        }
        next();
    });

    // the redirects of the website, set in the backend or created when the address of an item changed
    app.use(function (req, res, next) {
        const redirect = getRequestRedirect(req);
        if (!redirect) {
            return next();
        }
        return res.redirect(redirect.status, redirect.location);
    });

    app.use("/", frontendRoute);
}
