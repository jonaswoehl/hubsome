// node modules
import express from "express";
import path from "path";
// custom modules
import * as config from "../config.js";
import * as core from "../scripts/core/index.js";
import hook from "../scripts/hook/index.js";
import { getResourceByKey } from "../scripts/core/cache/core.js";
// routes
import backendRoute from "./backend/index.js";
import frontendRoute from "./frontend/index.js";
import apiRoute from "./api/index.js";
import signinRoute from "./functional/signin.js";
import signoutRoute from "./functional/signout.js";
import downloadRoute from "./functional/download.js";
import errorRoute from "./functional/error.js";

const mediaDirectory = `/${config.app.media.directory}`;

/**
 * 
 * @param {import("express").Application} app 
 */
export default function (app) {
    // Set the file extension of views to look up to .hbs
    app.set("view engine", ".hbs");
    app.use(
        "/assets",
        express.static(
            `content/themes/${core.cache.theme.active.file.name}/assets`
        )
    );

    app.set("views", path.join(config.app.root, "views"));
    app.set("trust proxy", 1);
    app.use(function (req, res, next) {
        // create a shallow copy of the session object to prevent overloading the session store with the extended information
        res.locals.session = structuredClone(req.session);
        next();
    });

    // static routes
    app.use(
        `/${config.app.runtime.alias}`,
        express.static(
            path.join(config.app.runtime.path, config.app.runtime.directory)
        )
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
        `${mediaDirectory}/:resource/:uuid/:type`,
        function (req, res, next) {
            try {
                switch (req.params.resource) {
                    case "core":
                        return next();
                    case undefined:
                        throw "no resource provided";
                    default:
                        const resourceData = getResourceByKey(
                            req.params.resource,
                            "uuid",
                            req.params.uuid
                        );
                        switch (resourceData._resource) {
                            case "page":
                            case "post":
                                if (
                                    resourceData.restricted &&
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
            path.join(config.app.media.path, config.app.media.directory)
        )
    );
    app.use(
        `/backend/${config.app.asset.directory}`,
        express.static(
            path.join(config.app.asset.path, config.app.asset.directory)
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
    app.use("/signout", signoutRoute);
    app.use("/download", downloadRoute);
    app.use("/error", errorRoute);
    app.use("/api", apiRoute);

    app.use("/backend", function (req, res, next) {
        app.set("views", path.join(config.app.root, "views"));
        app.engine(".hbs", core.engine.backend.engine);
        next();
    });
    app.use("/backend", backendRoute);
    // ----------
    // frontend
    // ----------
    // needs to be at the end, otherwise all requests are caught by the "/" route
    app.use("/", function (req, res, next) {
        // set the default views path to the /views directory inside the currently active theme folder
        app.set(
            "views",
            path.join(
                config.app.root,
                config.app.theme.path,
                config.app.theme.directory,
                core.cache.theme.active.file.name,
                "views"
            )
        );
        // create an express handlebars instance dedicated to the frontend
        app.engine(".hbs", core.engine.frontend.engine);
        // proceed to the next middleware which does the actual routing
        next();
    });

    app.use(function (req, res, next) {
        if (core.boot.maintanceMode) {
            if (req.originalUrl !== "/") {
                return res.redirect("/");
            }
            return res.render("maintenance", {
                status: core.boot.maintenanceStatus
            });
        }
        next();
    });

    app.use("/", frontendRoute);
}
